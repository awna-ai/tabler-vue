import { computed, hasInjectionContext, inject, provide, toValue } from 'vue'
import type { App, ComputedRef, InjectionKey, MaybeRefOrGetter } from 'vue'
import { defaultLocale } from './locale.js'
import type { TablerLocale } from './locale.js'

export type TablerDirection = 'ltr' | 'rtl'

export interface TablerVueOptions {
  locale?: MaybeRefOrGetter<Partial<TablerLocale> | undefined>
  dir?: MaybeRefOrGetter<TablerDirection | undefined>
}

export interface TablerVueConfig {
  readonly locale: ComputedRef<Readonly<TablerLocale>>
  readonly dir: ComputedRef<TablerDirection>
}

const configKey: InjectionKey<TablerVueConfig> = Symbol('tabler-vue.config')
const defaults = Object.freeze<TablerVueConfig>({
  locale: computed(() => defaultLocale),
  dir: computed(() => 'ltr'),
})

/** Provides reactive options over the ancestor configuration, or app defaults. */
export function provideTablerVue(options: TablerVueOptions = {}, app?: App): TablerVueConfig {
  const parent = app ? defaults : useTablerVue()
  const config: TablerVueConfig = {
    locale: computed(() => {
      const locale = toValue(options.locale)
      const merged = { ...defaultLocale }
      for (const key of Object.keys(defaultLocale) as (keyof TablerLocale)[]) {
        const value = locale?.[key]
        merged[key] = typeof value === 'string' ? value : parent.locale.value[key]
      }
      return Object.freeze(merged)
    }),
    dir: computed(() => {
      const dir = toValue(options.dir)
      return dir === 'ltr' || dir === 'rtl' ? dir : parent.dir.value
    }),
  }
  if (app) app.provide(configKey, config)
  else provide(configKey, config)
  return config
}

/** Returns ancestor options or defaults from setup or `app.runWithContext()`. */
export function useTablerVue(): TablerVueConfig {
  if (!hasInjectionContext())
    throw new Error('useTablerVue() must be called in setup() or inside app.runWithContext()')
  return inject(configKey, defaults)
}
