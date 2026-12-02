<script setup lang="ts">
import { TNavbar, TPage, TSidebar, type TNavItem } from 'tabler-vue'

defineOptions({ name: 'SidebarExample' })

const items: TNavItem[] = [
  { key: 'home', label: 'Home', href: '#' },
  { key: 'reports', label: 'Reports', href: '#', badge: { label: 'New', color: 'primary' } },
  {
    key: 'settings',
    label: 'Settings',
    children: [
      { key: 'profile', label: 'Profile', href: '#', active: true },
      { key: 'billing', label: 'Billing', href: '#' },
    ],
  },
]
</script>

<template>
  <TPage>
    <template #sidebar>
      <TSidebar :items="items" dark>
        <template #brand>
          <a href="#">Acme</a>
        </template>
      </TSidebar>
    </template>
    <template #header>
      <TNavbar :items="[{ key: 'help', label: 'Help', href: '#' }]" />
    </template>
    Content
  </TPage>
</template>
