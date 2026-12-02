export const spinnerVariants = { border: 'spinner-border', grow: 'spinner-grow' } as const
export type SpinnerVariant = keyof typeof spinnerVariants

export const spinnerSmall = {
  border: 'spinner-border-sm',
  grow: 'spinner-grow-sm',
} as const satisfies Record<SpinnerVariant, string>
export type SpinnerSize = 'sm' | 'md'
