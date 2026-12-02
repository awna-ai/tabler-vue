import type { TablerColor } from './colors.js'

// Tabler defines no step classes for theme colours; the default uses the theme primary.
export const stepsColors = {
  blue: 'steps-blue',
  azure: 'steps-azure',
  indigo: 'steps-indigo',
  purple: 'steps-purple',
  pink: 'steps-pink',
  red: 'steps-red',
  orange: 'steps-orange',
  yellow: 'steps-yellow',
  lime: 'steps-lime',
  green: 'steps-green',
  teal: 'steps-teal',
  cyan: 'steps-cyan',
} as const satisfies Partial<Record<TablerColor, string>>

export type StepsColor = keyof typeof stepsColors
