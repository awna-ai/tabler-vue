<script lang="ts">
import type { FunctionalComponent } from 'vue'

// Renders its children with no element of its own, for a navbar with no container.
const Bare: FunctionalComponent = (_props, { slots }) => slots.default?.()
</script>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { DropdownMenuItem } from 'reka-ui'
import CollapsePanel from './CollapsePanel.vue'
import TBadge from './TBadge.vue'
import TDropdown from './TDropdown.vue'
import {
  navBadgeColor,
  navItemActive,
  navItemHasChildren,
  navLinkAttrs,
  navLinkClass,
  useNavCollapse,
  type NavLinkAttrs,
  type TNavItem,
} from './navbar.js'
import { useTablerVue } from '../config/inject.js'
import { pageHeaderContainers } from '../tokens/page-header.js'
import {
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
  props.sticky ? navbarFlags.sticky : undefined,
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
      <div v-if="$slots.brand" class="navbar-brand navbar-brand-autodark"><slot name="brand" /></div>
      <div v-if="$slots.end" :class="endClass"><slot name="end" /></div>
      <CollapsePanel :id="collapseId" class="navbar-collapse" :open="shown" :instant="instant">
        <nav :aria-label="name">
          <ul class="navbar-nav">
            <template v-for="item in items" :key="item.key">
              <li
                v-if="navItemHasChildren(item)"
                class="nav-item dropdown"
                :class="{ active: navItemActive(item) }"
              >
                <TDropdown>
                  <template #trigger>
                    <button type="button" class="nav-link dropdown-toggle" :disabled="item.disabled === true">
                      <span v-if="$slots.icon" class="nav-link-icon"><slot name="icon" :item="item" /></span>
                      <span class="nav-link-title">{{ item.label }}</span>
                      <TBadge v-if="item.badge" size="sm" v-bind="navBadgeColor(item)">{{
                        item.badge.label
                      }}</TBadge>
                    </button>
                  </template>
                  <DropdownMenuItem
                    v-for="child in item.children"
                    :key="child.key"
                    as-child
                    :disabled="child.disabled === true"
                  >
                    <slot
                      name="item"
                      :item="child"
                      :active="child.active === true"
                      :menu="true"
                      :link-class="navLinkClass(child, true)"
                      :attrs="navLinkAttrs(child)"
                    >
                      <a
                        :class="[
                          'dropdown-item',
                          { active: child.active === true, disabled: child.disabled === true },
                        ]"
                        v-bind="navLinkAttrs(child)"
                        >{{ child.label }}</a
                      >
                    </slot>
                  </DropdownMenuItem>
                </TDropdown>
              </li>
              <li v-else class="nav-item" :class="{ active: item.active === true }">
                <slot
                  name="item"
                  :item="item"
                  :active="item.active === true"
                  :menu="false"
                  :link-class="navLinkClass(item, false)"
                  :attrs="navLinkAttrs(item)"
                >
                  <component
                    :is="item.href !== undefined || item.disabled === true ? 'a' : 'span'"
                    :class="['nav-link', { disabled: item.disabled === true }]"
                    v-bind="navLinkAttrs(item)"
                  >
                    <span v-if="$slots.icon" class="nav-link-icon"><slot name="icon" :item="item" /></span>
                    <span class="nav-link-title">{{ item.label }}</span>
                    <TBadge v-if="item.badge" size="sm" v-bind="navBadgeColor(item)">{{
                      item.badge.label
                    }}</TBadge>
                  </component>
                </slot>
              </li>
            </template>
          </ul>
        </nav>
      </CollapsePanel>
    </component>
  </component>
</template>
