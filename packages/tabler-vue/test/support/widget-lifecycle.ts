import { expect } from 'vitest'

interface WidgetRegistry {
  getInstance(element: HTMLElement): unknown
}

/** The body's children, taken before a widget renders, to compare with after it unmounts. */
export function bodyChildren(): Element[] {
  return [...document.body.children]
}

/**
 * Checks what every Tabler widget must leave after unmounting: no instance registered on its element, and no element
 * left in `<body>` beyond what was there before it rendered (the renderer's own container excepted).
 */
export function expectWidgetReleased(
  Widget: WidgetRegistry,
  element: HTMLElement,
  before: readonly Element[],
  container: Element,
): void {
  expect(Widget.getInstance(element), 'an instance is still registered on the element').toBeNull()
  const left = [...document.body.children].filter((child) => child !== container && !before.includes(child))
  expect(left.map((child) => child.outerHTML)).toEqual([])
}
