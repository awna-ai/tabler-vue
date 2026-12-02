<script setup lang="ts">
import { TNavbar, TPage, type TNavItem } from 'tabler-vue'

const items: TNavItem[] = [
  { key: 'home', label: 'Home', href: '#', active: true },
  { key: 'reports', label: 'Reports', href: '#', badge: { label: 'New', color: 'primary' } },
  {
    key: 'settings',
    label: 'Settings',
    children: [
      { key: 'profile', label: 'Profile', href: '#', badge: { label: 'New', color: 'green' } },
      { key: 'billing', label: 'Billing', href: '#' },
    ],
  },
]
</script>

<template>
  <TPage>
    <template #navbar>
      <TNavbar :items="items" stacked>
        <template #brand>
          <a href="#">Acme</a>
        </template>
        <template #end>
          <div class="nav-item"><a class="nav-link" href="#">Account</a></div>
        </template>
      </TNavbar>
    </template>
    Content
  </TPage>
</template>
