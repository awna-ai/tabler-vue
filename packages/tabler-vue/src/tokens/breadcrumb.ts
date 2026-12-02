export const breadcrumbSeparators = {
  dots: 'breadcrumb-dots',
  arrows: 'breadcrumb-arrows',
  bullets: 'breadcrumb-bullets',
} as const

export type BreadcrumbSeparator = 'slash' | keyof typeof breadcrumbSeparators
