export const tablerSizes = ['sm', 'md', 'lg'] as const

export type TablerSize = (typeof tablerSizes)[number]
