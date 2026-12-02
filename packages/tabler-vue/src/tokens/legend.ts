import type { TablerColor } from './colors.js'

export const legendColors = {
  primary: 'legend-primary',
  secondary: 'legend-secondary',
  success: 'legend-success',
  info: 'legend-info',
  warning: 'legend-warning',
  danger: 'legend-danger',
  light: 'legend-light',
  dark: 'legend-dark',
  muted: 'legend-muted',
  blue: 'legend-blue',
  azure: 'legend-azure',
  indigo: 'legend-indigo',
  purple: 'legend-purple',
  pink: 'legend-pink',
  red: 'legend-red',
  orange: 'legend-orange',
  yellow: 'legend-yellow',
  lime: 'legend-lime',
  green: 'legend-green',
  teal: 'legend-teal',
  cyan: 'legend-cyan',
} as const satisfies Record<TablerColor, string>

export type LegendSize = 'md' | 'lg'
