export const cardStatusPositions = {
  top: 'card-status-top',
  start: 'card-status-start',
  bottom: 'card-status-bottom',
} as const
export type CardStatusPosition = keyof typeof cardStatusPositions

export const cardLinkEffects = {
  pop: 'card-link-pop',
  rotate: 'card-link-rotate',
} as const
export type CardLinkEffect = keyof typeof cardLinkEffects

export const cardStampSizes = {
  md: '',
  lg: 'card-stamp-lg',
} as const satisfies Record<'md' | 'lg', string>
export type CardStampSize = keyof typeof cardStampSizes
