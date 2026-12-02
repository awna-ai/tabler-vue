export type PageHeaderContainer = 'xl' | 'fluid'
export const pageHeaderContainers = {
  xl: 'container-xl',
  fluid: 'container-fluid',
} as const satisfies Record<PageHeaderContainer, string>
export type PageHeaderLevel = 1 | 2 | 3
export const pageHeaderTags = {
  1: 'h1',
  2: 'h2',
  3: 'h3',
} as const satisfies Record<PageHeaderLevel, string>
