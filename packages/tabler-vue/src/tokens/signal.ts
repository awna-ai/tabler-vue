import type { TablerColor } from './colors.js'

export const signalColors = {
  primary: 'signal-primary',
  secondary: 'signal-secondary',
  success: 'signal-success',
  info: 'signal-info',
  warning: 'signal-warning',
  danger: 'signal-danger',
  light: 'signal-light',
  dark: 'signal-dark',
  muted: 'signal-muted',
  blue: 'signal-blue',
  azure: 'signal-azure',
  indigo: 'signal-indigo',
  purple: 'signal-purple',
  pink: 'signal-pink',
  red: 'signal-red',
  orange: 'signal-orange',
  yellow: 'signal-yellow',
  lime: 'signal-lime',
  green: 'signal-green',
  teal: 'signal-teal',
  cyan: 'signal-cyan',
} as const satisfies Record<TablerColor, string>

export const signalBars = [2, 3, 4, 5] as const
export type SignalBars = (typeof signalBars)[number]
