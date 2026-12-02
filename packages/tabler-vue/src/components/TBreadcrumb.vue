<script setup lang="ts">
import { computed, h, type FunctionalComponent } from 'vue'
import type { BreadcrumbItem } from './breadcrumb.js'
import { breadcrumbSeparators, type BreadcrumbSeparator } from '../tokens/breadcrumb.js'
import { useTablerVue } from '../config/inject.js'

const props = withDefaults(
  defineProps<{
    items: readonly BreadcrumbItem[]
    separator?: BreadcrumbSeparator | undefined
    muted?: boolean | undefined
    label?: string | undefined
    nav?: boolean | undefined
  }>(),
  { separator: 'slash', nav: true, muted: false, label: undefined },
)
defineSlots<{ item?: (props: { item: BreadcrumbItem; index: number; current: boolean }) => unknown }>()
const { locale } = useTablerVue()
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim() ? props.label : locale.value.breadcrumb,
)
const Wrapper: FunctionalComponent<{ nav: boolean; landmark: string }> = (props, { slots }) =>
  props.nav ? h('nav', { 'aria-label': props.landmark }, slots.default?.()) : slots.default?.()[0]
Wrapper.props = ['nav', 'landmark']
const lastIndex = computed(() => props.items.length - 1)
const listClasses = computed(() => [
  props.separator !== 'slash' && Object.hasOwn(breadcrumbSeparators, props.separator)
    ? breadcrumbSeparators[props.separator]
    : undefined,
  { 'breadcrumb-muted': props.muted },
])
</script>

<template>
  <Wrapper v-if="items.length" :nav="nav" :landmark="name">
    <ol class="breadcrumb" :class="listClasses">
      <li
        v-for="(item, index) in items"
        :key="index"
        class="breadcrumb-item"
        :class="{ active: index === lastIndex, disabled: item.disabled && index !== lastIndex }"
        :aria-current="index === lastIndex ? 'page' : undefined"
      >
        <slot name="item" :item="item" :index="index" :current="index === lastIndex">
          <a v-if="item.href && !item.disabled && index !== lastIndex" :href="item.href">{{ item.label }}</a>
          <template v-else>{{ item.label }}</template>
        </slot>
      </li>
    </ol>
  </Wrapper>
</template>
