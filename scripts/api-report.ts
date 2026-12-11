import { spawnSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createChecker } from 'vue-component-meta'
import type { ComponentMeta } from 'vue-component-meta'
import * as prettier from 'prettier'
import ts from 'typescript'

const root = fileURLToPath(new URL('../', import.meta.url))
// A specific component's type is refused; Vue's bare `Component`, an option type for any component, prints stably.
const componentType =
  /\b(?:DefineComponent|DefineSetupFnComponent|FunctionalComponent|ComponentPublicInstanceConstructor)\b|\bComponent<|__VLS_/

/** Repository-relative location of the public API report. */
export const reportPath = 'packages/tabler-vue/api-report.json'

/** Read the API report at a base commit, returning null only when absent. */
export function reportAtBase(
  run: (args: string[]) => { status: number | null; stdout: string; stderr: string },
  commit: string,
): string | null {
  const listed = run(['ls-tree', '--name-only', commit, '--', reportPath])
  if (listed.status !== 0) throw new Error(listed.stderr || 'git ls-tree failed')
  if (listed.stdout === '') return null
  const report = run(['show', `${commit}:${reportPath}`])
  if (report.status !== 0) throw new Error(report.stderr || 'git show failed')
  return report.stdout
}

/** Extract component default re-exports, rejecting unsupported Vue export lines. */
export function componentExports(indexSource: string): { name: string; file: string }[] {
  const entries: { name: string; file: string }[] = []
  for (const [index, line] of indexSource.split(/\r?\n/).entries()) {
    const match = /^export \{ default as ([A-Za-z_$][\w$]*) \} from '(\.\/components\/[^'\/]+\.vue)'$/.exec(
      line,
    )
    if (match?.[1] && match[2]) entries.push({ name: match[1], file: match[2] })
    else if (line.includes('.vue'))
      throw new Error(`unsupported component export at line ${String(index + 1)}: ${line}`)
  }
  return entries
}

interface Member {
  name: string
  type: string
  description?: string
  deprecated?: string | true
}
interface Prop extends Member {
  required: boolean
  default?: string
}
type ExportEntry =
  | { kind: 'component' }
  | { kind: 'type'; type: string }
  | { kind: 'value'; type: string; typeOnly?: true }
  | { kind: 'interface'; members: { name: string; type: string; optional: boolean; readonly?: true }[] }

export interface Report {
  schema: 1
  exports: Record<string, ExportEntry>
  components: Record<string, { props: Prop[]; events: Member[]; slots: Member[]; exposed: Member[] }>
}

/** Split whole-type unions without splitting nested types or literals. */
export function unionMembers(type: string): string[] {
  const members: string[] = []
  const closing: string[] = []
  let quote = ''
  let start = 0
  for (let index = 0; index < type.length; index++) {
    const character = type.charAt(index)
    if (quote) {
      if (character === '\\') index++
      else if (character === quote) quote = ''
      continue
    }
    if (character === '"' || character === "'" || character === '`') {
      quote = character
      continue
    }
    const arrow = character === '=' && type[index + 1] === '>'
    if (closing.length === 0 && (arrow || character === '?')) return [type.trim()]
    if (arrow) {
      index++
      continue
    }
    if (character === '(') closing.push(')')
    else if (character === '[') closing.push(']')
    else if (character === '{') closing.push('}')
    else if (character === '<') closing.push('>')
    else if (character === closing.at(-1)) closing.pop()
    else if (character === '|' && closing.length === 0) {
      members.push(type.slice(start, index).trim())
      start = index + 1
    }
  }
  members.push(type.slice(start).trim())
  return members
}

/** Compare whole-type union members as multisets, retaining duplicates. */
export function sameUnion(a: string, b: string): boolean {
  if (a === b) return true
  const left = unionMembers(a)
  const right = unionMembers(b)
  if (left.length <= 1 || left.length !== right.length) return false
  const sortedLeft = [...left].sort()
  const sortedRight = [...right].sort()
  return sortedLeft.every((member, index) => member === sortedRight[index])
}

