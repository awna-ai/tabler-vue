import type { Side } from '@floating-ui/vue'

// Physical sides, as for the tooltip: Tabler keeps the start and end arrow rules out of its RTL flip.
export const popoverSides = {
  top: 'bs-popover-top',
  bottom: 'bs-popover-bottom',
  left: 'bs-popover-start',
  right: 'bs-popover-end',
} as const satisfies Record<Side, string>

export type PopoverPlacement = keyof typeof popoverSides
