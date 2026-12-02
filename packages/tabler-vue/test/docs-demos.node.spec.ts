import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import ts from 'typescript'

const root = new URL('../../../', import.meta.url)
const components = new URL('docs/components/', root)
const examples = new URL('docs/examples/', root)
const pages = readdirSync(components)
  .filter((name) => name.endsWith('.md'))
  .map((name) => name.slice(0, -3))

// These pages will move to live examples in the next docs slice.
const OWED = [
  'page-header',
  'pagination',
  'placeholder',
  'popover',
  'progress',
  'radio',
  'range',
  'ribbon',
  'segmented-control',
  'select',
  'select-group',
  'signal',
  'sortable',
  'spinner',
  'star-rating',
  'stat-tile',
  'status',
  'steps',
  'switch',
  'table',
  'tabs',
  'tag',
  'textarea',
  'timeline',
  'toast',
  'tooltip',
  'tracking',
]

test('the remaining pages are listed alphabetically without duplicates', () => {
  expect(OWED).toEqual([...new Set(OWED)].sort())
})

test.each(pages.filter((page) => !OWED.includes(page)))('%s has one live example and source', (page) => {
  const markdown = readFileSync(new URL(`${page}.md`, components), 'utf8')
  const demo = `<Demo name="${page}"`
  const snippet = `<<< @/examples/${page}.vue`
  expect(markdown.match(/<Demo\b/g)).toHaveLength(1)
  expect(markdown.split(demo)).toHaveLength(2)
  expect(markdown.split('\n').filter((line) => line === snippet)).toHaveLength(1)
  expect(markdown.indexOf(demo)).toBeLessThan(markdown.indexOf(snippet))
  expect(existsSync(new URL(`${page}.vue`, examples))).toBe(true)
})

test.each([
  ['page', 'wide'],
  ['sidebar', 'wide'],
  ['navbar', 'wide'],
  ['navbar', 'phone'],
])('%s has a %s frame', (page, attribute) => {
  const markdown = readFileSync(new URL(`${page}.md`, components), 'utf8')
  const demo = markdown.match(/<Demo\b[^>]*>/)?.[0]
  expect(demo).toMatch(new RegExp(`\\s${attribute}(?:\\s|/?>)`))
})

test.each([
  ['modal', 420],
  ['offcanvas', 420],
  ['confirm', 360],
  ['dropdown', 300],
])('%s has a frame at least %i px tall', (page, minimum) => {
  const markdown = readFileSync(new URL(`${page}.md`, components), 'utf8')
  const demos = markdown.match(/<Demo\b[^>]*>/g)
  expect(demos).toHaveLength(1)
  const height = demos?.[0]?.match(/\s:height="(\d+)"/)
  expect(height).not.toBeNull()
  expect(Number(height?.[1])).toBeGreaterThanOrEqual(minimum)
})

test.each(OWED)('%s is still owed and has no live demo', (page) => {
  const path = new URL(`${page}.md`, components)
  expect(existsSync(path)).toBe(true)
  expect(readFileSync(path, 'utf8')).not.toContain('<Demo')
})

test('examples belong to converted pages and use only local, supported sources', () => {
  expect(existsSync(examples)).toBe(true)
  for (const name of readdirSync(examples)) {
    expect(name).toMatch(/^[a-z0-9-]+\.vue$/)
    const page = name.slice(0, -4)
    expect(pages).toContain(page)
    expect(OWED).not.toContain(page)
    const path = new URL(name, examples)
    const text = readFileSync(path, 'utf8')
    // The SVG namespace is an identifier, not a fetch, so an inline SVG may name it.
    expect(text.replace(/(["'])http:\/\/www\.w3\.org\/2000\/svg\1/g, '$1$1')).not.toMatch(
      /https?:\/\/|src=["']['`]?\.{0,2}\/|src:\s*['"`]\.{0,2}\/|url\(/,
    )
    expect(text).not.toMatch(
      /v-html|innerHTML|outerHTML|srcdoc|insertAdjacentHTML|@import|<(script|style|template)\b[^>]*\ssrc\b/,
    )
    const scripts = [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
    for (const script of scripts) {
      const source = ts.createSourceFile(fileURLToPath(path), script[1] ?? '', ts.ScriptTarget.Latest)
      function checkImports(node: ts.Node) {
        if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
          expect.fail('an example may not re-export from another module')
        }
        if (ts.isImportDeclaration(node)) {
          expect(ts.isStringLiteral(node.moduleSpecifier)).toBe(true)
          if (ts.isStringLiteral(node.moduleSpecifier)) {
            expect(['vue', 'tabler-vue']).toContain(node.moduleSpecifier.text)
          }
        }
        if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
          const argument = node.arguments[0]
          expect(argument && ts.isStringLiteral(argument)).toBe(true)
          if (argument && ts.isStringLiteral(argument)) {
            expect(['vue', 'tabler-vue']).toContain(argument.text)
          }
        }
        ts.forEachChild(node, checkImports)
      }
      checkImports(source)
    }
  }
})
