<script setup lang="ts">
import { DropdownMenuItem } from 'reka-ui'
import TBadge from './TBadge.vue'
import TDropdown from './TDropdown.vue'
import {
  navBadgeColor,
  navItemActive,
  navItemHasChildren,
  navLinkAttrs,
  navLinkClass,
  type NavLinkAttrs,
  type TNavItem,
} from './navbar.js'

withDefaults(defineProps<{ items?: readonly TNavItem[]; label: string }>(), { items: () => [] })
defineSlots<{
  icon?: (props: { item: TNavItem }) => unknown
  item?: (props: {
    item: TNavItem
    active: boolean
    menu: boolean
    linkClass: string
    attrs: NavLinkAttrs
  }) => unknown
}>()
</script>

<template>
  <nav :aria-label="label">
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
                  >{{ child.label
                  }}<TBadge v-if="child.badge" size="sm" class="ms-auto" v-bind="navBadgeColor(child)">{{
                    child.badge.label
                  }}</TBadge></a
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
              <TBadge v-if="item.badge" size="sm" v-bind="navBadgeColor(item)">{{ item.badge.label }}</TBadge>
            </component>
          </slot>
        </li>
      </template>
    </ul>
  </nav>
</template>
