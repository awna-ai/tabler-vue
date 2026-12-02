import type { TablerColor } from './colors.js'

// The first word is the edge the ribbon hangs on; the second is the end of that edge.
// `end` is Tabler's default: the end edge, near the top.
export const ribbonPositions = {
  end: '',
  start: 'ribbon-start',
  'end-bottom': 'ribbon-bottom',
  'start-bottom': 'ribbon-bottom ribbon-start',
  'top-end': 'ribbon-top',
  'top-start': 'ribbon-top ribbon-start',
} as const
export type RibbonPosition = keyof typeof ribbonPositions

// Matches the solid badge colours.
export const ribbonColors = {
  primary: 'bg-primary text-primary-fg',
  secondary: 'bg-secondary text-secondary-fg',
  success: 'bg-success text-success-fg',
  info: 'bg-info text-info-fg',
  warning: 'bg-warning text-warning-fg',
  danger: 'bg-danger text-danger-fg',
  light: 'bg-light text-light-fg',
  dark: 'bg-dark text-dark-fg',
  muted: 'bg-muted text-muted-fg',
  blue: 'bg-blue text-blue-fg',
  azure: 'bg-azure text-azure-fg',
  indigo: 'bg-indigo text-indigo-fg',
  purple: 'bg-purple text-purple-fg',
  pink: 'bg-pink text-pink-fg',
  red: 'bg-red text-red-fg',
  orange: 'bg-orange text-orange-fg',
  yellow: 'bg-yellow text-yellow-fg',
  lime: 'bg-lime text-lime-fg',
  green: 'bg-green text-green-fg',
  teal: 'bg-teal text-teal-fg',
  cyan: 'bg-cyan text-cyan-fg',
} as const satisfies Record<TablerColor, string>
