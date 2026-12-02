<script setup lang="ts">
import { ConfigProvider, injectConfigProviderContext } from 'reka-ui'
import type { ConfigProviderProps } from 'reka-ui'
import { computed } from 'vue'
import { provideTablerVue } from '../config/inject.js'
import type { TablerDirection } from '../config/inject.js'
import type { TablerLocale } from '../config/locale.js'

interface Props {
  locale?: Partial<TablerLocale>
  dir?: TablerDirection
}

const props = defineProps<Props>()
defineSlots<{ default?: () => unknown }>()

const config = provideTablerVue({ locale: () => props.locale, dir: () => props.dir })
const outerConfig = injectConfigProviderContext(null)
const rekaProps = computed(() => {
  const inherited: ConfigProviderProps = {}
  if (outerConfig?.nonce?.value !== undefined) inherited.nonce = outerConfig.nonce.value
  if (outerConfig?.teleportTo?.value !== undefined) inherited.teleportTo = outerConfig.teleportTo.value
  if (outerConfig?.scrollBody?.value !== undefined) inherited.scrollBody = outerConfig.scrollBody.value
  if (outerConfig?.useId !== undefined) inherited.useId = outerConfig.useId
  return inherited
})
</script>

<template>
  <ConfigProvider v-bind="rekaProps" :dir="config.dir.value">
    <slot />
  </ConfigProvider>
</template>
