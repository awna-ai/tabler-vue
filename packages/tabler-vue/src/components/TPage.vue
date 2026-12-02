<script lang="ts">
import type { FunctionalComponent } from 'vue'

// Renders its children with no element of its own, so the page needs a wrapper only for a layout class.
const Bare: FunctionalComponent = (_props, { slots }) => slots.default?.()
</script>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { pageHeaderContainers } from '../tokens/page-header.js'
import { pageLayouts } from '../tokens/page.js'
import type { PageContainer, PageLayout } from '../tokens/page.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    container?: PageContainer | false
    centered?: boolean
    layout?: PageLayout | undefined
  }>(),
  { container: 'xl', centered: false, layout: undefined },
)
defineSlots<{
  default?: () => unknown
  sidebar?: () => unknown
  navbar?: () => unknown
  header?: () => unknown
  footer?: () => unknown
}>()
const { locale } = useTablerVue()
const mainId = useId()
const main = ref<HTMLElement>()

const containerClass = computed(() =>
  props.container === false
    ? undefined
    : Object.hasOwn(pageHeaderContainers, props.container)
      ? pageHeaderContainers[props.container]
      : pageHeaderContainers.xl,
)
const layoutClass = computed(() =>
  props.layout !== undefined && Object.hasOwn(pageLayouts, props.layout)
    ? pageLayouts[props.layout]
    : undefined,
)
const wrapper = computed(() => (layoutClass.value ? 'div' : Bare))
// The wrapper stands where body stands in Tabler's own layouts, so it fills the viewport and the page fills it.
const wrapperAttrs = computed(() =>
  layoutClass.value ? { class: [layoutClass.value, 'd-flex', 'flex-column', 'min-vh-100'] } : {},
)
const pageClass = computed(() => [
  'page',
  props.centered ? 'page-center' : undefined,
  layoutClass.value ? 'flex-fill' : undefined,
  // Boxed pages centre with auto side margins, which stop a flex item stretching across its wrapper.
  layoutClass.value ? 'w-100' : undefined,
])
const centeredMainClass = computed(() => (containerClass.value ? [containerClass.value, 'py-4'] : 'py-4'))

function skipToMain(event: MouseEvent) {
  if (!main.value) return
  event.preventDefault()
  main.value.focus()
}
</script>

<template>
  <component :is="wrapper" v-bind="wrapperAttrs">
    <a class="visually-hidden-focusable skip-link" :href="`#${mainId}`" @click="skipToMain">{{
      locale.skipToContent
    }}</a>
    <div v-bind="$attrs" :class="pageClass">
      <template v-if="!centered">
        <slot name="sidebar" />
        <slot name="navbar" />
      </template>
      <main v-if="centered" :id="mainId" ref="main" tabindex="-1" :class="centeredMainClass">
        <slot name="header" />
        <slot />
        <footer v-if="$slots.footer" class="footer footer-transparent d-print-none">
          <slot name="footer" />
        </footer>
      </main>
      <div v-else class="page-wrapper">
        <slot name="header" />
        <main :id="mainId" ref="main" tabindex="-1" class="page-body">
          <div v-if="containerClass" :class="containerClass"><slot /></div>
          <slot v-else />
        </main>
        <footer v-if="$slots.footer" class="footer footer-transparent d-print-none">
          <div v-if="containerClass" :class="containerClass"><slot name="footer" /></div>
          <slot v-else name="footer" />
        </footer>
      </div>
    </div>
  </component>
</template>
