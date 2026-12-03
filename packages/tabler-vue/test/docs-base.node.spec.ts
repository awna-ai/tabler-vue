import { expect, test } from 'vitest'

const root = new URL('../../../', import.meta.url)
const { docsBase } = (await import(new URL('docs/.vitepress/base.js', root).href)) as {
  docsBase: (value?: string) => string
}

test.each([undefined, ''])('defaults the docs base to / for %s', (value) => {
  expect(docsBase(value)).toBe('/')
})

test.each(['/', '/tabler-vue/', '/a/b/'])('preserves the docs base %s', (value) => {
  expect(docsBase(value)).toBe(value)
})

test.each([
  'tabler-vue/',
  '/tabler-vue',
  '//',
  '/a//b/',
  '/../',
  '/a/./',
  '/a b/',
  'https://x.test/',
  '/a?b/',
])('rejects the invalid docs base %s', (value) => {
  expect(() => docsBase(value)).toThrow(
    'TABLER_VUE_DOCS_BASE must be a path that starts and ends with /, such as /tabler-vue/',
  )
})
