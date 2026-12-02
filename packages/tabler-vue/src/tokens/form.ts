import { backgroundColors } from './background.js'

export const controlSizes = {
  sm: 'form-control-sm',
  md: '',
  lg: 'form-control-lg',
} as const

// `d-block` shows the feedback whatever sits before it: Bootstrap shows it only as a sibling after an `.is-invalid`
// or `.is-valid` control, which a slotted or wrapped control is not.
export const fieldFeedback = {
  invalid: 'invalid-feedback d-block',
  valid: 'valid-feedback d-block',
} as const

// Tabler sizes the code input's cells with its own classes, not the form-control ones.
export const otpSizes = {
  sm: 'otp-sm',
  md: '',
  lg: 'otp-lg',
} as const

export const selectSizes = {
  sm: 'form-select-sm',
  md: '',
  lg: 'form-select-lg',
} as const

export const inputGroupSizes = {
  sm: 'input-group-sm',
  md: '',
  lg: 'input-group-lg',
} as const

export const selectGroupVariants = {
  default: '',
  pills: 'form-selectgroup-pills',
  boxes: 'form-selectgroup-boxes',
} as const

// How many image checks share a row: `auto` sizes each to its picture, a number splits the row's width evenly.
export const imageCheckColumns = {
  auto: 'col-auto',
  2: 'col-6',
  3: 'col-4',
  4: 'col-3',
  6: 'col-2',
} as const

// A colour swatch is Tabler's `bg-*` class, as its docs' colour checks use, plus white.
export const colorInputColors = {
  ...backgroundColors,
  white: 'bg-white',
} as const

export type TColorInputColor = keyof typeof colorInputColors
