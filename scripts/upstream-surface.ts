import { realpathSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ReadableStream } from 'node:stream/web'
import { parse } from 'yaml'
import * as prettier from 'prettier'
import { definedClasses } from '../packages/tabler-vue/test/support/defined-classes.ts'

/** Upper bound on the files in upstream's component directory listing. */
export const maxPages = 200

/** Maximum duration of each upstream request in milliseconds. */
export const fetchTimeoutMs = 30_000

/** Maximum number of bytes accepted from each upstream response. */
export const maxBodyBytes = 2 * 1024 * 1024

interface Entry {
  group: string
  class: string
  desc: string
  default: boolean
}
interface Page {
  title: string
  source: string
  entries: Entry[]
}
interface ExpandedEntry extends Entry {
  expands?: string[]
}
interface Surface {
  schema: 2
  version: string
  source: string
  colors: string[]
  components: Record<
    string,
    Omit<Page, 'entries'> & { entries: ExpandedEntry[]; classes: string[]; templates: string[] }
  >
}

function mapping(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Extract YAML between exact opening and closing frontmatter fences. */
export function extractFrontmatter(text: string): string {
  const lines = text.split(/\r?\n/)
  const end = lines.indexOf('---', 1)
  if (lines[0] !== '---' || end === -1) throw new Error('no frontmatter')
  return lines.slice(1, end).join('\n')
}

/** Parse and validate a documented page, preserving group and entry order; a page without classnames has none. */
export function parsePage(name: string, text: string): Page {
  let value: unknown
  try {
    value = parse(extractFrontmatter(text), { uniqueKeys: true, maxAliasCount: 0 })
  } catch (error) {
    throw new Error(`${name}: frontmatter: ${error instanceof Error ? error.message : String(error)}`)
  }
  const invalid = (field: string): never => {
    throw new Error(`${name}: invalid ${field}`)
  }
  if (!mapping(value)) return invalid('document')
  if (typeof value.title !== 'string') return invalid('title')
  if (typeof value.source !== 'string') return invalid('source')
  if (!Object.hasOwn(value, 'classnames')) return { title: value.title, source: value.source, entries: [] }
  if (!mapping(value.classnames) || Object.keys(value.classnames).length === 0) return invalid('classnames')
  const entries: Entry[] = []
  const seen = new Set<string>()
  for (const [group, list] of Object.entries(value.classnames)) {
    const field = `classnames.${group}`
    if (!/^[a-z][a-z-]*$/.test(group)) return invalid(field)
    if (!Array.isArray(list) || list.length === 0) return invalid(field)
    for (const [index, item] of (list as unknown[]).entries()) {
      const at = `${field}[${String(index)}]`
      if (!mapping(item)) return invalid(at)
      for (const key of Object.keys(item)) {
        if (!['class', 'desc', 'default'].includes(key)) return invalid(`${at}.${key}`)
      }
      if (typeof item.class !== 'string') return invalid(`${at}.class`)
      if (typeof item.desc !== 'string') return invalid(`${at}.desc`)
      if (Object.hasOwn(item, 'default') && typeof item.default !== 'boolean') return invalid(`${at}.default`)
      const tokens = item.class.split(' ')
      if (!tokens.every((token) => /^[a-z][a-z0-9-]*$/.test(token.replace(/\{[a-z]+\}/g, 'x'))))
        return invalid(`${at}.class`)
      if (seen.has(item.class)) return invalid(`${at}.class (duplicate ${item.class})`)
      seen.add(item.class)
      entries.push({ group, class: item.class, desc: item.desc, default: item.default === true })
    }
  }
  return { title: value.title, source: value.source, entries }
}

/** Collect palette names in upstream set order, retaining each name once. */
export function paletteNames(site: unknown): string[] {
  const names = new Set<string>()
  for (const key of ['themeColors', 'colors', 'socialColors', 'colorsExtra']) {
    const set = mapping(site) ? site[key] : undefined
    if (!mapping(set)) throw new Error(`site.json: invalid ${key}`)
    for (const name of Object.keys(set)) {
      if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`site.json: invalid ${key} name ${name}`)
      names.add(name)
    }
  }
  return [...names]
}

