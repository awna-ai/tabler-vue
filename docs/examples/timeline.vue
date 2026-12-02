<script setup lang="ts">
import { TTimeline, TTimelineItem } from 'tabler-vue'
</script>

<template>
  <TTimeline label="Activity">
    <TTimelineItem
      title="Deploy started"
      time="2 hrs ago"
      datetime="2026-01-01T10:00"
      description="Preparing files."
      color="blue"
    >
      <template #icon>+</template>
    </TTimelineItem>
    <TTimelineItem title="Deploy finished" />
  </TTimeline>
</template>
