import { existsSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { expect, test } from 'vitest'
import { isTablerWidgetSource, tablerWidgetModules } from '../tabler-widgets.js'

const packageRoot = fileURLToPath(new URL('../node_modules/@tabler/core/', import.meta.url))

// Read each new reached file for module-scope code and HTML sinks before adding it.
const widgetHelpers = new Set([
  'js/src/bootstrap/base-component.ts',
  'js/src/bootstrap/dom/data.ts',
  'js/src/bootstrap/dom/event-handler.ts',
  'js/src/bootstrap/dom/manipulator.ts',
  'js/src/bootstrap/dom/selector-engine.ts',
  'js/src/bootstrap/util/component-functions.ts',
  'js/src/bootstrap/util/config.ts',
  'js/src/bootstrap/util/index.ts',
  'js/src/util/prefers-reduced-motion.ts',
])

test('freezes the exact widget module names', () => {
  expect(Object.isFrozen(tablerWidgetModules)).toBe(true)
  expect(tablerWidgetModules).toEqual([
    'autosize',
    'clipboard',
    'confetti',
    'countup',
    'datepicker',
    'input-mask',
    'otp-input',
    'sortable',
    'sparkline',
    'strength',
    'switch-icon',
  ])
})

test.each(tablerWidgetModules)('accepts only the exact source specifier for %s', (name) => {
  const id = `@tabler/core/js/src/${name}`
  expect(isTablerWidgetSource(id)).toBe(true)
  for (const suffix of ['.ts', '.js', '/child', '?raw', '-extra', '/']) {
    expect(isTablerWidgetSource(id + suffix), id + suffix).toBe(false)
  }
})

test.each(tablerWidgetModules)('keeps the installed %s import graph narrow', (name) => {
  const entry = `js/src/${name}.ts`
  expect(existsSync(resolve(packageRoot, entry)), entry).toBe(true)
  const reached = new Set<string>()
  const bare = new Set<string>()

  function walk(file: string) {
    const path = relative(packageRoot, file).replaceAll('\\', '/')
    if (reached.has(path)) return
    reached.add(path)
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    function visit(node: ts.Node) {
      let specifier: ts.Expression | undefined
      if (ts.isImportDeclaration(node)) {
        const clause = node.importClause
        if (clause?.phaseModifier === ts.SyntaxKind.TypeKeyword) return
        if (
          clause &&
          !clause.name &&
          clause.namedBindings &&
          ts.isNamedImports(clause.namedBindings) &&
          clause.namedBindings.elements.length > 0 &&
          clause.namedBindings.elements.every((element) => element.isTypeOnly)
        )
          return
        specifier = node.moduleSpecifier
      } else if (ts.isExportDeclaration(node)) {
        if (node.isTypeOnly) return
        specifier = node.moduleSpecifier
      } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        specifier = node.arguments[0]
        expect(specifier && ts.isStringLiteral(specifier), path).toBe(true)
      }
      if (specifier && ts.isStringLiteral(specifier)) {
        const id = specifier.text
        if (!id.startsWith('.')) bare.add(id)
        else {
          const target = resolve(dirname(file), id.replace(/\.js$/, ''))
          const resolved = [`${target}.ts`, resolve(target, 'index.ts')].find(existsSync)
          expect(resolved, `${path} imports ${id}`).toBeDefined()
          if (resolved) walk(resolved)
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }

  walk(resolve(packageRoot, entry))
  const files = [...reached].sort()
  const message = `${name}: reached ${files.join(', ')}; bare imports: ${[...bare].sort().join(', ')}`
  expect(
    files.filter((file) => file !== entry && !widgetHelpers.has(file)),
    message,
  ).toEqual([])
  // A bare import in an allowed module would be bundled, since it is not a declared package.
  expect([...bare].sort(), message).toEqual([])
})
