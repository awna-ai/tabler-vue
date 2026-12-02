export type XTone = 'a' | 'b'
export interface XItem {
  readonly id: string
  label?: string
}
export function xHelper(n: number): string {
  return String(n)
}
