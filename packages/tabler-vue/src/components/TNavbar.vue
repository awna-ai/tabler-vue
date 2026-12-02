<script lang="ts">
import type { FunctionalComponent } from 'vue'

// Renders its children with no element of its own, for a navbar with no container.
const Bare: FunctionalComponent = (_props, { slots }) => slots.default?.()
</script>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import CollapsePanel from './CollapsePanel.vue'
import NavbarMenu from './NavbarMenu.vue'
import { useNavCollapse, type NavLinkAttrs, type TNavItem } from './navbar.js'
import { useTablerVue } from '../config/inject.js'
import { pageHeaderContainers } from '../tokens/page-header.js'
import {
  navbarBrandPads,
  navbarRowDirections,
  navbarEndOrders,
  navbarExpands,
  navbarFlags,
  navbarTags,
  type NavbarExpand,
  type NavbarTag,
} from '../tokens/navbar.js'
import type { PageContainer } from '../tokens/page.js'

const props = withDefaults(
  defineProps<{
    items?: readonly TNavItem[]
    expand?: NavbarExpand
    stacked?: boolean
    dark?: boolean
    sticky?: boolean
    transparent?: boolean
    overlap?: boolean
    container?: PageContainer | false
    label?: string | undefined
    tag?: NavbarTag
  }>(),
  {
    items: () => [],
    expand: 'md',
    stacked: false,
    dark: false,
    sticky: false,
    transparent: false,
    overlap: false,
    container: 'xl',
    label: undefined,
    tag: 'header',
  },
)
const open = defineModel<boolean>('open', { default: false })
defineSlots<{
  brand?: () => unknown
  end?: () => unknown
  icon?: (props: { item: TNavItem }) => unknown
  item?: (props: {
    item: TNavItem
    active: boolean
    menu: boolean
    linkClass: string
    attrs: NavLinkAttrs
  }) => unknown
}>()
const { locale } = useTablerVue()
const collapseId = useId()

const expand = computed(() => (Object.hasOwn(navbarExpands, props.expand) ? props.expand : 'md'))
const tag = computed(() => (navbarTags.includes(props.tag) ? props.tag : 'header'))
const rootClass = computed(() => [
  'navbar',
  navbarExpands[expand.value] || undefined,
  props.sticky && !props.stacked ? navbarFlags.sticky : undefined,
  props.transparent ? navbarFlags.transparent : undefined,
  props.overlap ? navbarFlags.overlap : undefined,
])
const endClass = computed(() => ['navbar-nav', 'flex-row', navbarEndOrders[expand.value] || undefined])
const containerClass = computed(() =>
  props.container === false
    ? undefined
    : Object.hasOwn(pageHeaderContainers, props.container)
      ? pageHeaderContainers[props.container]
      : pageHeaderContainers.xl,
)
const toggler = computed(() => expand.value !== 'always')
const togglerEl = ref<HTMLButtonElement>()
const { shown, instant } = useNavCollapse(toggler, open, togglerEl)
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim() ? props.label : locale.value.navbar,
)

const wrapper = computed(() => (containerClass.value ? 'div' : Bare))
const wrapperAttrs = computed(() => (containerClass.value ? { class: containerClass.value } : {}))
</script>

<template>
  <div v-if="stacked" :class="sticky ? navbarFlags.sticky : undefined">
    <component :is="tag" :class="rootClass" :data-bs-theme="dark ? 'dark' : undefined">
      <component :is="wrapper" v-bind="wrapperAttrs">
        <button
          v-if="toggler"
          ref="togglerEl"
          class="navbar-toggler"
          type="button"
          :aria-controls="collapseId"
          :aria-expanded="open ? 'true' : 'false'"
          :aria-label="locale.navbarToggle"
          @click="open = !open"
        >
          <span class="navbar-toggler-icon" />
        </button>
        <div
          v-if="$slots.brand"
          :class="['navbar-brand', 'navbar-brand-autodark', 'pe-0', navbarBrandPads[expand] || undefined]"
        >
          <slot name="brand" />
        </div>
        <div v-if="$slots.end" :class="endClass"><slot name="end" /></div>
      </component>
    </component>
    <div :class="navbarExpands[expand] || undefined">
      <CollapsePanel :id="collapseId" class="navbar-collapse" :open="shown" :instant="instant">
        <div
          :class="['navbar', transparent ? navbarFlags.transparent : undefined]"
          :data-bs-theme="dark ? 'dark' : undefined"
        >
          <component :is="wrapper" v-bind="wrapperAttrs">
            <div
              :class="[
                'row',
                'flex-column',
                navbarRowDirections[expand] || undefined,
                'flex-fill',
                'align-items-center',
              ]"
            >
              <div class="col">
                <NavbarMenu :items="items" :label="name">
                  <template v-if="$slots.icon" #icon="scope"><slot name="icon" v-bind="scope" /></template>
                  <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template>
                </NavbarMenu>
              </div>
            </div>
          </component>
        </div>
      </CollapsePanel>
    </div>
  </div>
  <component :is="tag" v-else :class="rootClass" :data-bs-theme="dark ? 'dark' : undefined">
    <component :is="wrapper" v-bind="wrapperAttrs">
      <button
        v-if="toggler"
        ref="togglerEl"
        class="navbar-toggler"
        type="button"
        :aria-controls="collapseId"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-label="locale.navbarToggle"
        @click="open = !open"
      >
        <span class="navbar-toggler-icon" />
      </button>
      <div v-if="$slots.brand" class="navbar-brand navbar-brand-autodark"><slot name="brand" /></div>
      <div v-if="$slots.end" :class="endClass"><slot name="end" /></div>
      <CollapsePanel :id="collapseId" class="navbar-collapse" :open="shown" :instant="instant">
        <NavbarMenu :items="items" :label="name">
          <template v-if="$slots.icon" #icon="scope"><slot name="icon" v-bind="scope" /></template>
          <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template>
        </NavbarMenu>
      </CollapsePanel>
    </component>
  </component>
</template>
