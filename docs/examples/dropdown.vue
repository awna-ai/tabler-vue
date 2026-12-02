<script setup lang="ts">
import { TDropdown, TDropdownItem, TDropdownHeader, TDropdownDivider } from 'tabler-vue'
</script>

<template>
  <TDropdown label="Actions" align="end">
    <TDropdownHeader>Document</TDropdownHeader>
    <TDropdownItem @select="($event) => console.log($event)">Duplicate</TDropdownItem>
    <TDropdownItem disabled hint="Requires access">Publish</TDropdownItem>
    <TDropdownDivider />
    <TDropdownItem tone="danger">Archive</TDropdownItem>
  </TDropdown>
</template>
