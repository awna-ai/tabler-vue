import type { Side } from '@floating-ui/vue'

// Physical sides: Tabler keeps the start and end arrow rules out of its RTL flip.
export const tooltipSides = {
  top: 'bs-tooltip-top',
  bottom: 'bs-tooltip-bottom',
  left: 'bs-tooltip-start',
  right: 'bs-tooltip-end',
} as const satisfies Record<Side, string>

export type TooltipPlacement = keyof typeof tooltipSides
