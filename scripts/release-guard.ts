import { readFileSync, realpathSync } from 'node:fs'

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

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
  const [command, value] = process.argv.slice(2)
  if (process.argv.length !== 4 || (command !== 'tag' && command !== 'npm') || value === undefined) {
    console.error('usage: node scripts/release-guard.ts tag <tag> | npm <version>')
    process.exitCode = 2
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
