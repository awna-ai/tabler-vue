import type { TablerColor } from './colors.js'
import type { HeadingLevel } from './heading.js'

export const timelineIconColors = {
  primary: 'bg-primary-lt',
  secondary: 'bg-secondary-lt',
  success: 'bg-success-lt',
  info: 'bg-info-lt',
  warning: 'bg-warning-lt',
  danger: 'bg-danger-lt',
  light: 'bg-light-lt',
  dark: 'bg-dark-lt',
  muted: 'bg-muted-lt',
  blue: 'bg-blue-lt',
  azure: 'bg-azure-lt',
  indigo: 'bg-indigo-lt',
  purple: 'bg-purple-lt',
  pink: 'bg-pink-lt',
  red: 'bg-red-lt',
  orange: 'bg-orange-lt',
  yellow: 'bg-yellow-lt',
  lime: 'bg-lime-lt',
  green: 'bg-green-lt',
  teal: 'bg-teal-lt',
  cyan: 'bg-cyan-lt',
} as const satisfies Record<TablerColor, string>

export type TimelineHeadingLevel = HeadingLevel
export { headingTags as timelineHeadingTags } from './heading.js'
