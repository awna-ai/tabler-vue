import type { TablerColor } from './colors.js'

export const modalSizes = {
  sm: 'modal-sm',
  md: '',
  lg: 'modal-lg',
  xl: 'modal-xl',
  full: 'modal-full-width',
} as const satisfies Record<'sm' | 'md' | 'lg' | 'xl' | 'full', string>

export type ModalSize = keyof typeof modalSizes

export const modalStatusColors = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  success: 'bg-success',
  info: 'bg-info',
  warning: 'bg-warning',
  danger: 'bg-danger',
  light: 'bg-light',
  dark: 'bg-dark',
  muted: 'bg-muted',
  blue: 'bg-blue',
  azure: 'bg-azure',
  indigo: 'bg-indigo',
  purple: 'bg-purple',
  pink: 'bg-pink',
  red: 'bg-red',
  orange: 'bg-orange',
  yellow: 'bg-yellow',
  lime: 'bg-lime',
  green: 'bg-green',
  teal: 'bg-teal',
  cyan: 'bg-cyan',
} as const satisfies Record<TablerColor, string>
