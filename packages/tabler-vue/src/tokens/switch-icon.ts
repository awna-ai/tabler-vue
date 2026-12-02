export type SwitchIconVariant =
  | 'fade'
  | 'flip'
  | 'scale'
  | 'slide-up'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'slide-start'
  | 'slide-end'

export const switchIconVariants = {
  fade: 'switch-icon-fade',
  flip: 'switch-icon-flip',
  scale: 'switch-icon-scale',
  'slide-up': 'switch-icon-slide-up',
  'slide-down': 'switch-icon-slide-down',
  'slide-left': 'switch-icon-slide-left',
  'slide-right': 'switch-icon-slide-right',
  'slide-start': 'switch-icon-slide-start',
  'slide-end': 'switch-icon-slide-end',
} as const satisfies Record<SwitchIconVariant, string>
