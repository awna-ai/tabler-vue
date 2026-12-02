import { realpathSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

interface Entry {
  group: string
  class: string
  desc: string
  default: boolean
  expands?: string[]
}
interface Component {
  title: string
  source: string
  entries: Entry[]
  classes: string[]
  templates: string[]
}
interface Surface {
  schema: 2
  version: string
  components: Record<string, Component>
}
interface Rename {
  from: string
  to: string
}
interface Counted {
  name: string
  classes: number
}
interface ClassChange {
  component: string
  added: string[]
  removed: string[]
  renamed: Rename[]
}
interface SurfaceDiff {
  components: { added: Counted[]; removed: Counted[]; renamed: Rename[] }
  classes: ClassChange[]
}

const usage = 'usage: node scripts/upstream-diff.ts <old.json> <new.json>'
const namePattern = /^[a-z][a-z0-9-]*$/

function mapping(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** A class name safe to print: lowercase words and hyphens, with `{word}` placeholders. */
function printable(name: unknown): name is string {
  return typeof name === 'string' && namePattern.test(name.replace(/\{[a-z]+\}/g, 'x'))
}

/** An entry's class as written: one or more printable names separated by single spaces. */
function printableList(value: unknown): value is string {
  return typeof value === 'string' && value.split(' ').every(printable)
}

/** Validate a schema 2 surface file, restricting every printed name to plain class characters. */
export function parseSurface(label: string, value: unknown): Surface {
  const invalid = (field: string): never => {
    throw new Error(`${label}: invalid ${field}`)
  }
  if (!mapping(value)) return invalid('document')
  if (value.schema !== 2) return invalid('schema')
  if (typeof value.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(value.version)) return invalid('version')
  if (!mapping(value.components)) return invalid('components')
  const components: Record<string, Component> = {}
  for (const [position, [key, page]] of Object.entries(value.components).entries()) {
    // A rejected key is never echoed: a later job may show this error beside untrusted input.
    if (!namePattern.test(key)) return invalid(`components key ${String(position)}`)
    const at = `components.${key}`
    if (!mapping(page)) return invalid(at)
    if (typeof page.title !== 'string') return invalid(`${at}.title`)
    if (typeof page.source !== 'string') return invalid(`${at}.source`)
    if (!Array.isArray(page.entries)) return invalid(`${at}.entries`)
    for (const field of ['classes', 'templates'] as const) {
      const list: unknown = page[field]
      if (!Array.isArray(list) || !list.every(printable)) return invalid(`${at}.${field}`)
    }
    const entries: Entry[] = []
    for (const [index, item] of (page.entries as unknown[]).entries()) {
      const where = `${at}.entries[${String(index)}]`
      if (!mapping(item)) return invalid(where)
      if (typeof item.group !== 'string' || !/^[a-z][a-z-]*$/.test(item.group))
        return invalid(`${where}.group`)
      if (!printableList(item.class)) return invalid(`${where}.class`)
      if (typeof item.desc !== 'string') return invalid(`${where}.desc`)
      if (typeof item.default !== 'boolean') return invalid(`${where}.default`)
      const expands: unknown = item.expands
      if (Object.hasOwn(item, 'expands') && (!Array.isArray(expands) || !expands.every(printable)))
        return invalid(`${where}.expands`)
      entries.push({
        group: item.group,
        class: item.class,
        desc: item.desc,
        default: item.default,
        ...(Array.isArray(expands) ? { expands: expands as string[] } : {}),
      })
    }
    components[key] = {
      title: page.title,
      source: page.source,
      entries,
      classes: page.classes as string[],
      templates: page.templates as string[],
    }
  }
  return { schema: 2, version: value.version, components }
}

/** Every name a set of entries documents: a color template's expansions, else the class as written. */
function names(entries: Entry[]): Set<string> {
  return new Set(entries.flatMap((entry) => entry.expands ?? [entry.class]))
}

/** 1 for an equal title, else the Jaccard index of the two components' names. */
function renameScore(from: Component, to: Component): number {
  if (from.title.trim() !== '' && from.title === to.title) return 1
  const a = names(from.entries)
  const b = names(to.entries)
  if (a.size === 0 || b.size === 0) return 0
  const shared = [...a].filter((name) => b.has(name)).length
  return shared / new Set([...a, ...b]).size
}

function classChange(component: string, from: Component, to: Component): ClassChange {
  const oldClasses = new Set(from.entries.map((entry) => entry.class))
  const newClasses = new Set(to.entries.map((entry) => entry.class))
  const removedEntries = from.entries.filter((entry) => !newClasses.has(entry.class))
  const addedEntries = to.entries.filter((entry) => !oldClasses.has(entry.class))
  const taken = new Set<Entry>()
  const renamed: Rename[] = []
  const hiddenOld = new Set<string>()
  const hiddenNew = new Set<string>()
  for (const entry of removedEntries) {
    const match = addedEntries.find(
      (other) =>
        entry.desc.trim() !== '' &&
        !taken.has(other) &&
        other.group === entry.group &&
        other.desc === entry.desc,
    )
    if (!match) continue
    taken.add(match)
    renamed.push({ from: entry.class, to: match.class })
    // A rename hides its own names, except that a color template still reports the palette names it gains or
    // loses: only the names whose palette name both sides share are hidden.
    const oldColors = colors(entry)
    const newColors = colors(match)
    for (const name of hidden(entry, oldColors, newColors)) hiddenOld.add(name)
    for (const name of hidden(match, newColors, oldColors)) hiddenNew.add(name)
  }
  const before = names(from.entries)
  const after = names(to.entries)
  return {
    component,
    added: [...after].filter((name) => !before.has(name) && !hiddenNew.has(name)).sort(byCodeUnit),
    removed: [...before].filter((name) => !after.has(name) && !hiddenOld.has(name)).sort(byCodeUnit),
    renamed,
  }
}

function hidden(entry: Entry, own: Map<string, string>, other: Map<string, string>): string[] {
  if (own.size === 0) return [...names([entry])]
  return [...own].filter(([color]) => other.has(color)).map(([, name]) => name)
}

/** The palette names of a `{color}` template's expansions, each mapped to its class. */
function colors(entry: Entry): Map<string, string> {
  const parts = entry.class.split('{color}')
  const expands = entry.expands
  if (parts.length !== 2 || !expands) return new Map()
  const [prefix = '', suffix = ''] = parts
  return new Map(expands.map((name) => [name.slice(prefix.length, name.length - suffix.length), name]))
}

/** Compare two surfaces: components and classes added, removed or renamed, in a stable order. */
export function diffSurfaces(oldSurface: Surface, newSurface: Surface): SurfaceDiff {
  const before = oldSurface.components
  const after = newSurface.components
  const removed = Object.keys(before)
    .filter((key) => !Object.hasOwn(after, key))
    .sort(byCodeUnit)
  const added = Object.keys(after)
    .filter((key) => !Object.hasOwn(before, key))
    .sort(byCodeUnit)
  const candidates = removed
    .flatMap((from) =>
      added.map((to) => ({
        from,
        to,
        score: renameScore(before[from] as Component, after[to] as Component),
      })),
    )
    .filter((pair) => pair.score >= 0.5)
    .sort((a, b) => b.score - a.score || byCodeUnit(a.from, b.from) || byCodeUnit(a.to, b.to))
  const usedOld = new Set<string>()
  const usedNew = new Set<string>()
  const renamed: Rename[] = []
  for (const pair of candidates) {
    if (usedOld.has(pair.from) || usedNew.has(pair.to)) continue
    usedOld.add(pair.from)
    usedNew.add(pair.to)
    renamed.push({ from: pair.from, to: pair.to })
  }
  renamed.sort((a, b) => byCodeUnit(a.from, b.from))
  const counted = (key: string, page: Component): Counted => ({
    name: key,
    classes: names(page.entries).size,
  })
  const pairs: [string, Component, Component][] = [
    ...Object.keys(after)
      .filter((key) => Object.hasOwn(before, key))
      .map((key): [string, Component, Component] => [key, before[key] as Component, after[key] as Component]),
    ...renamed.map(({ from, to }): [string, Component, Component] => [
      to,
      before[from] as Component,
      after[to] as Component,
    ]),
  ]
  return {
    components: {
      added: added.filter((key) => !usedNew.has(key)).map((key) => counted(key, after[key] as Component)),
      removed: removed
        .filter((key) => !usedOld.has(key))
        .map((key) => counted(key, before[key] as Component)),
      renamed,
    },
    classes: pairs
      .sort(([a], [b]) => byCodeUnit(a, b))
      .map(([key, from, to]) => classChange(key, from, to))
      .filter((change) => change.added.length + change.removed.length + change.renamed.length > 0),
  }
}

const code = (name: string) => `\`${name}\``
const count = (n: number) => `${String(n)} ${n === 1 ? 'class' : 'classes'}`
const renames = (list: Rename[]) => list.map(({ from, to }) => `${code(from)} → ${code(to)}`).join(', ')

/** Render a diff as Markdown a pull request comment can carry. */
export function formatDiff(oldVersion: string, newVersion: string, diff: SurfaceDiff): string {
  const lines = [`## Upstream surface: ${oldVersion} → ${newVersion}`, '']
  const { added, removed, renamed } = diff.components
  const componentCount = added.length + removed.length + renamed.length
  if (componentCount + diff.classes.length === 0) {
    return [...lines, 'No component or class was added, removed or renamed.', ''].join('\n')
  }
  if (componentCount > 0) {
    lines.push(
      '### Components',
      '',
      ...added.map((page) => `- added: ${code(page.name)} (${count(page.classes)})`),
      ...removed.map((page) => `- removed: ${code(page.name)} (${count(page.classes)})`),
      ...renamed.map((pair) => `- renamed: ${renames([pair])}`),
      '',
    )
  }
  if (diff.classes.length > 0) {
    lines.push('### Classes', '')
    for (const change of diff.classes) {
      lines.push(`#### ${code(change.component)}`, '')
      if (change.added.length > 0) lines.push(`- added: ${change.added.map(code).join(', ')}`)
      if (change.removed.length > 0) lines.push(`- removed: ${change.removed.map(code).join(', ')}`)
      if (change.renamed.length > 0) lines.push(`- renamed: ${renames(change.renamed)}`)
      lines.push('')
    }
  }
  return lines.join('\n')
}

async function readSurface(path: string): Promise<Surface> {
  const text = await readFile(path, 'utf8')
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error(`${path}: invalid JSON`)
  }
  return parseSurface(path, value)
}

/** Read two surface files and return their diff as Markdown. */
export async function main(argv: string[]): Promise<string> {
  const [oldPath, newPath] = argv
  if (argv.length !== 2 || !oldPath || !newPath) throw new Error(usage)
  const oldSurface = await readSurface(oldPath)
  const newSurface = await readSurface(newPath)
  return formatDiff(oldSurface.version, newSurface.version, diffSurfaces(oldSurface, newSurface))
}

let isEntryPoint = false
try {
  isEntryPoint =
    !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
} catch {
  // An unresolvable argv path is not this entry point.
}

if (isEntryPoint) {
  main(process.argv.slice(2)).then(
    (report) => {
      process.stdout.write(report)
    },
    (error: unknown) => {
      console.error(
        (error instanceof Error ? error.message : String(error)).replace(
          /[\u0000-\u001f\u007f-\u009f]+/g,
          ' ',
        ),
      )
      process.exitCode = 1
    },
  )
}
