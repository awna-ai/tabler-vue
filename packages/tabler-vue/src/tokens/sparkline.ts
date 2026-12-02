import type { TablerSize } from './sizes.js'

export const sparklineSizes = {
  sm: 'sparkline-sm',
  md: '',
  lg: 'sparkline-lg',
} as const satisfies Record<TablerSize, string>
