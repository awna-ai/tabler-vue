import { realpathSync } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'
import { parseSurface } from './upstream-diff.ts'

type Surface = ReturnType<typeof parseSurface>

/** One component's line in the coverage map: the upstream pages it renders, or why it renders none. */
export interface MapEntry {
  pages: string[]
  why?: string
}
interface CoveredPage {
  key: string
  title: string
  components: string[]
}
export interface Coverage {
  version: string
  surfaceFile: string
  pages: CoveredPage[]
  noPage: { name: string; why: string }[]
  componentCount: number
}

const repoRoot = fileURLToPath(new URL('../', import.meta.url))
const coveragePath = 'COVERAGE.md'
const mapPath = 'upstream/coverage-map.json'
const reportPath = 'packages/tabler-vue/api-report.json'
const usage = 'usage: node scripts/upstream-coverage.ts [--check]'
const componentPattern = /^T[A-Z][A-Za-z0-9]*$/
const pagePattern = /^[a-z][a-z0-9-]*$/
const surfacePattern = /^surface-(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)\.json$/
// Both print inside a Markdown table cell unescaped, so neither may hold a pipe, a backtick or markup, an edge
// space, or a `www.` address a renderer would turn into a link.
const whyPattern = /^[A-Za-z0-9 ,.;:'()-]{1,160}$/
const titlePattern = /^[A-Za-z0-9 ,.()'&/-]{1,80}$/

function mapping(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function printable(pattern: RegExp, text: string): boolean {
  return pattern.test(text) && text.trim() === text && !/www\./i.test(text)
}

/** Compare two versions part by part, numerically. */
function byVersion(a: number[], b: number[]): number {
  for (const [index, part] of a.entries()) {
    const other = b[index] ?? 0
    if (part !== other) return part - other
  }
  return 0
}

/**
 * The surface file with the highest version among names like `surface-1.6.1.json`, and not above `atMost` when it is
 * given; other names are ignored.
 */
export function newestSurfaceFile(names: string[], atMost?: string): { file: string; version: string } {
  const ceiling = atMost?.split('.').map(Number)
  let best: { file: string; parts: number[] } | undefined
  for (const file of names) {
    const match = surfacePattern.exec(file)
    if (!match) continue
    const parts = match.slice(1).map(Number)
    if (ceiling && byVersion(parts, ceiling) > 0) continue
    if (!best || byVersion(parts, best.parts) > 0) best = { file, parts }
  }
  if (!best)
    throw new Error(
      atMost === undefined
        ? 'upstream: no surface-X.Y.Z.json file'
        : `upstream: no surface-X.Y.Z.json at or below ${atMost}`,
    )
  return { file: best.file, version: best.parts.join('.') }
}

/** The component names in the API report, in code-unit order. */
export function parseComponents(value: unknown): string[] {
  const invalid = (field: string): never => {
    throw new Error(`${reportPath}: invalid ${field}`)
  }
  if (!mapping(value)) return invalid('document')
  if (!mapping(value.components)) return invalid('components')
  const names = Object.keys(value.components)
  for (const [position, name] of names.entries())
    if (!componentPattern.test(name)) return invalid(`components key ${String(position)}`)
  return names.sort(byCodeUnit)
}

/** Validate the hand-kept map against the API report's components and the newest surface's pages. */
export function parseCoverageMap(
  value: unknown,
  components: string[],
  surface: Surface,
): Map<string, MapEntry> {
  const fail = (message: string): never => {
    throw new Error(`${mapPath}: ${message}`)
  }
  if (!mapping(value)) return fail('invalid document')
  if (value.schema !== 1) return fail('invalid schema')
  if (!mapping(value.components)) return fail('invalid components')
  const map = new Map<string, MapEntry>()
  for (const [position, [name, entry]] of Object.entries(value.components).entries()) {
    // A rejected key is never echoed, like the surface parser's.
    if (!componentPattern.test(name)) return fail(`invalid components key ${String(position)}`)
    if (!mapping(entry) || Object.keys(entry).some((field) => field !== 'pages' && field !== 'why'))
      return fail(`invalid ${name}`)
    const listed: unknown = entry.pages
    if (!Array.isArray(listed)) return fail(`invalid ${name}.pages`)
    const pages: string[] = []
    for (const [index, key] of (listed as unknown[]).entries()) {
      if (typeof key !== 'string' || !pagePattern.test(key))
        return fail(`invalid ${name}.pages[${String(index)}]`)
      if (pages.includes(key)) return fail(`${name}.pages repeats ${key}`)
      if (!Object.hasOwn(surface.components, key))
        return fail(`${name}.pages names ${key}, which upstream ${surface.version} does not have`)
      pages.push(key)
    }
    const hasWhy = Object.hasOwn(entry, 'why')
    if (pages.length > 0) {
      if (hasWhy) return fail(`${name} has pages, so it takes no why`)
      map.set(name, { pages: pages.sort(byCodeUnit) })
      continue
    }
    if (!hasWhy) return fail(`${name} has no pages, so it needs a why`)
    const why: unknown = entry.why
    if (typeof why !== 'string' || !printable(whyPattern, why)) return fail(`invalid ${name}.why`)
    map.set(name, { pages: [], why })
  }
  for (const name of components)
    if (!map.has(name)) return fail(`${name} is in the API report but not in the map`)
  const known = new Set(components)
  for (const name of map.keys())
    if (!known.has(name)) return fail(`${name} is in the map but not in the API report`)
  return map
}

/** Join every upstream page with the library components the map lists under it. */
export function buildCoverage(
  surfaceFile: string,
  surface: Surface,
  components: string[],
  map: Map<string, MapEntry>,
): Coverage {
  const sorted = [...components].sort(byCodeUnit)
  const pages = Object.entries(surface.components)
    .map(([key, page]): CoveredPage => {
      if (!printable(titlePattern, page.title))
        throw new Error(`upstream ${surface.version}: the title of ${key} cannot be printed`)
      return {
        key,
        title: page.title,
        components: sorted.filter((name) => map.get(name)?.pages.includes(key)),
      }
    })
    .sort((a, b) => byCodeUnit(a.key, b.key))
  const noPage = sorted.flatMap((name) => {
    const why = map.get(name)?.why
    return why === undefined ? [] : [{ name, why }]
  })
  return { version: surface.version, surfaceFile, pages, noPage, componentCount: components.length }
}

const code = (name: string) => `\`${name}\``

/** Render the coverage as Markdown, before Prettier lays out its tables. */
export function renderCoverage(coverage: Coverage): string {
  const unwrapped = coverage.pages.filter((page) => page.components.length === 0)
  const lines = [
    '# Upstream coverage',
    '',
    '<!-- Generated by scripts/upstream-coverage.ts: do not edit. Run `pnpm upstream:coverage` after changing an input. -->',
    '',
    `Upstream ${code('@tabler/core')} ${coverage.version}, read from ${code(coverage.surfaceFile)}, against the components in ${code(reportPath)}, listed by ${code(mapPath)}.`,
    '',
    `- Upstream component pages: ${String(coverage.pages.length)}`,
    `- Wrapped: ${String(coverage.pages.length - unwrapped.length)}`,
    `- Not wrapped yet: ${String(unwrapped.length)}`,
    `- tabler-vue components: ${String(coverage.componentCount)}`,
    `- Components with no upstream page: ${String(coverage.noPage.length)}`,
    '',
    '## Upstream component pages',
    '',
    '| Page | Title | tabler-vue components |',
    '| --- | --- | --- |',
    ...coverage.pages.map(
      (page) =>
        `| ${code(page.key)} | ${page.title} | ${page.components.length > 0 ? page.components.map(code).join(', ') : 'Not wrapped yet'} |`,
    ),
    '',
    '## Not wrapped yet',
    '',
    ...(unwrapped.length > 0
      ? unwrapped.map((page) => `- ${code(page.key)} (${page.title})`)
      : ['Every upstream component page is wrapped.']),
    '',
    '## Components with no upstream page',
    '',
    ...(coverage.noPage.length > 0
      ? [
          '| Component | Why |',
          '| --- | --- |',
          ...coverage.noPage.map((item) => `| ${code(item.name)} | ${item.why} |`),
        ]
      : ["Every tabler-vue component renders an upstream page's markup."]),
    '',
  ]
  return lines.join('\n')
}

async function readJson(root: string, path: string): Promise<unknown> {
  const text = await readFile(resolve(root, path), 'utf8')
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new Error(`${path}: invalid JSON`)
  }
}

/** Read and validate the newest committed surface under `upstream/`, not above `atMost` when it is given. */
export async function readSurfaceFile(
  root: string,
  atMost?: string,
): Promise<{ file: string; surface: Surface }> {
  const { file: name, version } = newestSurfaceFile(await readdir(resolve(root, 'upstream')), atMost)
  const file = `upstream/${name}`
  const surface = parseSurface(file, await readJson(root, file))
  if (surface.version !== version)
    throw new Error(`${file}: version ${surface.version} does not match the file name`)
  return { file, surface }
}

async function generate(root: string): Promise<{ file: string; text: string }> {
  const { file, surface } = await readSurfaceFile(root)
  const components = parseComponents(await readJson(root, reportPath))
  const map = parseCoverageMap(await readJson(root, mapPath), components, surface)
  const markdown = renderCoverage(buildCoverage(file, surface, components, map))
  const text = await prettier.format(markdown, {
    ...(await prettier.resolveConfig(resolve(root, coveragePath))),
    parser: 'markdown',
  })
  return { file, text }
}

function sanitise(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')
}

/** Write COVERAGE.md, or with `--check` return 1 when the committed file is not what would be written. */
export async function main(argv: string[], root: string = repoRoot): Promise<number> {
  if (argv.length > 1 || (argv.length === 1 && argv[0] !== '--check')) {
    console.error(usage)
    return 2
  }
  const { file, text } = await generate(root)
  const target = resolve(root, coveragePath)
  if (argv.length === 0) {
    await writeFile(target, text)
    console.log(sanitise(`upstream-coverage: wrote ${coveragePath} from ${file}`))
    return 0
  }
  let current: string | null = null
  try {
    current = await readFile(target, 'utf8')
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
  }
  if (current !== text) {
    console.error(`upstream-coverage: ${coveragePath} is out of date; run pnpm upstream:coverage`)
    return 1
  }
  console.log(`upstream-coverage: ${coveragePath} is up to date`)
  return 0
}

let isEntryPoint = false
try {
  isEntryPoint =
    !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
} catch {
  // An unresolvable argv path is not this entry point.
}
if (isEntryPoint) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code
    })
    .catch((error: unknown) => {
      console.error(sanitise(error instanceof Error ? error.message : String(error)))
      process.exitCode = 1
    })
}
