import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { parseRawDiff, type Entry } from './git-raw.ts'

type RangeInput = {
  changes: Entry[]
  manifests: { path: string; before: string; after: string }[]
  lockfile: { before: string; after: string } | null
}
type Classification = { exempt: true } | { exempt: false; reason: string }

const manifestPath = /^(?:packages\/[^/]+\/|docs\/)?package\.json$/
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const allowedPath = (path: string) => path === 'pnpm-lock.yaml' || manifestPath.test(path)
const allowedMode = (entry: Entry) => entry.oldMode === '100644' && entry.newMode === '100644'

export function classifyDependencyRange(input: RangeInput): Classification {
  if (input.changes.length === 0) return { exempt: false, reason: 'Rule 1: no changes.' }
  for (const { path } of input.changes) {
    if (!allowedPath(path)) {
      return { exempt: false, reason: `Rule 2: ${path} is not the lockfile or a workspace manifest.` }
    }
  }
  for (const entry of input.changes) {
    if (entry.status !== 'M') {
      return { exempt: false, reason: `Rule 3: disallowed change at ${entry.path}.` }
    }
    if (!allowedMode(entry)) {
      return { exempt: false, reason: `Rule 3: disallowed mode at ${entry.path}.` }
    }
  }
  const coreDependencies: { path: string; before: unknown; after: unknown }[] = []
  for (const { path } of input.changes.filter((entry) => manifestPath.test(entry.path))) {
    const texts = input.manifests.find((item) => item.path === path)
    if (!texts) return { exempt: false, reason: `Rule 4: missing manifest at ${path}.` }
    let before: unknown
    let after: unknown
    try {
      before = JSON.parse(texts.before)
      after = JSON.parse(texts.after)
    } catch {
      return { exempt: false, reason: `Rule 4: invalid JSON at ${path}.` }
    }
    if (
      !isObject(before) ||
      !isObject(after) ||
      ('devDependencies' in before && !isObject(before.devDependencies)) ||
      ('devDependencies' in after && !isObject(after.devDependencies))
    ) {
      return { exempt: false, reason: `Rule 4: invalid JSON at ${path}.` }
    }
    const beforeFields = Object.fromEntries(
      Object.entries(before).filter(([key]) => key !== 'devDependencies'),
    )
    const afterFields = Object.fromEntries(Object.entries(after).filter(([key]) => key !== 'devDependencies'))
    if (JSON.stringify(beforeFields) !== JSON.stringify(afterFields)) {
      return { exempt: false, reason: `Rule 4: fields other than devDependencies changed at ${path}.` }
    }
    coreDependencies.push({
      path,
      before: isObject(before.devDependencies) ? before.devDependencies['@tabler/core'] : undefined,
      after: isObject(after.devDependencies) ? after.devDependencies['@tabler/core'] : undefined,
    })
  }
  for (const { path, before, after } of coreDependencies) {
    if (before !== after || (before !== undefined && typeof before !== 'string')) {
      return { exempt: false, reason: `Rule 5: @tabler/core changed at ${path}.` }
    }
  }
  if (input.changes.some((entry) => entry.path === 'pnpm-lock.yaml')) {
    if (!input.lockfile) return { exempt: false, reason: 'Rule 6: missing lockfile text.' }
    const versions = (text: string) =>
      [
        ...new Set(
          [...text.matchAll(/@tabler\/core@(\d+\.\d+\.\d+[0-9A-Za-z.+-]*)/g)].map((match) => match[1]),
        ),
      ].sort()
    if (JSON.stringify(versions(input.lockfile.before)) !== JSON.stringify(versions(input.lockfile.after))) {
      return { exempt: false, reason: "Rule 6: the lockfile's @tabler/core versions changed." }
    }
  }
  return { exempt: true }
}

function classifyGitRange(base: string): Classification {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
    encoding: 'utf8',
    stdio: 'pipe',
  }).trim()
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' })
  const resolvedBase = git('rev-parse', '--verify', '--end-of-options', `${base}^{commit}`).trim()
  const mergeBase = git('merge-base', resolvedBase, 'HEAD').trim()
  const changes = parseRawDiff(git('diff', '--raw', '--no-renames', '-z', '--no-abbrev', mergeBase, 'HEAD'))
  const readable = changes.filter(
    (entry) => allowedPath(entry.path) && entry.status === 'M' && allowedMode(entry),
  )
  const texts = (path: string) => ({
    before: git('show', `${mergeBase}:${path}`),
    after: git('show', `HEAD:${path}`),
  })
  const manifests = readable
    .filter((entry) => manifestPath.test(entry.path))
    .map(({ path }) => ({ path, ...texts(path) }))
  const lockfile = readable.some((entry) => entry.path === 'pnpm-lock.yaml') ? texts('pnpm-lock.yaml') : null
  return classifyDependencyRange({ changes, manifests, lockfile })
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    const base = process.argv[2]
    if (process.argv.length !== 3 || base === undefined) {
      throw new Error('usage: node scripts/dependency-bump.ts <base>')
    }
    const result = classifyGitRange(base)
    console.log(result.exempt ? 'dependency-bump: yes' : `dependency-bump: no: ${result.reason}`)
    process.exitCode = result.exempt ? 0 : 1
  } catch (error) {
    console.error(`dependency-bump: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 2
  }
}
