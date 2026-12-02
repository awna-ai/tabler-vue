/** One slide. With `src`, the default content is the image; `title` and `caption` fill the caption block. */
export interface TCarouselSlide {
  src?: string | undefined
  /** Defaults to an empty string, which marks the image decorative. */
  alt?: string | undefined
  title?: string | undefined
  caption?: string | undefined
  /** The thumb indicator's image; falls back to `src`. */
  thumbnail?: string | undefined
}

// `lines` is Bootstrap's default bar; the others are Tabler's.
export const carouselIndicatorStyles = {
  none: '',
  lines: '',
  dot: 'carousel-indicators-dot',
  thumb: 'carousel-indicators-thumb',
} as const
export type CarouselIndicators = keyof typeof carouselIndicatorStyles

// The entering item takes the first class, then both items take the second while the transition runs.
export const carouselDirections = {
  next: { enter: 'carousel-item-next', move: 'carousel-item-start' },
  previous: { enter: 'carousel-item-prev', move: 'carousel-item-end' },
} as const
export type CarouselDirection = keyof typeof carouselDirections
