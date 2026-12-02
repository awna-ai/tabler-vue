import { realpathSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseAllDocuments } from 'yaml'
import { readSurfaceFile } from './upstream-coverage.ts'
import { diffSurfaces, formatDiff, parseSurface } from './upstream-diff.ts'

/** The first line of every bump comment; the workflow edits the comment that starts with it. */
export const commentMarker = '<!-- tabler-vue:upstream-diff -->'

/** GitHub refuses a comment body over 65536 characters; this leaves room for the fixed lines. */
export const maxCommentChars = 60000

const repoRoot = fileURLToPath(new URL('../', import.meta.url))
const maxInputBytes = 20 * 1024 * 1024
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const usage =
  'usage: node scripts/upstream-bump.ts versions <base-lockfile> <head-lockfile> | comment <base-version> <new-surface.json>'
const truncatedLine =
  '_Truncated: the diff is longer than one comment. Run `pnpm upstream:diff` on the two surfaces to read all of it._'

function mapping(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The `@tabler/core` version a pnpm lockfile resolves for the library package, without its peer suffix. */
export function lockedCoreVersion(label: string, text: string): string {
  // pnpm 10 and later put the package manager's own lock in a first document, before the project's.
  let documents: unknown[]
  try {
    documents = Array.from(parseAllDocuments(text), (document) => {
      if (document.errors.length > 0) throw new Error('invalid')
      return document.toJS() as unknown
    })
  } catch {
    throw new Error(`${label}: invalid YAML`)
  }
  const libraries = documents.flatMap((lock) => {
    const importers = mapping(lock) ? lock.importers : undefined
    return mapping(importers) && 'packages/tabler-vue' in importers ? [importers['packages/tabler-vue']] : []
  })
  if (libraries.length > 1) throw new Error(`${label}: more than one document locks packages/tabler-vue`)
  const library = libraries[0]
  const devDependencies = mapping(library) ? library.devDependencies : undefined
  const core = mapping(devDependencies) ? devDependencies['@tabler/core'] : undefined
  if (!mapping(core) || typeof core.version !== 'string')
    throw new Error(`${label}: no @tabler/core in packages/tabler-vue devDependencies`)
  const version = core.version.replace(/\(.*\)$/, '')
  if (!versionPattern.test(version)) throw new Error(`${label}: @tabler/core version is not X.Y.Z`)
  return version
}

/** The pull request comment: the marker, the diff (cut at a line end to fit `maxChars`) and where it came from. */
export function commentBody(
  diff: string,
  baselineFile: string,
  newVersion: string,
  maxChars = maxCommentChars,
): string {
  const footer = [
    '',
    `Compared with \`${baselineFile}\`, the newest committed surface at or below the base branch. The \`check (latest)\` job runs the class contract on ${newVersion}.`,
    '',
  ].join('\n')
  const text = diff.endsWith('\n') ? diff : `${diff}\n`
  const fixed = commentMarker.length + 1 + footer.length
  if (fixed + text.length <= maxChars) return `${commentMarker}\n${text}${footer}`
  const budget = maxChars - fixed - truncatedLine.length - 2
  const cut = text.lastIndexOf('\n', budget - 1)
  const kept = cut < 0 ? '' : text.slice(0, cut + 1)
  return `${commentMarker}\n${kept}\n${truncatedLine}\n${footer}`
}

async function readInput(path: string): Promise<string> {
  if ((await stat(path)).size > maxInputBytes) throw new Error(`${basename(path)}: larger than 20 MB`)
  return readFile(path, 'utf8')
}

/** `versions` prints `base=` and `head=` lines for `$GITHUB_OUTPUT`; `comment` prints the comment body. */
export async function main(argv: string[], root: string = repoRoot): Promise<string> {
  const [command, first, second] = argv
  if (argv.length !== 3 || !first || !second) throw new Error(usage)
  if (command === 'versions') {
    const base = lockedCoreVersion('base lockfile', await readInput(first))
    const head = lockedCoreVersion('head lockfile', await readInput(second))
    return `base=${base}\nhead=${head}\n`
  }
  if (command === 'comment' && versionPattern.test(first)) {
    // The baseline is the newest committed surface not above the base branch's version: what the library has adopted.
    const { file, surface: oldSurface } = await readSurfaceFile(root, first)
    let value: unknown
    try {
      value = JSON.parse(await readInput(second))
    } catch (error) {
      throw error instanceof SyntaxError ? new Error('new surface: invalid JSON') : error
    }
    const newSurface = parseSurface('new surface', value)
    const diff = formatDiff(oldSurface.version, newSurface.version, diffSurfaces(oldSurface, newSurface))
    return commentBody(diff, file, newSurface.version)
  }
  throw new Error(usage)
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
    (text) => {
      process.stdout.write(text)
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
