import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { TConfigProvider, TConfirm, TConfirmHost, useConfirm } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { classContractViolations, expectClassContract } from './support/class-contract'

type Props = InstanceType<typeof TConfirm>['$props']
function element(selector: string): HTMLElement {
  const found = document.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}
const cancelSelector = '[data-confirm-cancel]'
const confirmSelector = '.modal-footer .ms-auto'
async function shown() {
  await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
}
async function gone() {
  await expect.poll(() => document.querySelector('.modal-backdrop')).toBeNull()
  expect(document.querySelector('.modal')).toBeNull()
}
async function openDialog(initial: Partial<Props> = {}, locale?: { cancel: string }) {
  const open = ref(false)
  const props = ref(initial)
  const confirm = vi.fn()
  const cancel = vi.fn()
  const closed = vi.fn()
  const update = vi.fn((value: boolean) => (open.value = value))
  await render({
    setup: () => () =>
      h(TConfigProvider, locale ? { locale } : {}, () => [
        h('button', { id: 'opener', onClick: () => (open.value = true) }, 'Review drafts'),
        h(TConfirm, {
          title: 'Delete 3 drafts?',
          confirmLabel: 'Delete drafts',
          ...props.value,
          open: open.value,
          'onUpdate:open': update,
          onConfirm: confirm,
          onCancel: cancel,
          onClosed: closed,
        }),
      ]),
  })
  await userEvent.click(element('#opener'))
  await shown()
  return { open, props, confirm, cancel, closed, update }
}
async function hostFixture(two = false) {
  const results: boolean[] = []
  const visible = ref(true)
  let confirm!: ReturnType<typeof useConfirm>['confirm']
  const Caller = defineComponent({
    setup() {
      const channel = useConfirm()
      confirm = (options) => channel.confirm(options)
      return () =>
        h(
          'button',
          {
            id: 'caller',
            onClick: () => {
              void confirm({ title: 'Delete 3 drafts?', confirmLabel: 'Delete drafts' }).then((value) =>
                results.push(value),
              )
              if (two)
                void confirm({ title: 'Archive 2 drafts?', confirmLabel: 'Archive drafts' }).then((value) =>
                  results.push(value),
                )
            },
          },
          'Review drafts',
        )
    },
  })
  await render({ setup: () => () => (visible.value ? h(TConfirmHost, null, () => h(Caller)) : null) })
  await userEvent.click(element('#caller'))
  await shown()
  return { results, visible, confirm }
}

