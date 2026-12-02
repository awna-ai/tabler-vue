import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'

type Entry = { status: string; path: string; oldMode: string; newMode: string }
type RangeInput = {
  head: Entry[]
  earlier: string[]
  packageJsons: { path: string; before: string; after: string }[]
}
type Classification = { release: true } | { release: false; reason: string }

const packagePath = /^packages\/[^/]+\/package\.json$/
const changelogPath = /^packages\/[^/]+\/CHANGELOG\.md$/
const changesetPath = /^\.changeset\/(?!README\.md$)[^/]+\.md$/

export function classifyRange(input: RangeInput): Classification {
  const deletedChangeset = (entry: Entry) => entry.status === 'D' && changesetPath.test(entry.path)
  if (!input.head.some(deletedChangeset)) {
    const path = input.head.find((entry) => entry.path.startsWith('.changeset/'))?.path ?? '.changeset/'
    return { release: false, reason: `Rule 1: no changeset deleted in ${path}.` }
  }
  for (const entry of input.head) {
    if (
      !deletedChangeset(entry) &&
      !(entry.status === 'M' && packagePath.test(entry.path)) &&
      !((entry.status === 'A' || entry.status === 'M') && changelogPath.test(entry.path))
    ) {
      return { release: false, reason: `Rule 2: disallowed change at ${entry.path}.` }
    }
    if (
      (entry.status === 'D' ? entry.oldMode !== '100644' : entry.newMode !== '100644') ||
      (entry.status === 'M' && entry.oldMode !== '100644')
    ) {
      return { release: false, reason: `Rule 2: disallowed mode at ${entry.path}.` }
    }
  }
  for (const entry of input.head.filter((entry) => packagePath.test(entry.path))) {
    const texts = input.packageJsons.find((item) => item.path === entry.path)
    if (!texts) return { release: false, reason: `Rule 3: missing package JSON at ${entry.path}.` }
    let before: unknown
    let after: unknown
    try {
      before = JSON.parse(texts.before)
      after = JSON.parse(texts.after)
    } catch {
      return { release: false, reason: `Rule 3: invalid JSON at ${entry.path}.` }
    }
    if (
      typeof before !== 'object' ||
      before === null ||
      !('version' in before) ||
      typeof after !== 'object' ||
      after === null ||
      !('version' in after) ||
      typeof before.version !== 'string' ||
      typeof after.version !== 'string' ||
      before.version === after.version
    ) {
      return { release: false, reason: `Rule 3: version must change at ${entry.path}.` }
    }
    const beforeFields = Object.fromEntries(Object.entries(before).filter(([key]) => key !== 'version'))
    const afterFields = Object.fromEntries(Object.entries(after).filter(([key]) => key !== 'version'))
    if (JSON.stringify(beforeFields) !== JSON.stringify(afterFields)) {
      return { release: false, reason: `Rule 3: fields other than version changed at ${entry.path}.` }
    }
  }
  const earlierPackage = input.earlier.find((path) => path.startsWith('packages/'))
  if (earlierPackage) {
    return { release: false, reason: `Rule 4: earlier package change at ${earlierPackage}.` }
  }
  return { release: true }
}

function classifyGitRange(base: string): Classification {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
    encoding: 'utf8',
    stdio: 'pipe',
  }).trim()
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' })
  const parent = git('rev-parse', '--verify', 'HEAD^').trim()
  const baseCommit = git('rev-parse', '--verify', base).trim()
  let earlier: string[] = []
  if (parent !== baseCommit) {
    try {
      git('merge-base', '--is-ancestor', base, 'HEAD^')
    } catch (error) {
      if (error && typeof error === 'object' && 'status' in error && error.status === 1) {
        return { release: false, reason: `Rule 4: ${base} is not an ancestor of HEAD^.` }
      }
      throw error
    }
    earlier = git('diff', '--name-only', '--no-renames', '-z', base, 'HEAD^').split('\0').filter(Boolean)
  }
  const raw = git('diff', '--raw', '--no-renames', '-z', '--no-abbrev', 'HEAD^', 'HEAD')
  const parts = raw.split('\0')
  if (parts.pop() !== '') throw new Error('invalid git raw output')
  const head: Entry[] = []
  for (let i = 0; i < parts.length; i += 2) {
    const header = parts[i]
    const path = parts[i + 1]
    const match = header?.match(
      /^:([0-7]{6}) ([0-7]{6}) ([0-9a-f]{40}|[0-9a-f]{64}) ([0-9a-f]{40}|[0-9a-f]{64}) ([ACDMRTUXB])$/,
    )
    const [, oldMode, newMode, oldSha, newSha, status] = match ?? []
    if (!path || !oldMode || !newMode || !oldSha || !newSha || !status || oldSha.length !== newSha.length) {
      throw new Error('invalid git raw output')
    }
    head.push({ oldMode, newMode, status, path })
  }
  const packageJsons = head
    .filter((entry) => entry.status === 'M' && packagePath.test(entry.path))
    .map(({ path }) => ({
      path,
      before: git('show', `HEAD^:${path}`),
      after: git('show', `HEAD:${path}`),
    }))
  return classifyRange({ head, earlier, packageJsons })
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    const base = process.argv[2]
    if (process.argv.length !== 3 || base === undefined) {
      throw new Error('usage: node scripts/release-commit.ts <base>')
    }
    const result = classifyGitRange(base)
    console.log(result.release ? 'release-commit: yes' : `release-commit: no: ${result.reason}`)
    process.exitCode = result.release ? 0 : 1
  } catch (error) {
    console.error(`release-commit: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 2
  }
}
