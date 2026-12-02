/** One nav entry: `value` (unique among the items) is what `v-model` holds, and an `href` makes it a link. */
export interface TNavOverflowItem {
  value: string
  label: string
  href?: string | undefined
  disabled?: boolean | undefined
}

// Sub-pixel widths add up with rounding error, so a row that fits exactly is not pushed into the menu.
const tolerance = 0.01

/**
 * The indexes, in order, of the items that stay in the row. Every item stays when the row holds them all. Otherwise
 * the row keeps the longest run of items from the start that fits beside the "More" trigger, plus the active item
 * wherever it is, so the current page never hides in the menu.
 */
export function fitNavItems(
  widths: readonly number[],
  more: number,
  gap: number,
  available: number,
  active: number,
): number[] {
  const span = (parts: readonly number[]) =>
    parts.reduce((sum, width) => sum + width, 0) + gap * Math.max(parts.length - 1, 0)
  if (span(widths) <= available + tolerance) return widths.map((_, index) => index)
  const kept = active >= 0 && active < widths.length ? [active] : []
  for (const [index, width] of widths.entries()) {
    if (index === active) continue
    const row = [...kept.map((keptIndex) => widths[keptIndex] ?? 0), width, more]
    if (span(row) > available + tolerance) break
    kept.push(index)
  }
  return kept.sort((a, b) => a - b)
}