/**
 * Expand a class whose only placeholder is `{color}` against the version's compiled stylesheet. A class with any
 * other placeholder stays a template: its values live in upstream's SCSS or prose, in no data file. An entry that
 * lists several space-separated classes expands to those classes.
 */
export function expandEntry(
  page: string,
  entry: Entry,
  names: string[],
  cssClasses: ReadonlySet<string>,
): ExpandedEntry {
  if (entry.class.includes(' ')) {
    if (entry.class.includes('{')) throw new Error(`${page}: placeholder in the class list ${entry.class}`)
    return { ...entry, expands: [...new Set(entry.class.split(' '))].sort() }
  }
  const placeholders = [...entry.class.matchAll(/\{([a-z]+)\}/g)]
  if (placeholders.length !== 1 || placeholders[0]?.[1] !== 'color') return { ...entry }
  const expands = names
    .map((name) => entry.class.replace('{color}', name))
    .filter((name) => cssClasses.has(name))
    .sort()
  if (expands.length === 0) throw new Error(`${page}: ${entry.class} expands to no class in the stylesheet`)
  return { ...entry, expands }
}

/** Build a deterministic surface from page text, palettes and compiled CSS. */
export function buildSurface({
  version,
  pages,
  site,
  cssText,
}: {
  version: string
  pages: Record<string, string>
  site: unknown
  cssText: string
}): Surface {
  const colors = paletteNames(site)
  const cssClasses = definedClasses(cssText)
  const components: Surface['components'] = Object.fromEntries(
    Object.entries(pages)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([name, text]) => {
        const page = parsePage(name, text)
        const entries = page.entries.map((entry) => expandEntry(name, entry, colors, cssClasses))
        const documented = entries.flatMap((entry) => entry.expands ?? [entry.class])
        const classes = [...new Set(documented.filter((name) => !name.includes('{')))].sort()
        const templates = [...new Set(documented.filter((name) => name.includes('{')))].sort()
        return [name, { title: page.title, source: page.source, entries, classes, templates }]
      }),
  )
  return {
    schema: 2,
    version,
    source: `https://github.com/tabler/tabler/tree/@tabler/core@${version}`,
    colors,
    components,
  }
}

/** Format surface data with the repository's Prettier settings. */
export async function formatSurface(surface: Surface): Promise<string> {
  return prettier.format(JSON.stringify(surface), {
    ...(await prettier.resolveConfig(resolve(root, 'upstream/surface.json'))),
    parser: 'json',
  })
}

const root = fileURLToPath(new URL('../', import.meta.url))
const usage = 'usage: node scripts/upstream-surface.ts <version> --tabler-core <dir> [--out <file>]'

/** The GitHub contents API listing of upstream's component pages at a release tag. */
export function pageListUrl(version: string): string {
  return `https://api.github.com/repos/tabler/tabler/contents/docs/content/ui/components?ref=${encodeURIComponent(`@tabler/core@${version}`)}`
}

const listHeaders = { Accept: 'application/vnd.github+json', 'User-Agent': 'tabler-vue-upstream-surface' }