describe.each(['light', 'dark'])('%s confirm', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('Cancel takes initial focus', async () => {
    await openDialog()
    await expect.poll(() => document.activeElement).toBe(element(cancelSelector))
  })

  test.each([
    [undefined, undefined, 'Cancel'],
    [{ cancel: 'Abbrechen' }, undefined, 'Abbrechen'],
    [undefined, 'Keep drafts', 'Keep drafts'],
    [{ cancel: 'Abbrechen' }, 'Keep drafts', 'Keep drafts'],
  ] as const)('labels, accessible title and message: %j / %s', async (locale, cancelLabel, expected) => {
    await openDialog({ cancelLabel, message: 'These drafts will be deleted.' }, locale)
    expect(element(cancelSelector).textContent).toBe(expected)
    expect(element(confirmSelector).textContent).toBe('Delete drafts')
    const dialog = element('[role="dialog"]')
    expect(document.getElementById(dialog.getAttribute('aria-labelledby') ?? '')?.textContent).toBe(
      'Delete 3 drafts?',
    )
    expect(element('.modal-body .text-secondary').textContent).toBe('These drafts will be deleted.')
  })

  test('the message is the accessible description', async () => {
    await openDialog({ message: 'These drafts will be deleted.' })
    const dialog = element('[role="dialog"]')
    const descriptionId = dialog.getAttribute('aria-describedby')
    expect(descriptionId).toBeTruthy()
    expect(document.getElementById(descriptionId ?? '')?.textContent).toBe('These drafts will be deleted.')
  })

  test('no message omits the accessible description', async () => {
    await openDialog()
    expect(element('[role="dialog"]').hasAttribute('aria-describedby')).toBe(false)
  })

  test.each([undefined, 'danger'] as const)('tone=%s styles status and Confirm', async (tone) => {
    await openDialog({ tone })
    expect(element(confirmSelector).classList.contains(tone ? 'btn-danger' : 'btn-primary')).toBe(true)
    if (tone) expect(element('.modal-status').classList.contains('bg-danger')).toBe(true)
    else expect(document.querySelector('.modal-status')).toBeNull()
  })

  test('Confirm emits without closing; Cancel emits and closes', async () => {
    const fixture = await openDialog()
    await userEvent.click(element(confirmSelector))
    expect(fixture.confirm).toHaveBeenCalledTimes(1)
    expect(fixture.update).not.toHaveBeenCalled()
    expect(document.querySelector('.modal.show')).not.toBeNull()
    await userEvent.click(element(cancelSelector))
    expect(fixture.cancel).toHaveBeenCalledTimes(1)
    expect(fixture.update).toHaveBeenCalledExactlyOnceWith(false)
    await gone()
    expect(fixture.closed).toHaveBeenCalledTimes(1)
  })

  test('a parent close emits neither confirm nor cancel', async () => {
    const fixture = await openDialog()
    fixture.open.value = false
    await gone()
    expect(fixture.cancel).not.toHaveBeenCalled()
    expect(fixture.confirm).not.toHaveBeenCalled()
  })

  test.each(['Escape', 'outside', 'close'])('%s counts as Cancel', async (action) => {
    const fixture = await openDialog()
    if (action === 'Escape') await userEvent.keyboard('{Escape}')
    else await userEvent.click(element(action === 'outside' ? '.modal' : '.btn-close'))
    expect(fixture.cancel).toHaveBeenCalledTimes(1)
    expect(fixture.update).toHaveBeenCalledExactlyOnceWith(false)
    await gone()
  })

  test('busy holds dismissal and disables both actions', async () => {
    const fixture = await openDialog({ busy: true })
    expect(document.querySelector('.btn-close')).toBeNull()
    expect(element(cancelSelector).hasAttribute('disabled')).toBe(true)
    expect(element(confirmSelector).hasAttribute('disabled')).toBe(true)
    expect(element(confirmSelector).classList.contains('btn-loading')).toBe(true)
    expect(element(confirmSelector).getAttribute('aria-busy')).toBe('true')
    await userEvent.keyboard('{Escape}')
    await userEvent.click(element('.modal'))
    element(cancelSelector).click()
    // Native disabled controls suppress clicks; also exercise the handler's busy guard.
    element(cancelSelector).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(fixture.cancel).not.toHaveBeenCalled()
    expect(fixture.confirm).not.toHaveBeenCalled()
    expect(fixture.update).not.toHaveBeenCalled()
    expect(document.querySelector('.modal.show')).not.toBeNull()
    fixture.props.value = { busy: false }
    await nextTick()
    await userEvent.keyboard('{Escape}')
    expect(fixture.cancel).toHaveBeenCalledTimes(1)
    await gone()
  })

  test('busy focuses the dialog and idle restores Cancel', async () => {
    const fixture = await openDialog()
    element(confirmSelector).focus()
    fixture.props.value = { busy: true }
    await expect.poll(() => document.activeElement).toBe(element('[role="dialog"]'))
    await userEvent.keyboard('{Escape}')
    expect(document.activeElement).toBe(element('[role="dialog"]'))
    expect(fixture.cancel).not.toHaveBeenCalled()
    fixture.props.value = { busy: false }
    await expect.poll(() => document.activeElement).toBe(element(cancelSelector))
  })

  test.each([false, true])('error renders with busy=%s', async (busy) => {
    await openDialog({ busy, error: 'Could not delete.' })
    expect(element('.modal-body [role="alert"].alert.alert-danger').textContent).toBe('Could not delete.')
    if (busy) expect(element(confirmSelector).classList.contains('btn-loading')).toBe(true)
  })

  test.each(['confirm', 'cancel', 'Escape'])(
    'useConfirm resolves on %s and returns focus after removal',
    async (answer) => {
      const fixture = await hostFixture()
      const caller = element('#caller')
      if (answer === 'Escape') await userEvent.keyboard('{Escape}')
      else await userEvent.click(element(answer === 'confirm' ? confirmSelector : cancelSelector))
      await expect.poll(() => fixture.results).toEqual([answer === 'confirm'])
      await gone()
      await expect.poll(() => document.activeElement).toBe(caller)
    },
  )

  test('queues calls until the preceding backdrop has left', async () => {
    const fixture = await hostFixture(true)
    expect(document.querySelectorAll('[role="dialog"]').length).toBe(1)
    expect(element('.modal-title').textContent).toBe('Delete 3 drafts?')
    const backdrop = element('.modal-backdrop')
    await userEvent.click(element(confirmSelector))
    await expect.poll(() => fixture.results).toEqual([true])
    // During the first backdrop fade the second must still be absent.
    expect(backdrop.isConnected).toBe(true)
    expect([...document.querySelectorAll('.modal-title')].map((title) => title.textContent)).not.toContain(
      'Archive 2 drafts?',
    )
    await expect
      .poll(() => document.querySelector('.modal.show .modal-title')?.textContent)
      .toBe('Archive 2 drafts?')
    expect(backdrop.isConnected).toBe(false)
    expect(document.querySelectorAll('[role="dialog"]').length).toBe(1)
    await userEvent.click(element(cancelSelector))
    await expect.poll(() => fixture.results).toEqual([true, false])
    await gone()
    await expect.poll(() => document.activeElement).toBe(element('#caller'))
  })

  test('reduced motion queues answers and returns focus after the last dialog', async () => {
    const session = cdp()
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    try {
      expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true)
      const fixture = await hostFixture(true)
      const caller = element('#caller')
      await userEvent.click(element(confirmSelector))
      await expect
        .poll(() => document.querySelector('.modal.show .modal-title')?.textContent)
        .toBe('Archive 2 drafts?')
      await userEvent.click(element(cancelSelector))
      await expect.poll(() => fixture.results).toEqual([true, false])
      await gone()
      await expect.poll(() => document.activeElement).toBe(caller)
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
    }
  })

  test('unmount during a settled request fade keeps its answer and cancels the queue without errors', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const fixture = await hostFixture(true)
      const backdrop = element('.modal-backdrop')
      await userEvent.click(element(confirmSelector))
      await expect.poll(() => fixture.results).toEqual([true])
      expect(backdrop.isConnected).toBe(true)
      fixture.visible.value = false
      await nextTick()
      await gone()
      await expect.poll(() => fixture.results).toEqual([true, false])
      expect(errors).not.toHaveBeenCalled()
      expect(warnings).not.toHaveBeenCalled()
    } finally {
      errors.mockRestore()
      warnings.mockRestore()
    }
  })

  test('unmount resolves an open request, a queued request and a kept confirm function false', async () => {
    const fixture = await hostFixture(true)
    fixture.visible.value = false
    await nextTick()
    await gone()
    await expect.poll(() => fixture.results).toEqual([false, false])
    await expect(fixture.confirm({ title: 'Delete 3 drafts?', confirmLabel: 'Delete drafts' })).resolves.toBe(
      false,
    )
  })

  test('useConfirm throws immediately without a host or injection context', () => {
    const app = createApp({ render: () => null })
    expect(() => app.runWithContext(() => useConfirm())).toThrow('useConfirm() needs a TConfirmHost ancestor')
    expect(() => useConfirm()).toThrow(/^useConfirm\(\) must be called in setup\(\)$/)
  })

  test.each([false, true])('audits accessibility and classes with busy=%s', async (busy) => {
    expect(
      classContractViolations(['ms-auto', 'text-secondary', 'alert', 'alert-danger', 'mb-0', 'mt-3']),
    ).toEqual([])
    await openDialog({
      tone: 'danger',
      message: 'These drafts will be deleted.',
      error: 'Could not delete.',
      busy,
    })
    expectClassContract(document.body)
    // Contrast comes from Tabler's unchanged palette; the ADR documents this per fixture.
    await expectNoAxeViolations(element('.modal'), { rules: { 'color-contrast': { enabled: false } } })
  })
})
