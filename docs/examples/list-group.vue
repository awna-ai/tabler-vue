<script setup lang="ts">
import { TListGroup, TListGroupItem } from 'tabler-vue'
</script>

<template>
  <TListGroup flush hoverable>
    <TListGroupItem active>Home</TListGroupItem>
    <TListGroupItem as="a" href="#">Library</TListGroupItem>
    <TListGroupItem as="button" disabled>Data</TListGroupItem>
  </TListGroup>
</template>
