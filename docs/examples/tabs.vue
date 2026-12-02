<script setup lang="ts">
import { ref, type FunctionalComponent } from 'vue'
import { TTabs, type TTabsItem } from 'tabler-vue'

const HomePanel: FunctionalComponent = () => 'Home content.'
const ProfilePanel: FunctionalComponent = () => 'Profile content.'

const tab = ref('home')
const tabs: TTabsItem[] = [
  { value: 'home', label: 'Home' },
  { value: 'profile', label: 'Profile' },
  { value: 'billing', label: 'Billing', disabled: true },
]
</script>

<template>
  <TTabs v-model="tab" :items="tabs" card>
    <template #panel="{ item }">
      <HomePanel v-if="item.value === 'home'" />
      <ProfilePanel v-else-if="item.value === 'profile'" />
    </template>
  </TTabs>
</template>
