import { renderToString } from '@vue/server-renderer'
import { expect, test, vi } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { useOverlayLayer } from '../src/layer/layer'
import { TModal } from '../src/index'
import SpikeDropdown from './fixtures/SpikeDropdown.vue'
import SpikeTooltip from './fixtures/SpikeTooltip.vue'

test.each([false, true])('renders a dialog open=%s without warnings or browser globals', async (open) => {
  const warn = vi.spyOn(console, 'warn')
  try {
    const html = await renderToString(createSSRApp({ render: () => h(TModal, { open, title: 'Settings' }) }))
    // Reka's Teleport mounts only on the client, including for an initially open dialog.
    expect(html).not.toMatch(/class=["'][^"']*\bmodal\b/)
    expect(warn).not.toHaveBeenCalled()
  } finally {
    warn.mockRestore()
  }
})

test('renders a dropdown without warnings or browser globals', async () => {
  const warn = vi.spyOn(console, 'warn')
  try {
    await renderToString(createSSRApp({ render: () => h(SpikeDropdown, { items: ['Edit'] }) }))
    expect(warn).not.toHaveBeenCalled()
  } finally {
    warn.mockRestore()
  }
})

test('uses body as the overlay layer on the server', async () => {
  const probe = defineComponent({
    setup() {
      const layer = useOverlayLayer()
      expect(layer.value).toBe('body')
      return () => h('span', layer.value === 'body' ? layer.value : 'element')
    },
  })
  expect(await renderToString(createSSRApp(probe))).toBe('<span>body</span>')
})

test.each([true, undefined])('renders a tooltip open=%s without markup or warnings', async (open) => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => h(SpikeTooltip, { text: 'Helpful information', ...(open === undefined ? {} : { open }) }),
  })
  app.config.warnHandler = warn
  const context: { teleports?: Record<string, string> } = {}
  const html = await renderToString(app, context)
  expect(html).toContain('<button')
  expect(html).toContain('Help</button>')
  expect(html).not.toContain('aria-describedby')
  expect(html).not.toMatch(/class=["'][^"']*\btooltip\b/)
  expect(Object.values(context.teleports ?? {}).join('')).not.toMatch(/class=["'][^"']*\btooltip\b/)
  expect(warn).not.toHaveBeenCalled()
})
