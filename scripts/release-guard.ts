import { spawnSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'

const objectId = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i
const plainVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

function object(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

export function tagProblems(tag: string, manifestText: string): string[] {
  let manifest: Record<string, unknown>
  try {
    manifest = object(JSON.parse(manifestText))
  } catch {
    return ['manifest must be valid JSON']
  }
  const problems: string[] = []
  const version = manifest.version
  if (typeof version !== 'string' || !plainVersion.test(version)) {
    problems.push(`version must be X.Y.Z, got ${String(version)}`)
  }
  if (tag !== `v${String(version)}`) problems.push(`tag ${tag} does not match version ${String(version)}`)
  if (Object.hasOwn(manifest, 'private') && manifest.private !== false) problems.push('package is private')
  const repository = object(manifest.repository)
  for (const [field, expected] of Object.entries({
    type: 'git',
    url: 'git+https://github.com/awna-ai/tabler-vue.git',
    directory: 'packages/tabler-vue',
  })) {
    if (repository[field] !== expected) problems.push(`repository.${field} must be ${expected}`)
  }
  if (object(manifest.publishConfig).access !== 'public') problems.push('publishConfig.access must be public')
  return problems
}

export function npmProblems(npmVersion: string): string[] {
  if (plainVersion.test(npmVersion)) {
    const [major = 0n, minor = 0n, patch = 0n] = npmVersion.split('.').map((part) => BigInt(part))
    if (major > 11n || (major === 11n && (minor > 5n || (minor === 5n && patch >= 1n)))) return []
  }
  return [`npm 11.5.1 or newer is required, got ${npmVersion}`]
}

function greenRefs(lsRemote: string): Map<string, string> | undefined {
  const refs = new Map<string, string>()
  const lines = lsRemote.split('\n')
  if (lines.at(-1) === '') lines.pop()
  for (const line of lines) {
    const [oid, ref, extra] = line.split('\t')
    if (oid === undefined || !objectId.test(oid) || !ref || /\s/.test(ref) || extra !== undefined) {
      return undefined
    }
    refs.set(ref, oid)
  }
  return refs
}

export function greenProblems(
  commit: string,
  lsRemote: string,
  isAncestor: (ancestor: string, descendant: string) => boolean,
): string[] {
  const refs = greenRefs(lsRemote)
  if (refs === undefined) return ['could not read the green refs']
  const frozen = refs.get('refs/green/frozen')
  if (frozen !== undefined) {
    return [`releases are frozen at ${frozen.slice(0, 12)}; fix main and wait for the next green`]
  }
  const green = refs.get('refs/green/main')
  if (green === undefined) return ['nothing on main has passed the full check yet']
  if (commit !== green && !isAncestor(commit, green)) {
    return [
      `${commit.slice(0, 12)} has not passed the full check on main yet (green is ${green.slice(0, 12)})`,
    ]
  }
  return []
}

function checkGreen(commit: string): number {
  const remote = spawnSync('git', ['ls-remote', 'origin', 'refs/green/main', 'refs/green/frozen'], {
    encoding: 'utf8',
  })
  let problems =
    remote.status === 0 ? greenProblems(commit, remote.stdout, () => true) : ['could not read the green refs']
  const green = remote.status === 0 ? greenRefs(remote.stdout)?.get('refs/green/main') : undefined
  if (problems.length === 0 && green !== undefined) {
    const hasCommit = () => spawnSync('git', ['cat-file', '-e', `${green}^{commit}`]).status === 0
    if (!hasCommit()) {
      spawnSync('git', ['fetch', '--no-tags', '--quiet', 'origin', 'refs/green/main'])
      if (!hasCommit()) problems = ['could not fetch the green commit']
    }
    if (problems.length === 0) {
      problems = greenProblems(
        commit,
        remote.stdout,
        (ancestor, descendant) =>
          spawnSync('git', ['merge-base', '--is-ancestor', ancestor, descendant]).status === 0,
      )
    }
    if (problems.length === 0) {
      console.log(`${commit.slice(0, 12)} passed the full check (green is ${green.slice(0, 12)})`)
    }
  } else if (problems.length === 0) {
    problems = ['nothing on main has passed the full check yet']
  }
  for (const problem of problems) console.error(`release blocked: ${problem}`)
  return problems.length === 0 ? 0 : 1
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
  const [command, value] = process.argv.slice(2)
  if (
    process.argv.length !== 4 ||
    (command !== 'tag' && command !== 'npm' && command !== 'green') ||
    value === undefined ||
    (command === 'green' && !objectId.test(value))
  ) {
    console.error('usage: node scripts/release-guard.ts tag <tag> | npm <version> | green <commit>')
    process.exitCode = 2
  } else if (command === 'green') {
    process.exitCode = checkGreen(value)
  } else {
    try {
      const problems =
        command === 'tag'
          ? tagProblems(
              value,
              readFileSync(new URL('../packages/tabler-vue/package.json', import.meta.url), 'utf8'),
            )
          : npmProblems(value)
      for (const problem of problems) console.error(problem)
      process.exitCode = problems.length === 0 ? 0 : 1
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    }
  }
}
