import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, test } from 'vitest'

const script = fileURLToPath(new URL('../scripts/fix-vue-declarations.js', import.meta.url))
const directories: string[] = []

function fixture(source: string, target = true, types = true) {
  const directory = mkdtempSync(join(tmpdir(), 'vue-declarations-'))
  directories.push(directory)
  mkdirSync(join(directory, 'nested'))
  const declaration = join(directory, 'nested/index.d.ts')
  writeFileSync(declaration, source)
  if (target) writeFileSync(join(directory, 'nested/X.vue.js'), 'export default {}')
  if (types) writeFileSync(join(directory, 'nested/X.vue.d.ts'), 'declare const X: unknown; export default X')
  return { directory, declaration }
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true })
})

test.each([
  ["export { default as X } from './X.vue'", "export { default as X } from './X.vue.js'"],
  ['import X from "./X.vue"', 'import X from "./X.vue.js"'],
  ["type X = typeof import('./X.vue')", "type X = typeof import('./X.vue.js')"],
  ["export * from 'package.vue'", "export * from 'package.vue'"],
  ["export * from './X.vue.js'", "export * from './X.vue.js'"],
])('rewrites only relative Vue specifiers: %s', (source, expected) => {
  const { directory, declaration } = fixture(source)
  const result = spawnSync(process.execPath, [script, directory], { encoding: 'utf8' })
  expect(result.status, result.stderr).toBe(0)
  expect(readFileSync(declaration, 'utf8')).toBe(expected)
  const again = spawnSync(process.execPath, [script, directory], { encoding: 'utf8' })
  expect(again.status, again.stderr).toBe(0)
  expect(readFileSync(declaration, 'utf8')).toBe(expected)
})

test('refuses a missing JavaScript target and names the declaration', () => {
  const { directory, declaration } = fixture("export * from './X.vue'", false)
  const result = spawnSync(process.execPath, [script, directory], { encoding: 'utf8' })
  expect(result.status).toBe(1)
  expect(result.stderr).toContain(declaration)
  expect(result.stderr).toContain('X.vue.js')
})

test('refuses a missing type target even when the JavaScript target exists', () => {
  const { directory, declaration } = fixture("export * from './X.vue'", true, false)
  const result = spawnSync(process.execPath, [script, directory], { encoding: 'utf8' })
  expect(result.status).toBe(1)
  expect(result.stderr).toContain(declaration)
  expect(result.stderr).toContain('X.vue.d.ts')
  expect(readFileSync(declaration, 'utf8')).toBe("export * from './X.vue'")
})
