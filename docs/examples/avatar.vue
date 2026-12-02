<script setup lang="ts">
import { TAvatar, TAvatarList } from 'tabler-vue'

const image =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1" height="1"%3E%3Cpath fill="navy" d="M0 0h1v1H0z"/%3E%3C/svg%3E'
</script>

<template>
  <TAvatar :src="image" label="Ana Lopez, online" status="success" />
  <TAvatar as="a" href="#" initials="AL" label="Ana Lopez" />
  <TAvatarList stacked size="sm" :overflow="8">
    <TAvatar initials="AL" size="sm" />
    <TAvatar initials="BM" size="sm" shape="square" />
  </TAvatarList>
</template>
