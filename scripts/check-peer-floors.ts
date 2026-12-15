// Checks runtime dependencies' peer floors: a dependency needing a newer peer than the library
// admits leaves consumers on an unsupported combination.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export interface PeerManifest {
  name?: string
  version?: string
  peerDependencies?: Record<string, string>
}

function compareVersions(left: string, right: string): number {
  const a = left.split('.').map(Number)
  const b = right.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

export function rangeFloor(range: string): string | undefined {
  const floors: string[] = []
  for (const alternative of range.split('||')) {
    let floor: string | undefined
    const normalized = alternative.trim().replace(/>=\s+/g, '>=')
    for (const comparator of normalized ? normalized.split(/\s+/) : []) {
      if (/[-+]/.test(comparator)) return undefined
      if (comparator.startsWith('<')) continue
      if (floor !== undefined) return undefined
      const version = comparator.replace(/^(\^|~|>=)/, '')
      if (version === '*') {
        floor = '0.0.0'
      } else if (/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){0,2}$/.test(version)) {
        const parts = version.split('.')
        while (parts.length < 3) parts.push('0')
        floor = parts.join('.')
      } else if (/^(0|[1-9]\d*)(\.(0|[1-9]\d*))?\.x$/.test(version)) {
        const parts = version.replace(/\.x$/, '').split('.')
        while (parts.length < 3) parts.push('0')
        floor = parts.join('.')
      } else {
        return undefined
      }
    }
    floors.push(floor ?? '0.0.0')
  }
  return floors.sort(compareVersions)[0]
}

export function peerFloorProblems(own: PeerManifest, dependencies: PeerManifest[]): string[] {
  const problems: string[] = []
  for (const dependency of dependencies) {
    const whose = `${dependency.name ?? 'unnamed'}@${dependency.version ?? 'unknown'}`
    for (const [peer, range] of Object.entries(dependency.peerDependencies ?? {})) {
      if (!Object.hasOwn(own.peerDependencies ?? {}, peer)) continue
      const ownRange = own.peerDependencies?.[peer]
      if (ownRange === undefined) continue
      const ownFloor = rangeFloor(ownRange)
      const dependencyFloor = rangeFloor(range)
      if (ownFloor === undefined) {
        problems.push(`package.json: cannot read the floor of ${peer} "${ownRange}" (tabler-vue)`)
      }
      if (dependencyFloor === undefined) {
        problems.push(`package.json: cannot read the floor of ${peer} "${range}" (${whose})`)
      }
      if (
        ownFloor !== undefined &&
        dependencyFloor !== undefined &&
        compareVersions(ownFloor, dependencyFloor) < 0
      ) {
        problems.push(
          `package.json: peer ${peer} "${ownRange}" admits ${ownFloor}, below ${whose}'s floor ${dependencyFloor}; raise it to ^${dependencyFloor}`,
        )
      }
    }
  }
  return problems
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const packageDir = new URL('../packages/tabler-vue/', import.meta.url)
  const own = JSON.parse(await readFile(new URL('package.json', packageDir), 'utf8')) as PeerManifest & {
    dependencies?: Record<string, string>
  }
  const dependencies: PeerManifest[] = []
  const problems: string[] = []
  for (const name of Object.keys(own.dependencies ?? {})) {
    try {
      dependencies.push(
        JSON.parse(
          await readFile(new URL(`node_modules/${name}/package.json`, packageDir), 'utf8'),
        ) as PeerManifest,
      )
    } catch {
      problems.push(`${name}: not installed; run pnpm install`)
    }
  }
  problems.push(...peerFloorProblems(own, dependencies))
  for (const problem of problems) console.error(problem)
  process.exitCode = problems.length === 0 ? 0 : 1
}
