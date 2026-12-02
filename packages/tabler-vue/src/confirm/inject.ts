import { hasInjectionContext, inject, provide, type InjectionKey } from 'vue'
import type { TablerColor } from '../tokens/colors.js'

export interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel: string
  cancelLabel?: string
  tone?: TablerColor
}

interface ConfirmChannel {
  request(options: ConfirmOptions): Promise<boolean>
}

const confirmKey: InjectionKey<ConfirmChannel> = Symbol('tabler-vue.confirm')

export function provideConfirm(channel: ConfirmChannel): void {
  provide(confirmKey, channel)
}

export function useConfirm(): { confirm(options: ConfirmOptions): Promise<boolean> } {
  if (!hasInjectionContext()) throw new Error('useConfirm() must be called in setup()')
  const channel = inject(confirmKey, undefined)
  if (!channel) throw new Error('useConfirm() needs a TConfirmHost ancestor')
  return { confirm: (options) => channel.request(options) }
}
