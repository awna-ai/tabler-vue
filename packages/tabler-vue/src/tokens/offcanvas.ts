export const offcanvasPlacements = {
  start: 'offcanvas-start',
  end: 'offcanvas-end',
  top: 'offcanvas-top',
  bottom: 'offcanvas-bottom',
} as const satisfies Record<'start' | 'end' | 'top' | 'bottom', string>

export type OffcanvasPlacement = keyof typeof offcanvasPlacements
