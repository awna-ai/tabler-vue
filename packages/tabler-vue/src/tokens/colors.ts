// No candidate colors were dropped; every mapped class exists in both supported stylesheets.
export const tablerColors = [
  'primary',
  'secondary',
  'success',
  'info',
  'warning',
  'danger',
  'light',
  'dark',
  'muted',
  'blue',
  'azure',
  'indigo',
  'purple',
  'pink',
  'red',
  'orange',
  'yellow',
  'lime',
  'green',
  'teal',
  'cyan',
] as const

export type TablerColor = (typeof tablerColors)[number]