/** Preserve recorded union spelling while retaining all new metadata and ordering. */
export function keepRecordedOrder(next: Report, previous: Report | null): Report {
  const stable = structuredClone(next)
  if (previous === null) return stable
  const recordedType = (type: string, recorded: string | undefined): string =>
    recorded !== undefined && sameUnion(recorded, type) ? recorded : type
  const keepMembers = (members: Member[], recorded: Member[] = []): void => {
    const types = new Map(recorded.map((member) => [member.name, member.type]))
    for (const member of members) {
      member.type = recordedType(member.type, types.get(member.name))
    }
  }
  for (const [name, entry] of Object.entries(stable.exports)) {
    const recorded = previous.exports[name]
    if (entry.kind === 'type' && recorded?.kind === 'type')
      entry.type = recordedType(entry.type, recorded.type)
    else if (entry.kind === 'value' && recorded?.kind === 'value')
      entry.type = recordedType(entry.type, recorded.type)
    else if (entry.kind === 'interface' && recorded?.kind === 'interface')
      keepMembers(entry.members, recorded.members)
  }
  for (const [name, component] of Object.entries(stable.components)) {
    for (const list of ['props', 'events', 'slots', 'exposed'] as const) {
      keepMembers(component[list], previous.components[name]?.[list])
    }
  }
  return stable
}

function byName(a: { name: string }, b: { name: string }): number {
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
}

function memberEntry(member: {
  name: string
  type: string
  description: string
  tags: { name: string; text?: string }[]
}): Member {
  const deprecated = member.tags.find((tag) => tag.name === 'deprecated')
  return {
    name: member.name,
    type: member.type,
    ...(member.description ? { description: member.description } : {}),
    ...(deprecated ? { deprecated: deprecated.text || true } : {}),
  }
}

/** Retain sorted public metadata without schemas, globals or declarations. */
export function componentEntry(meta: ComponentMeta): Report['components'][string] {
  return {
    props: meta.props
      .filter(
        (prop) =>
          !prop.global ||
          prop
            .getDeclarations()
            .some((declaration) => !declaration.file.split(/[\\/]/).includes('node_modules')),
      )
      .map((prop) => ({
        ...memberEntry(prop),
        required: prop.required,
        ...(prop.default !== undefined ? { default: prop.default } : {}),
      }))
      .sort(byName),
    events: meta.events.map(memberEntry).sort(byName),
    slots: meta.slots.map(memberEntry).sort(byName),
    exposed: meta.exposed.map(memberEntry).sort(byName),
  }
}

function exportEntry(symbol: ts.Symbol, checker: ts.TypeChecker, name: string): ExportEntry {
  if (symbol.flags & (ts.SymbolFlags.Enum | ts.SymbolFlags.Class)) {
    throw new Error(`unsupported enum or class export: ${name}`)
  }
  const declarations = symbol.getDeclarations() ?? []
  const declaration = symbol.valueDeclaration ?? declarations[0]
  if (!declaration) throw new Error(`export has no declaration: ${symbol.name}`)
  if (declarations.some((item) => item.getSourceFile().fileName.endsWith('.vue'))) {
    return { kind: 'component' }
  }
  const flags = ts.TypeFormatFlags.NoTruncation
  const printType = (type: ts.Type, formatFlags = flags): string => {
    const text = checker.typeToString(type, undefined, formatFlags)
    if (componentType.test(text)) throw new Error(`unsupported component type in export: ${name}`)
    if (text.includes('import(')) throw new Error(`unsupported import type in export: ${name}`)
    return text
  }
  if (symbol.flags & ts.SymbolFlags.TypeAlias) {
    return {
      kind: 'type',
      type: printType(checker.getDeclaredTypeOfSymbol(symbol), flags | ts.TypeFormatFlags.InTypeAlias),
    }
  }
  if (symbol.flags & ts.SymbolFlags.Interface) {
    return {
      kind: 'interface',
      members: checker
        .getPropertiesOfType(checker.getDeclaredTypeOfSymbol(symbol))
        .sort(byName)
        .map((member) => {
          const memberDeclaration = member.valueDeclaration ?? member.declarations?.[0]
          if (!memberDeclaration) throw new Error(`interface member has no declaration: ${member.name}`)
          const readonly = member.declarations?.some(
            (item) =>
              ts.canHaveModifiers(item) &&
              ts.getModifiers(item)?.some((modifier) => modifier.kind === ts.SyntaxKind.ReadonlyKeyword),
          )
          return {
            name: member.name,
            type: printType(checker.getTypeOfSymbolAtLocation(member, memberDeclaration)),
            optional: !!(member.flags & ts.SymbolFlags.Optional),
            ...(readonly ? { readonly: true as const } : {}),
          }
        }),
    }
  }
  const type = printType(checker.getTypeOfSymbolAtLocation(symbol, declaration))
  return { kind: 'value', type }
}

