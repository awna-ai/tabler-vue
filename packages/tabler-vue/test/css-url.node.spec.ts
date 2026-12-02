import { expect, test } from 'vitest'
import { cssUrl } from '../src/components/css-url'

test.each([
  ['https://example.test/avatar.svg', 'url("https://example.test/avatar.svg")'],
  ['a"b', 'url("a\\"b")'],
  ['a\\b', 'url("a\\\\b")'],
  ['a\nb', 'url("a\\a b")'],
  ['a\u007fb', 'url("a\\7f b")'],
  ['\u0000\t\r\u001f', 'url("\\0 \\9 \\d \\1f ")'],
])('escapes CSS string %j', (src, expected) => {
  expect(cssUrl(src)).toBe(expected)
})
