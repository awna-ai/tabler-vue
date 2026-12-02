import type { TablerColor } from './colors.js'

export const toastColors = {
  primary: 'toast-primary',
  secondary: 'toast-secondary',
  success: 'toast-success',
  info: 'toast-info',
  warning: 'toast-warning',
  danger: 'toast-danger',
  light: 'toast-light',
  dark: 'toast-dark',
  muted: 'toast-muted',
  blue: 'toast-blue',
  azure: 'toast-azure',
  indigo: 'toast-indigo',
  purple: 'toast-purple',
  pink: 'toast-pink',
  red: 'toast-red',
  orange: 'toast-orange',
  yellow: 'toast-yellow',
  lime: 'toast-lime',
  green: 'toast-green',
  teal: 'toast-teal',
  cyan: 'toast-cyan',
} as const satisfies Record<TablerColor, string>

export const toastPlacements = {
  'top-start': ['top-0', 'start-0'],
  'top-center': ['top-0', 'start-50', 'translate-middle-x'],
  'top-end': ['top-0', 'end-0'],
  'bottom-start': ['bottom-0', 'start-0'],
  'bottom-center': ['bottom-0', 'start-50', 'translate-middle-x'],
  'bottom-end': ['bottom-0', 'end-0'],
} as const satisfies Record<string, readonly string[]>

export type ToastPlacement = keyof typeof toastPlacements
