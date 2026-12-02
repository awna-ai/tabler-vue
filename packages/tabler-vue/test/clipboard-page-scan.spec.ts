import { userEvent } from 'vitest/browser'
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TClipboard } from '../src/index'
import { loadClipboard } from '../src/widgets/clipboard'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// The first file to load the clipboard chunk: Tabler's page scan runs on that import and arms any element with its
// toggle attribute, here the component's own button through fall-through attributes.
test("the component's widget replaces an instance Tabler's page scan put on its button", async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
  const events: string[] = []
  const screen = await render({
    render: () =>
      h(TClipboard, {
        text: 'component',
        'data-bs-toggle': 'clipboard',
        'data-bs-text': 'page',
        onCopied: () => events.push('copied'),
      }),
  })
  const control = screen.container.querySelector('button')
  if (!control) throw new Error('Missing button')
  const Clipboard = await loadClipboard()
  await expect
    .poll(() => {
      const instance = Clipboard.getInstance(control)
      return instance !== null && Object.getPrototypeOf(instance) === Clipboard.prototype
    })
    .toBe(true)
  await userEvent.click(control)
  await expect.poll(() => events).toEqual(['copied'])
  expect(write).toHaveBeenCalledExactlyOnceWith('component')
})
