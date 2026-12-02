import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TClipboard, TOtpInput, TPasswordStrength, TSwitchIcon } from '../src/index'

// Every widget chunk fails to load here, as a network error or a blocked chunk would.
const chunkError = new Error('chunk failed to load')
vi.mock('../src/widgets/switch-icon', () => ({ loadSwitchIcon: () => Promise.reject(chunkError) }))
vi.mock('../src/widgets/clipboard', () => ({ loadClipboard: () => Promise.reject(chunkError) }))
vi.mock('../src/widgets/otp-input', () => ({ loadOtpInput: () => Promise.reject(chunkError) }))
vi.mock('../src/widgets/strength', async (actual) => ({
  ...(await actual<typeof import('../src/widgets/strength')>()),
  loadStrength: () => Promise.reject(chunkError),
}))

const errors: unknown[] = []

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test.each([
  ['TSwitchIcon', () => h(TSwitchIcon, { label: 'Like', 'onLoad-error': (e: unknown) => errors.push(e) })],
  ['TClipboard', () => h(TClipboard, { text: 'x', 'onLoad-error': (e: unknown) => errors.push(e) })],
  ['TOtpInput', () => h(TOtpInput, { 'aria-label': 'Code', 'onLoad-error': (e: unknown) => errors.push(e) })],
  [
    'TPasswordStrength',
    () => h(TPasswordStrength, { 'aria-label': 'Password', 'onLoad-error': (e: unknown) => errors.push(e) }),
  ],
])(
  '%s emits load-error when its chunk fails to load, writes nothing to the console and keeps its markup',
  async (_, view) => {
    errors.length = 0
    const logged = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'log')]
    const screen = await render({ render: view })
    await expect.poll(() => errors).toEqual([chunkError])
    expect(screen.container.querySelector('button, input')).not.toBeNull()
    for (const spy of logged) expect(spy).not.toHaveBeenCalled()
  },
)
