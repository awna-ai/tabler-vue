<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'

defineOptions({ name: 'DocsDemo' })

const props = defineProps({
  name: { type: String, required: true },
  wide: Boolean,
  phone: Boolean,
  height: { type: Number, default: 160 },
})
const { isDark } = useData()
const theme = ref('light')
const ready = ref(false)
const wrapper = ref<HTMLElement | null>(null)
const desktop = ref<HTMLIFrameElement | null>(null)
const mobile = ref<HTMLIFrameElement | null>(null)
const columnWidth = ref(1200)
const desktopMinimum = computed(() => Math.max(props.height, props.wide ? 560 : 0))
const phoneMinimum = computed(() => Math.max(props.height, 480))
const desktopHeight = ref(desktopMinimum.value)
const phoneHeight = ref(phoneMinimum.value)
const scale = computed(() => (props.wide ? Math.min(1, columnWidth.value / 1200) : 1))
const url = computed(() => {
  if (!ready.value) return undefined
  const query = new URLSearchParams({ example: props.name, theme: theme.value })
  if (props.wide) query.set('layout', 'page')
  return `${withBase('/demo/index.html')}?${query}`
})
const desktopStyle = computed(() => ({
  width: props.wide ? '1200px' : '100%',
  height: `${String(Math.max(desktopMinimum.value, desktopHeight.value))}px`,
  transform: `scale(${String(scale.value)})`,
  transformOrigin: 'top left',
}))

function receiveHeight(event: MessageEvent<unknown>) {
  const data = event.data
  if (
    event.origin !== location.origin ||
    typeof data !== 'object' ||
    data === null ||
    !('type' in data) ||
    data.type !== 'tabler-vue-demo:height' ||
    !('height' in data) ||
    typeof data.height !== 'number' ||
    !Number.isFinite(data.height)
  )
    return
  if (event.source === desktop.value?.contentWindow) {
    desktopHeight.value = Math.min(4000, Math.max(desktopMinimum.value, data.height))
  } else if (event.source === mobile.value?.contentWindow) {
    phoneHeight.value = Math.min(4000, Math.max(phoneMinimum.value, data.height))
  }
}

let observer: ResizeObserver | undefined
onMounted(() => {
  theme.value = isDark.value ? 'dark' : 'light'
  window.addEventListener('message', receiveHeight)
  observer = new ResizeObserver(([entry]) => {
    if (entry) columnWidth.value = entry.contentRect.width
  })
  if (wrapper.value) observer.observe(wrapper.value)
  ready.value = true
})
onUnmounted(() => {
  window.removeEventListener('message', receiveHeight)
  observer?.disconnect()
})
</script>

<template>
  <div class="demo">
    <div class="toolbar" role="group" aria-label="Example theme">
      <button type="button" :aria-pressed="theme === 'light'" @click="theme = 'light'">Light</button>
      <button type="button" :aria-pressed="theme === 'dark'" @click="theme = 'dark'">Dark</button>
      <a v-if="url" :href="url" target="_blank" rel="noopener">Open the full page</a>
    </div>
    <div
      ref="wrapper"
      class="viewport"
      :style="{ height: `${Math.max(desktopMinimum, desktopHeight) * scale}px` }"
    >
      <iframe
        v-if="url"
        ref="desktop"
        :src="url"
        :title="`${name} example, ${theme} theme`"
        loading="lazy"
        :style="desktopStyle"
      />
    </div>
    <p v-if="wide" class="caption">
      Shown at a desktop width of 1200 px, scaled to fit. Open the full page to see it at your window's width.
    </p>
    <template v-if="phone">
      <p class="caption">Phone width (375 px)</p>
      <div class="phone-viewport">
        <iframe
          v-if="url"
          ref="mobile"
          :src="url"
          :title="`${name} example, ${theme} theme, phone width`"
          loading="lazy"
          :style="{ width: '375px', height: `${Math.max(phoneMinimum, phoneHeight)}px` }"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.demo {
  margin: 1rem 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
  color: var(--vp-c-text-1);
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem;
  background: var(--vp-c-bg-soft);
  border-bottom: 1px solid var(--vp-c-divider);
}
.toolbar button {
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  color: var(--vp-c-text-1);
  cursor: pointer;
}
.toolbar button[aria-pressed='true'] {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
.toolbar a {
  margin-left: auto;
  color: var(--vp-c-brand-1);
}
.viewport {
  width: 100%;
  overflow: hidden;
}
iframe {
  display: block;
  width: 100%;
  border: 0;
}
.caption {
  margin: 0;
  padding: 0.75rem;
  font-size: 0.875rem;
  background: var(--vp-c-bg-soft);
}
.phone-viewport {
  overflow-x: auto;
}
</style>
