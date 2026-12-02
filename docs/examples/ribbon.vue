<script setup lang="ts">
import { TCard, TRibbon, TCardBody } from 'tabler-vue'
</script>

<template>
  <TCard>
    <TRibbon>New</TRibbon>
    <TCardBody>Monthly report</TCardBody>
  </TCard>

  <TCard>
    <TRibbon color="green" position="top-start" bookmark label="Featured">
      <svg
        class="icon"
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <path d="M4 4h16v16H4z" />
      </svg>
    </TRibbon>
    <TCardBody>Storage</TCardBody>
  </TCard>
</template>
