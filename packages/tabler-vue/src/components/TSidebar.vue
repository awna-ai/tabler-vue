<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import CollapsePanel from './CollapsePanel.vue'
import TBadge from './TBadge.vue'
import { sidebarEntryIsHeading, type TSidebarEntry } from './sidebar.js'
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
import {
  sidebarExpands,
  sidebarFlags,
  sidebarTags,
  type SidebarExpand,
  type SidebarTag,
} from '../tokens/sidebar.js'

const props = withDefaults(
  defineProps<{
    items?: readonly TSidebarEntry[]
    expand?: SidebarExpand
    dark?: boolean
    end?: boolean
    label?: string | undefined
    tag?: SidebarTag
  }>(),
  {
    items: () => [],
    expand: 'lg',
    dark: false,
    end: false,
    label: undefined,
    tag: 'aside',
  },
)
const open = defineModel<boolean>('open', { default: false })
defineSlots<{
  brand?: () => unknown
  footer?: () => unknown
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

const expand = computed(() => (Object.hasOwn(sidebarExpands, props.expand) ? props.expand : 'lg'))
const tag = computed(() => (sidebarTags.includes(props.tag) ? props.tag : 'aside'))
const rootClass = computed(() => [
  'navbar',
  'navbar-vertical',
  sidebarExpands[expand.value],
  props.end ? sidebarFlags.end : undefined,
])
const toggler = computed(() => expand.value !== 'always')
const togglerEl = ref<HTMLButtonElement>()
const { shown, instant } = useNavCollapse(toggler, open, togglerEl)
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim() ? props.label : locale.value.sidebar,
)

// A group is a disclosure: its links show in place, in the page's tab order, while it is open. The current section
// starts open, and a section that becomes current (a route change) opens too; only the user closes one.
const openGroups = ref(new Set<string>())
watch(
  () =>
    props.items
      .filter((item): item is TNavItem => !sidebarEntryIsHeading(item))
      .filter((item) => navItemHasChildren(item) && navItemActive(item))
      .map((item) => item.key),
  // The getter makes a new list on every change of `items`, so only a key that was not active before opens its group:
  // a group the user closed stays closed while its section stays current.
  (keys, previous: readonly string[] = []) => {
    for (const key of keys) if (!previous.includes(key)) openGroups.value.add(key)
  },
  { immediate: true },
)
function groupOpen(item: TNavItem): boolean {
  return item.disabled !== true && openGroups.value.has(item.key)
}
function toggleGroup(item: TNavItem): void {
  if (item.disabled === true) return
  if (openGroups.value.has(item.key)) openGroups.value.delete(item.key)
  else openGroups.value.add(item.key)
}
function groupId(index: number): string {
  return collapseId + '-group-' + String(index)
}
</script>

<template>
  <component :is="tag" :class="rootClass" :data-bs-theme="dark ? 'dark' : undefined">
    <div class="container-fluid">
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
      <div v-if="$slots.footer" class="navbar-footer">
        <ul class="navbar-nav">
          <li class="nav-item dropup"><slot name="footer" /></li>
        </ul>
      </div>
      <CollapsePanel :id="collapseId" class="navbar-collapse" :open="shown" :instant="instant">
        <nav :aria-label="name">
          <ul class="navbar-nav">
            <template v-for="(item, index) in items" :key="item.key">
              <li v-if="sidebarEntryIsHeading(item)" class="nav-section-title">{{ item.heading }}</li>
              <li
                v-else-if="navItemHasChildren(item)"
                class="nav-item dropdown"
                :class="{ active: navItemActive(item) }"
              >
                <button
                  type="button"
                  class="nav-link dropdown-toggle"
                  :class="{ show: groupOpen(item) }"
                  :aria-expanded="groupOpen(item) ? 'true' : 'false'"
                  :aria-controls="groupId(index)"
                  :disabled="item.disabled === true"
                  @click="toggleGroup(item)"
                >
                  <span v-if="$slots.icon" class="nav-link-icon"><slot name="icon" :item="item" /></span>
                  <span class="nav-link-title">{{ item.label }}</span>
                  <TBadge v-if="item.badge" size="sm" v-bind="navBadgeColor(item)">{{
                    item.badge.label
                  }}</TBadge>
                </button>
                <div :id="groupId(index)" class="dropdown-menu" :class="{ show: groupOpen(item) }">
                  <template v-for="child in item.children" :key="child.key">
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
                  </template>
                </div>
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
    </div>
  </component>
</template>
