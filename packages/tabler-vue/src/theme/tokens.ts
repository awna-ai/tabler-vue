/** Supported selections, including system preference (`auto`). */
export const themeModes = ['light', 'dark', 'auto'] as const
/** Primary colour tokens supported by Tabler themes CSS. */
export const themePrimaries = [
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
  'inverted',
] as const
/** Base palette tokens supported by Tabler themes CSS. */
export const themeBases = ['slate', 'gray', 'zinc', 'neutral', 'stone'] as const
/** Font tokens supported by Tabler themes CSS. */
export const themeFonts = ['sans-serif', 'serif', 'monospace', 'comic'] as const
/** Border radius tokens supported by Tabler themes CSS. */
export const themeRadii = ['0', '0.5', '1', '1.5', '2'] as const

export type ThemeMode = (typeof themeModes)[number]
export type ResolvedThemeMode = 'light' | 'dark'
export type ThemePrimary = (typeof themePrimaries)[number]
export type ThemeBase = (typeof themeBases)[number]
export type ThemeFont = (typeof themeFonts)[number]
export type ThemeRadius = (typeof themeRadii)[number]
