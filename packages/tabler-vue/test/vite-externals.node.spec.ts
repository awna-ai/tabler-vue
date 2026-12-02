import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { isExternal, outputFileName, stripStorePaths } from '../vite.config.js'

test.each([
  ['@tabler/core', true],
  ['@tabler/core/dist/css/tabler.min.css', true],
  ['vue', true],
  ['vue/server-renderer', true],
  ['vanilla-calendar-pro', true],
  ['sortablejs', true],
  ['imask', true],
  ['imask/esm/index.js', true],
  ['@tabler/core/js/src/input-mask', false],
  ['@tabler/core/js/src/datepicker', false],
  ['@tabler/core/js/src/bootstrap/base-component', true],
  ['@tabler/core/js/src/bootstrap', true],
  ['@tabler/core/js/tabler', true],
  ['@tabler/core/js/src/dropdown', true],
  ['@tabler/core/js/src/datepicker.ts', true],
  [join(tmpdir(), 'build-root/node_modules/@tabler/core/js/src/bootstrap/dom/data.ts'), false],
  [join(tmpdir(), 'build-root/node_modules/vue/index.js'), false],
  ['./x', false],
  ['/x', false],
  ['@tabler/core-evil', false],
])('externalizes %s: %s', (id, external) => {
  expect(isExternal(id)).toBe(external)
})

const store = join(
  tmpdir(),
  'build-root/node_modules/.pnpm/@tabler+core@1.7.5_x@1.0.0/node_modules/@tabler/core/js/src',
)

test.each([
  [{ name: 'components/TButton', facadeModuleId: '/repo/src/components/TButton.vue' }, '[name].vue.js'],
  [{ name: 'index', facadeModuleId: '/repo/src/index.ts' }, '[name].js'],
  [
    { name: 'node_modules/x', facadeModuleId: join(store, 'switch-icon.ts') },
    'vendor/tabler-core/switch-icon.js',
  ],
  [
    { name: 'node_modules/x', facadeModuleId: join(store, 'bootstrap/dom/event-handler.ts') },
    'vendor/tabler-core/bootstrap/dom/event-handler.js',
  ],
  [{ name: 'node_modules/x', facadeModuleId: join(tmpdir(), 'node_modules/other/js/src/a.ts') }, '[name].js'],
  [{ name: 'virtual', facadeModuleId: null }, '[name].js'],
])('names the output of %o as %s', (chunk, fileName) => {
  expect(outputFileName(chunk)).toBe(fileName)
})

test("strips the bundler's module-path comments that name node_modules, and nothing else", () => {
  const code = [
    'import a from "./a.js";',
    '// ../../node_modules/.pnpm/@tabler+core@1.7.5_x@1.0.0/node_modules/@tabler/core/js/src/clipboard.ts',
    '/** Licensed under MIT */',
    '// src/widgets/clipboard.ts',
    'const url = "node_modules/kept-in-code";',
  ].join('\n')
  expect(stripStorePaths(code)).toBe(
    [
      'import a from "./a.js";',
      '/** Licensed under MIT */',
      '// src/widgets/clipboard.ts',
      'const url = "node_modules/kept-in-code";',
    ].join('\n'),
  )
})
