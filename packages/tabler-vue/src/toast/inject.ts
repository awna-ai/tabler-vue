import { hasInjectionContext, inject, provide, type InjectionKey } from 'vue'
import type { TablerColor } from '../tokens/colors.js'

export type ToastIntent = 'status' | 'alert'

export interface ToastOptions {
  message: string
  title?: string | undefined
  meta?: string | undefined
  color?: TablerColor | undefined
  intent?: ToastIntent | undefined
  autohide?: boolean | undefined
  delay?: number | undefined
  dismissible?: boolean | undefined
}

export interface ToastHandle {
  close(): void
  closed: Promise<void>
}

interface ToastChannel {
  show(options: ToastOptions): ToastHandle
  clear(): void
}

const toastKey: InjectionKey<ToastChannel> = Symbol('tabler-vue.toast')

export function provideToast(channel: ToastChannel): void {
  provide(toastKey, channel)
}

export function useToast(): { show(options: ToastOptions): ToastHandle; clear(): void } {
  if (!hasInjectionContext()) throw new Error('useToast() must be called in setup()')
  const channel = inject(toastKey, undefined)
  if (!channel) throw new Error('useToast() needs a TToastHost ancestor')
  return {
    show: (options) => channel.show(options),
    clear: () => {
      channel.clear()
    },
  }
}