/** Validate a contents API listing and return the component page names, sorted, without the section index. */
export function pageNames(list: unknown): string[] {
  if (!Array.isArray(list)) throw new Error('page list: not an array')
  if (list.length > maxPages) throw new Error(`page list: more than ${String(maxPages)} items`)
  const pages: string[] = []
  for (const [index, item] of (list as unknown[]).entries()) {
    if (!mapping(item) || typeof item.name !== 'string' || typeof item.type !== 'string')
      throw new Error(`page list: invalid item ${String(index)}`)
    if (item.type !== 'file' || !item.name.endsWith('.mdx')) continue
    if (!/^[a-z][a-z0-9-]*\.mdx$/.test(item.name))
      throw new Error(`page list: invalid page name ${JSON.stringify(item.name)}`)
    const name = item.name.slice(0, -'.mdx'.length)
    if (name !== 'index') pages.push(name)
  }
  if (pages.length === 0) throw new Error('page list: no component page')
  return pages.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

async function fetchText(
  url: string,
  fetch: typeof globalThis.fetch,
  headers?: Record<string, string>,
): Promise<string> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(fetchTimeoutMs),
      redirect: 'error',
      ...(headers ? { headers } : {}),
    })
    if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
    if (!response.body) throw new Error('missing response body')
    const reader = (response.body as ReadableStream<Uint8Array>).getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > maxBodyBytes) {
          await reader.cancel()
          throw new Error('body exceeds 2 MiB')
        }
        chunks.push(value)
      }
    } finally {
      reader.releaseLock()
    }
    return Buffer.concat(chunks).toString('utf8')
  } catch (error) {
    throw new Error(`${url}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * Fetch a versioned upstream surface and write it to the requested file. A non-empty `token` (from
 * `TABLER_VUE_GITHUB_TOKEN`, which CI sets to its read-only job token) authenticates the one contents API listing,
 * whose unauthenticated limit runners on shared addresses can exhaust; it is never sent to the raw file host.
 */
export async function main(
  argv: string[],
  deps: { fetch: typeof globalThis.fetch; token?: string | undefined } = {
    fetch: globalThis.fetch,
    token: process.env.TABLER_VUE_GITHUB_TOKEN,
  },
): Promise<void> {
  const version = argv[0]
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error(usage)
  const flags = new Map<string, string>()
  for (let index = 1; index < argv.length; index += 2) {
    const flag = argv[index]
    const value = argv[index + 1]
    if (
      !flag ||
      !['--tabler-core', '--out'].includes(flag) ||
      flags.has(flag) ||
      !value ||
      value.startsWith('--')
    )
      throw new Error(usage)
    flags.set(flag, value)
  }
  const directory = flags.get('--tabler-core')
  if (!directory) throw new Error(usage)
  const metadata: unknown = JSON.parse(await readFile(resolve(directory, 'package.json'), 'utf8'))
  if (!mapping(metadata) || metadata.name !== '@tabler/core')
    throw new Error('package name must be @tabler/core')
  if (metadata.version !== version)
    throw new Error(`package version must be ${version}; found ${String(metadata.version)}`)
  // Upstream documents classes from both stylesheets: the map markers moved to the vendors sheet in 1.7.
  const cssText = [
    await readFile(resolve(directory, 'dist/css/tabler.css'), 'utf8'),
    await readFile(resolve(directory, 'dist/css/tabler-vendors.css'), 'utf8'),
  ].join('\n')
  const listUrl = pageListUrl(version)
  let list: unknown
  const listText = await fetchText(
    listUrl,
    deps.fetch,
    deps.token ? { ...listHeaders, Authorization: `Bearer ${deps.token}` } : listHeaders,
  )
  try {
    list = JSON.parse(listText)
  } catch {
    throw new Error(`${listUrl}: invalid JSON`)
  }
  const names = pageNames(list)
  const base = `https://raw.githubusercontent.com/tabler/tabler/refs/tags/@tabler/core@${version}/`
  const siteUrl = base + 'shared/data/site.json'
  const siteText = await fetchText(siteUrl, deps.fetch)
  let site: unknown
  try {
    site = JSON.parse(siteText)
  } catch {
    throw new Error(`${siteUrl}: invalid JSON`)
  }
  const pages: Record<string, string> = {}
  for (const name of names) {
    pages[name] = await fetchText(base + `docs/content/ui/components/${name}.mdx`, deps.fetch)
  }
  const surface = buildSurface({ version, pages, site, cssText })
  const out = flags.get('--out') ?? resolve(root, `upstream/surface-${version}.json`)
  const formatted = await formatSurface(surface)
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, formatted)
  const written = Object.values(surface.components)
  const count = written.reduce((total, page) => total + page.classes.length, 0)
  const templates = written.reduce((total, page) => total + page.templates.length, 0)
  console.log(
    `wrote ${relative(root, resolve(out))}: ${String(written.length)} components, ${String(count)} classes, ${String(templates)} templates`,
  )
}

let isEntryPoint = false
try {
  isEntryPoint =
    !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
} catch {
  // An unresolvable argv path is not this entry point.
}

if (isEntryPoint) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(
      (error instanceof Error ? error.message : String(error)).replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' '),
    )
    process.exitCode = 1
  })
}
