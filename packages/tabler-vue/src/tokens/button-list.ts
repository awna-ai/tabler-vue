export const buttonListAligns = {
  start: '',
  center: 'btn-list-center',
  end: 'justify-content-end',
} as const
export type ButtonListAlign = keyof typeof buttonListAligns
