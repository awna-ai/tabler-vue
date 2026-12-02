import { expect, test } from 'vitest'
import { contrastRatio, srgb } from './support/contrast'

test('rejects unparsed canvas colors and accepts the sentinel color', () => {
  expect(() => srgb('not-a-color')).toThrow('Invalid canvas color')
  expect(srgb('rgb(1 2 3)')).toEqual([1 / 255, 2 / 255, 3 / 255, 1])
})

test('rejects a translucent contrast backdrop', () => {
  expect(() => contrastRatio('white', 'rgb(0 0 0 / 50%)')).toThrow('opaque background')
})
