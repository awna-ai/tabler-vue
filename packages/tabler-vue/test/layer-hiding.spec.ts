import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { useOverlayTransition } from '../src/layer/hooks'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})
test.each([true, false])('transition hiding=%s preserves the correct state classes', async (hiding) => {
  let hooks: ReturnType<typeof useOverlayTransition> | undefined
  await render({
    setup() {
      hooks = useOverlayTransition({ hiding })
      return () => h('span')
    },
  })
  const panel = document.createElement('div')
  panel.className = 'offcanvas show'
  panel.style.transition = 'transform 0.3s'
  document.body.append(panel)
  try {
    if (!hooks) throw new Error('Probe not mounted')
    hooks.leave(panel, vi.fn())
    expect(panel.classList.contains('show')).toBe(hiding)
    expect(panel.classList.contains('hiding')).toBe(hiding)
    hooks.enter(panel, vi.fn())
    expect(panel.classList.contains('show')).toBe(true)
    expect(panel.classList.contains('hiding')).toBe(false)
    hooks.cancelled()
  } finally {
    panel.remove()
  }
})
