export const dividerAligns = {
  start: 'hr-text-start',
  end: 'hr-text-end',
} as const

export type DividerAlign = 'center' | keyof typeof dividerAligns