/** Build a deterministic report using one checker for the supplied package root. */
export function buildReport(root: string): Report {
  const index = resolve(root, 'src/index.ts')
  const checker = createChecker(resolve(root, 'tsconfig.json'), { schema: false })
  const components = Object.fromEntries(
    componentExports(readFileSync(index, 'utf8'))
      .map(
        ({ name, file }) =>
          [name, componentEntry(checker.getComponentMeta(resolve(root, 'src', file)))] as const,
      )
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  )
  const program = checker.getProgram()
  if (!program) throw new Error('API checker has no program')
  const typeChecker = program.getTypeChecker()
  const source = program.getSourceFile(index)
  const module = source && typeChecker.getSymbolAtLocation(source)
  if (!module) throw new Error('API entry point has no module symbol')
  const exports = Object.fromEntries(
    typeChecker
      .getExportsOfModule(module)
      .sort(byName)
      .map((exported) => {
        const symbol =
          exported.flags & ts.SymbolFlags.Alias ? typeChecker.getAliasedSymbol(exported) : exported
        const typeOnly = exported.declarations?.some(
          (declaration) =>
            ts.isExportSpecifier(declaration) &&
            (declaration.isTypeOnly || declaration.parent.parent.isTypeOnly),
        )
        const entry = exportEntry(symbol, typeChecker, exported.name)
        return [
          exported.name,
          {
            ...entry,
            ...(entry.kind === 'value' && typeOnly ? { typeOnly: true as const } : {}),
          },
        ]
      }),
  )
  const missing = Object.entries(exports)
    .filter(([name, entry]) => entry.kind === 'component' && !Object.hasOwn(components, name))
    .map(([name]) => name)
  if (missing.length) throw new Error(`component exports missing metadata: ${missing.join(', ')}`)
  return { schema: 1, exports, components }
}

/** Format report data with the repository's report-specific Prettier settings. */
export async function formatReport(report: Report): Promise<string> {
  return prettier.format(JSON.stringify(report), {
    ...(await prettier.resolveConfig(resolve(root, reportPath))),
    parser: 'json',
  })
}

interface Changeset {
  id: string
  releases: { name: string; type: string }[]
}

/** Require a package release for a changed API after the initial baseline. */
export function changesetVerdict(input: {
  base: string | null
  current: string
  changesets: Changeset[]
  added: Set<string>
}): { ok: true; note: string } | { ok: false; message: string } {
  if (input.base === null)
    return { ok: true, note: 'no API report at the base; this commit sets the baseline' }
  if (input.base === input.current) return { ok: true, note: 'API report unchanged' }
  try {
    const base = JSON.parse(input.base) as Report
    const current = JSON.parse(input.current) as Report
    if (JSON.stringify(keepRecordedOrder(current, base)) === JSON.stringify(base))
      return { ok: true, note: 'API report unchanged apart from union member order' }
  } catch {
    // Invalid JSON falls through to the release requirement.
  }
  if (
    input.changesets.some(
      (changeset) =>
        input.added.has(changeset.id) &&
        changeset.releases.some(
          (release) => release.name === 'tabler-vue' && ['patch', 'minor', 'major'].includes(release.type),
        ),
    )
  ) {
    return { ok: true, note: 'API report changed with a changeset releasing tabler-vue' }
  }
  return {
    ok: false,
    message:
      'the public API changed (api-report.json) but no changeset releases tabler-vue: run pnpm changeset and pick a bump',
  }
}

/** Prefer the process error, then cleaned changeset diagnostics, then a fallback. */
export function statusFailure(result: { error?: Error; stdout: string; stderr: string }): string {
  if (result.error) return result.error.message
  const message = [result.stderr, result.stdout]
    .flatMap((output) => output.split(/\r?\n/))
    .map((line) => line.trim())
    .filter((line) => !line.startsWith('🦋 changeset v') && !line.startsWith('🦋 Exited with code'))
    .map((line) => line.replace(/^🦋 /, '').trim())
    .filter(Boolean)
    .join(' ')
  return message || 'changeset status did not write its output'
}

function git(args: string[]) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  if (result.error) throw result.error
  return result
}

function releaseEntries(value: unknown): { name: string; type: string }[] {
  if (!Array.isArray(value)) throw new Error('changeset status returned no releases array')
  return value.map((release: unknown) => {
    if (
      typeof release !== 'object' ||
      release === null ||
      !('name' in release) ||
      typeof release.name !== 'string' ||
      !('type' in release) ||
      typeof release.type !== 'string'
    ) {
      throw new Error('changeset status returned an invalid release')
    }
    return { name: release.name, type: release.type }
  })
}

export function addedChangesets(
  run: (args: string[]) => { status: number | null; stdout: string; stderr: string },
  base: string,
): Set<string> {
  const files = [
    run(['diff', '--name-only', '--diff-filter=A', base, '--', '.changeset']),
    run(['ls-files', '--others', '--exclude-standard', '--', '.changeset']),
  ]
  for (const result of files) {
    if (result.status !== 0) throw new Error(result.stderr || 'git changeset listing failed')
  }
  return new Set(
    files
      .flatMap((result) => result.stdout.split(/\r?\n/))
      .filter((file) => /^\.changeset\/[^/]+\.md$/.test(file) && file !== '.changeset/README.md')
      .map((file) => file.slice('.changeset/'.length, -'.md'.length)),
  )
}

