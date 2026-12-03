import axe, { type ElementContext, type RunOptions } from 'axe-core'
import { expect } from 'vitest'

export async function expectNoAxeViolations(
  element: ElementContext,
  options: RunOptions = {},
  { incomplete = false }: { incomplete?: boolean } = {},
): Promise<void> {
  const { violations, incomplete: incompleteResults } = await axe.run(element, options)
  expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([])
  if (incomplete) {
    expect(
      incompleteResults.filter(({ id }) => id === 'color-contrast').map(({ id, help }) => `${id}: ${help}`),
    ).toEqual([])
  }
}
