// `xl` goes past the shared sm/md/lg sizes because Tabler has a fourth height.
export const progressSizes = { sm: 'progress-sm', md: '', lg: 'progress-lg', xl: 'progress-xl' } as const
export type ProgressSize = keyof typeof progressSizes
