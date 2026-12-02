import type { PageHeaderContainer } from './page-header.js'

export type PageContainer = PageHeaderContainer
export type PageLayout = 'fluid' | 'boxed'
export const pageLayouts = {
  fluid: 'layout-fluid',
  boxed: 'layout-boxed',
} as const satisfies Record<PageLayout, string>
