import { hasInjectionContext, inject, provide, type Component, type InjectionKey } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import type { ModalSize } from '../tokens/modal.js'

export interface ModalOptions {
  title: string
  props?: Record<string, unknown> | undefined
  footer?: Component | undefined
  size?: ModalSize | undefined
  status?: TablerColor | undefined
  blur?: boolean | undefined
  centered?: boolean | undefined
  scrollable?: boolean | undefined
  dismissible?: boolean | undefined
  initialFocus?: string | null | undefined
}

export interface ModalHandle<R = unknown> {
  close(result?: R): void
  result: Promise<R | undefined>
}

interface ModalChannel {
  open(component: Component, options: ModalOptions): ModalHandle
  closeAll(): void
}

const modalKey: InjectionKey<ModalChannel> = Symbol('tabler-vue.modal')

export function provideModal(channel: ModalChannel): void {
  provide(modalKey, channel)
}

export function useModal(): {
  open<R = unknown>(component: Component, options: ModalOptions): ModalHandle<R>
  closeAll(): void
} {
  if (!hasInjectionContext()) throw new Error('useModal() must be called in setup()')
  const channel = inject(modalKey, undefined)
  if (!channel) throw new Error('useModal() needs a TModalHost ancestor')
  return {
    open: <R>(component: Component, options: ModalOptions) =>
      channel.open(component, options) as ModalHandle<R>,
    closeAll: () => {
      channel.closeAll()
    },
  }
}
