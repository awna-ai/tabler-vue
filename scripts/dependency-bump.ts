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

const coreLockReason = "Rule 6: the lockfile's @tabler/core entries changed."
const unquote = (text: string) => text.replace(/^(['"])(.*)\1$/, '$2')
function withoutPeers(text: string): string {
  const value = unquote(text)
  let result = ''
  for (let i = 0; i < value.length; i++) {
    if (value[i] !== '(') {
      result += value.charAt(i)
      continue
    }
    const start = i
    let depth = 1
    while (depth > 0 && i + 1 < value.length) {
      const character = value[++i]
      if (character === '(') depth++
      else if (character === ')') depth--
    }
    if (value.startsWith('(patch_hash=', start)) result += value.slice(start, i + 1)
  }
  return result
}

export function coreLockSignal(text: string): string[] {
  const signal = new Set(
    [...text.matchAll(/@tabler\/core@(\d+\.\d+\.\d+[0-9A-Za-z.+-]*)/g)].map(
      (match) => `version:${match[1] ?? ''}`,
    ),
  )
  const lines = text.split('\n')
  let section = ''
  let importer = ''
  let dependency = ''
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    if (line === '---' || /^[A-Za-z][A-Za-z0-9]*:/.test(line)) {
      section = line === '---' ? '' : (line.split(':')[0] ?? '')
      importer = ''
      dependency = ''
    }
    if (section === 'importers') {
      const importerKey = line.match(/^  (\S.*):$/)
      const dependencyKey = line.match(/^      (\S.*):$/)
      if (importerKey) {
        importer = unquote(importerKey[1] ?? '')
        dependency = ''
      } else if (dependencyKey) {
        dependency = unquote(dependencyKey[1] ?? '')
      } else {
        const version = line.match(/^        version: (.*)$/)
        if (version && dependency) {
          const value = withoutPeers(version[1] ?? '')
          if (dependency === '@tabler/core' || value.startsWith('@tabler/core@')) {
            signal.add(`importer:${importer}:${dependency}:${value}`)
          }
        } else if (/^    \S/.test(line) || line.trim() === '') {
          dependency = ''
        }
      }
    }
    if (section === 'packages' || section === 'patchedDependencies') {
      const key = line.match(/^  (\S.*?):(?: |$)/)
      const prefix = section === 'packages' ? '@tabler/core@' : '@tabler/core'
      if (key && unquote(key[1] ?? '').startsWith(prefix)) {
        const block = [line]
        while (i + 1 < lines.length && /^ {3,}.*\S/.test(lines[i + 1] ?? '')) {
          block.push(lines[++i] ?? '')
        }
        signal.add(`${section === 'packages' ? 'package' : 'patched'}:${block.join('\n')}`)
      }
    }
  }
  return [...signal].sort()
}

const coreLockChanged = (lockfile: NonNullable<RangeInput['lockfile']>) =>
  JSON.stringify(coreLockSignal(lockfile.before)) !== JSON.stringify(coreLockSignal(lockfile.after))

export function coreChange(input: RangeInput): string | null {
  for (const { path, status } of input.changes) {
    if (status !== 'M' || !manifestPath.test(path)) continue
    const texts = input.manifests.find((item) => item.path === path)
    if (!texts) continue
    let before: unknown
    let after: unknown
    try {
      before = JSON.parse(texts.before)
      after = JSON.parse(texts.after)
    } catch {
      continue
    }
    if (!isObject(before) || !isObject(after)) continue
    const beforeCore = isObject(before.devDependencies) ? before.devDependencies['@tabler/core'] : undefined
    const afterCore = isObject(after.devDependencies) ? after.devDependencies['@tabler/core'] : undefined
    if (beforeCore !== afterCore) return `Rule 5: @tabler/core changed at ${path}.`
  }
  if (
    input.changes.some((entry) => entry.path === 'pnpm-lock.yaml' && entry.status === 'M') &&
    input.lockfile &&
    coreLockChanged(input.lockfile)
  )
    return coreLockReason
  return null
}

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
    if (coreLockChanged(input.lockfile)) {
      return { exempt: false, reason: coreLockReason }
    }
  }
  return { exempt: true }
}

function readGitRange(base: string): RangeInput {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
    maxBuffer: 64 * 1024 * 1024,
    encoding: 'utf8',
    stdio: 'pipe',
  }).trim()
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 })
  const resolvedBase = git('rev-parse', '--verify', '--end-of-options', `${base}^{commit}`).trim()
  const mergeBase = git('merge-base', resolvedBase, 'HEAD').trim()
  const changes = parseRawDiff(git('diff', '--raw', '--no-renames', '-z', '--no-abbrev', mergeBase, 'HEAD'))
  const readable = changes.filter((entry) => allowedPath(entry.path) && entry.status === 'M')
  const texts = (path: string) => ({
    before: git('show', `${mergeBase}:${path}`),
    after: git('show', `HEAD:${path}`),
  })
  const manifests = readable
    .filter((entry) => manifestPath.test(entry.path))
    .map(({ path }) => ({ path, ...texts(path) }))
  const lockfile = readable.some((entry) => entry.path === 'pnpm-lock.yaml') ? texts('pnpm-lock.yaml') : null
  return { changes, manifests, lockfile }
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    const base = process.argv[2]
    if (process.argv.length !== 3 || base === undefined) {
      throw new Error('usage: node scripts/dependency-bump.ts <base>')
    }
    const input = readGitRange(base)
    const reason = coreChange(input)
    if (reason) {
      const hasChangeset = input.changes.some(
        (entry) => entry.status === 'A' && /^\.changeset\/(?!README\.md$)[^/]+\.md$/.test(entry.path),
      )
      console.log(`dependency-bump: ${hasChangeset ? 'no' : 'core'}: ${reason}`)
      process.exitCode = hasChangeset ? 1 : 3
    } else {
      const result = classifyDependencyRange(input)
      console.log(result.exempt ? 'dependency-bump: yes' : `dependency-bump: no: ${result.reason}`)
      process.exitCode = result.exempt ? 0 : 1
    }
  } catch (error) {
    console.error(`dependency-bump: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 2
  }
}
