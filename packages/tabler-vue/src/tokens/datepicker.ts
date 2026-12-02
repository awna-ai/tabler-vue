import type { Placement } from '@floating-ui/vue'

/** One date, several dates, or a range of two. */
export type TDatepickerMode = 'single' | 'multiple' | 'range'

/** Which edge of the field the popup lines up with. */
export type TDatepickerPlacement = 'left' | 'center' | 'right'

// Tabler's own selection modes.
export const datepickerModes = {
  single: 'single',
  multiple: 'multiple',
  range: 'multiple-ranged',
} as const satisfies Record<TDatepickerMode, string>

// Where the popup goes when it sits in an overlay's layer, which places it with floating-ui instead of the calendar.
export const datepickerPlacements = {
  left: 'bottom-start',
  center: 'bottom',
  right: 'bottom-end',
} as const satisfies Record<TDatepickerPlacement, Placement>