async function changesetsSince(ref: string): Promise<Changeset[]> {
  const directory = await mkdtemp(join(tmpdir(), 'api-report-'))
  try {
    const output = join(directory, 'status.json')
    const result = spawnSync(
      'pnpm',
      ['exec', 'changeset', 'status', `--since=${ref}`, `--output=${output}`],
      { cwd: root, encoding: 'utf8' },
    )
    let text: string
    try {
      text = await readFile(output, 'utf8')
    } catch {
      throw new Error(statusFailure(result))
    }
    const plan: unknown = JSON.parse(text)
    if (typeof plan !== 'object' || plan === null || !('releases' in plan) || !Array.isArray(plan.releases)) {
      throw new Error('changeset status returned no releases array')
    }
    releaseEntries(plan.releases)
    if (!('changesets' in plan) || !Array.isArray(plan.changesets)) {
      throw new Error('changeset status returned no changesets array')
    }
    return plan.changesets.map((changeset: unknown) => {
      if (
        typeof changeset !== 'object' ||
        changeset === null ||
        !('id' in changeset) ||
        typeof changeset.id !== 'string' ||
        !('releases' in changeset)
      ) {
        throw new Error('changeset status returned an invalid changeset')
      }
      return { id: changeset.id, releases: releaseEntries(changeset.releases) }
    })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

function sanitise(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')
}

async function main(argv: string[]): Promise<number> {
  if (argv.length > 1 || (argv.length === 1 && argv[0] !== '--check')) {
    console.error(sanitise('usage: node scripts/api-report.ts [--check]'))
    return 2
  }
  let current: string | null = null
  try {
    current = await readFile(resolve(root, reportPath), 'utf8')
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
  }
  let previous: Report | null = null
  if (current !== null) {
    try {
      previous = JSON.parse(current) as Report
    } catch {
      // An invalid report is out of date, just like a missing report.
    }
  }
  const report = buildReport(resolve(root, 'packages/tabler-vue'))
  const stable = keepRecordedOrder(report, previous)
  const formatted = await formatReport(stable)
  if (argv.length === 0) {
    await writeFile(resolve(root, reportPath), formatted)
    console.log(sanitise(`api-report: wrote ${reportPath}`))
    return 0
  }
  if (current !== formatted) {
    console.error(sanitise(`api-report: ${reportPath} is out of date; run pnpm api:report`))
    const names = new Set([...Object.keys(previous?.components ?? {}), ...Object.keys(stable.components)])
    const changed = [...names]
      .sort()
      .filter(
        (name) => JSON.stringify(previous?.components[name]) !== JSON.stringify(stable.components[name]),
      )
    if (JSON.stringify(previous?.exports) !== JSON.stringify(stable.exports)) changed.unshift('exports')
    console.error(
      sanitise(
        `api-report: changed entries: ${changed.length ? changed.join(', ') : 'none (formatting or schema only)'}`,
      ),
    )
    return 1
  }
  const override = process.env.TABLER_VUE_API_BASE
  const strict = process.env.TABLER_VUE_STRICT === '1'
  if (strict && override !== undefined)
    console.log(sanitise('api-report: strict mode ignores TABLER_VUE_API_BASE'))
  const ref = strict ? 'origin/main' : (override ?? 'origin/main')
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(ref)) {
    console.error(sanitise('api-report: invalid TABLER_VUE_API_BASE'))
    return 2
  }
  if (git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).status !== 0) {
    if (!strict && override !== undefined) {
      console.error(sanitise(`api-report: TABLER_VUE_API_BASE does not resolve: ${ref}`))
      return 1
    }
    console.log(sanitise(`api-report: no ${ref}; skipping the changeset check`))
    return 0
  }
  const mergeBase = git(['merge-base', ref, 'HEAD'])
  if (mergeBase.status !== 0) throw new Error(mergeBase.stderr || 'git merge-base failed')
  const base = reportAtBase(git, mergeBase.stdout.trim())
  const added = addedChangesets(git, mergeBase.stdout.trim())
  let verdict = changesetVerdict({ base, current, changesets: [], added })
  if (!verdict.ok) {
    const changesets = await changesetsSince(ref)
    verdict = changesetVerdict({ base, current, changesets, added })
  }
  if (verdict.ok) console.log(sanitise(`api-report: ${verdict.note}`))
  else console.error(sanitise(`api-report: ${verdict.message}`))
  return verdict.ok ? 0 : 1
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
