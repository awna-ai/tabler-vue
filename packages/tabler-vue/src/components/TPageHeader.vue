<script setup lang="ts">
import { computed } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { pageHeaderContainers, pageHeaderTags } from '../tokens/page-header.js'
import type { PageHeaderContainer, PageHeaderLevel } from '../tokens/page-header.js'

const props = withDefaults(
  defineProps<{
    title: string
    pretitle?: string | undefined
    subtitle?: string | undefined
    container?: PageHeaderContainer | false
    level?: PageHeaderLevel
  }>(),
  { pretitle: undefined, subtitle: undefined, container: 'xl', level: 2 },
)
defineSlots<{
  pretitle?: () => unknown
  'title-end'?: () => unknown
  subtitle?: () => unknown
  actions?: () => unknown
  breadcrumb?: () => unknown
}>()
const { locale } = useTablerVue()
const containerClass = computed(() =>
  props.container === false
    ? undefined
    : Object.hasOwn(pageHeaderContainers, props.container)
      ? pageHeaderContainers[props.container]
      : pageHeaderContainers.xl,
)
const tag = computed(() =>
  Object.hasOwn(pageHeaderTags, props.level) ? pageHeaderTags[props.level] : pageHeaderTags[2],
)
</script>

<template>
  <div class="page-header">
    <div v-bind="containerClass ? { class: containerClass } : {}">
      <div class="row g-2 align-items-center">
        <div class="col">
          <nav v-if="$slots.breadcrumb" class="mb-1" :aria-label="locale.breadcrumb">
            <slot name="breadcrumb" />
          </nav>
          <div v-if="pretitle !== undefined || $slots.pretitle" class="page-pretitle">
            <slot name="pretitle">{{ pretitle }}</slot>
          </div>
          <component :is="tag" class="page-title flex-wrap gap-2">
            <span class="text-break">{{ title }}</span>
            <slot name="title-end" />
          </component>
          <div v-if="subtitle !== undefined || $slots.subtitle" class="page-subtitle">
            <slot name="subtitle">{{ subtitle }}</slot>
          </div>
        </div>
        <div v-if="$slots.actions" class="col-md-auto d-print-none">
          <div class="btn-list"><slot name="actions" /></div>
        </div>
      </div>
    </div>
  </div>
</template>
