export const avatarSizes = {
  xxs: 'avatar-xxs',
  xs: 'avatar-xs',
  sm: 'avatar-sm',
  md: 'avatar-md',
  lg: 'avatar-lg',
  xl: 'avatar-xl',
  '2xl': 'avatar-2xl',
} as const
export type AvatarSize = keyof typeof avatarSizes

export const avatarListSizes = {
  xxs: 'avatar-list-xxs',
  xs: 'avatar-list-xs',
  sm: 'avatar-list-sm',
  md: 'avatar-list-md',
  lg: 'avatar-list-lg',
  xl: 'avatar-list-xl',
  '2xl': 'avatar-list-2xl',
} as const satisfies Record<AvatarSize, string>

// Tabler's default avatar radius is already a pill.
export const avatarShapes = {
  circle: '',
  square: 'avatar-square',
} as const
export type AvatarShape = keyof typeof avatarShapes
