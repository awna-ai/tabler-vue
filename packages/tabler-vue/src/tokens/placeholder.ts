export const placeholderWidths = {
  1: 'col-1',
  2: 'col-2',
  3: 'col-3',
  4: 'col-4',
  5: 'col-5',
  6: 'col-6',
  7: 'col-7',
  8: 'col-8',
  9: 'col-9',
  10: 'col-10',
  11: 'col-11',
  12: 'col-12',
} as const
export type PlaceholderWidth = keyof typeof placeholderWidths

export const placeholderSizes = {
  xs: 'placeholder-xs',
  sm: 'placeholder-sm',
  md: '',
  lg: 'placeholder-lg',
} as const
export type PlaceholderSize = keyof typeof placeholderSizes

export const placeholderAnimations = { glow: 'placeholder-glow', wave: 'placeholder-wave' } as const
export type PlaceholderAnimation = keyof typeof placeholderAnimations
