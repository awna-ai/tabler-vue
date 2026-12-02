import { readdir, readFile } from 'node:fs/promises'
import { expect, test } from 'vitest'
import { parse, type SFCDescriptor } from 'vue/compiler-sfc'

const sourceRoot = new URL('../src/', import.meta.url)

// Vue treats uppercase SCRIPT tags as custom blocks.
const scriptBlocks = (descriptor: SFCDescriptor) => [
  descriptor.script,
  descriptor.scriptSetup,
  ...descriptor.customBlocks.filter((block) => block.type.toLowerCase() === 'script'),
]

test.each([
  ['<script lang="ts" src="../x.js"></script>', true],
  ['<script data-x=">" src="../x.js"></script>', true],
  ['<SCRIPT src="../x.js"></SCRIPT>', true],
  ['<script setup lang="ts">const a = 1</script>', false],
])('detects external SFC scripts: %s', (source, expected) => {
  const { descriptor } = parse(source)
  expect(scriptBlocks(descriptor).some((block) => block?.src !== undefined)).toBe(expected)
})

test('keeps every library SFC script inline', async () => {
  const files = (await readdir(sourceRoot, { recursive: true })).filter((file) => file.endsWith('.vue'))
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    const source = await readFile(new URL(file, sourceRoot), 'utf8')
    const { descriptor } = parse(source, { filename: file })
    expect(descriptor.script?.src, `${file} must not have a script src attribute`).toBeUndefined()
    expect(descriptor.scriptSetup?.src, `${file} must not have a script setup src attribute`).toBeUndefined()
    for (const block of scriptBlocks(descriptor)) {
      expect(block?.src, `${file} must not have a script src attribute`).toBeUndefined()
    }
  }
})
