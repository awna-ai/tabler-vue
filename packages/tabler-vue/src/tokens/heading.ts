export type HeadingLevel = 2 | 3 | 4 | 5 | 6

export const headingTags = {
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
} as const satisfies Record<HeadingLevel, string>
