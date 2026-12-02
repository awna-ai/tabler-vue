import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref, shallowRef, withDirectives } from 'vue'
import { TFormField, TTextarea, vAutosize } from '../src/index'
import { loadAutosize } from '../src/widgets/autosize'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

function textarea(root: ParentNode): HTMLTextAreaElement {
  const found = root.querySelector('textarea')
  if (!found) throw new Error('Missing textarea')
  return found
}

const lines = (count: number) =>
  Array.from({ length: count }, (_, index) => `line ${String(index + 1)}`).join('\n')

async function renderAutosize({
  initial = '',
  on = true,
  style,
}: { initial?: string; on?: boolean | undefined; style?: string } = {}) {
  const text = ref(initial)
  const enabled = shallowRef<boolean | undefined>(on)
  const errors: unknown[] = []
  const screen = await render({
    render: () =>
      withDirectives(
        h('textarea', {
          class: 'form-control',
          rows: 2,
          'aria-label': 'Notes',
          value: text.value,
          style,
          onInput: (event: Event) => {
            text.value = (event.target as HTMLTextAreaElement).value
          },
          onLoadError: (event: CustomEvent) => errors.push(event.detail),
        }),
        [[vAutosize, enabled.value]],
      ),
  })
  return { screen, text, enabled, errors, root: screen.container }
}

async function started(root: ParentNode) {
  const Autosize = await loadAutosize()
  await expect.poll(() => Autosize.getInstance(textarea(root))).not.toBeNull()
  return Autosize
}

const height = (root: ParentNode) => textarea(root).getBoundingClientRect().height

function themed(name: string, body: () => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(() => {
      cleanup()
      vi.restoreAllMocks()
      document.documentElement.removeAttribute('data-bs-theme')
    })
    body()
  })
}

themed('autosize', () => {
  test('a textarea grows as text is typed and shrinks back when it is removed', async () => {
    const { root } = await renderAutosize()
    await started(root)
    const field = textarea(root)
    expect(field.style.overflowY).toBe('hidden')
    expect(field.style.resize).toBe('none')
    const empty = height(root)
    field.focus()
    await userEvent.keyboard('one{Enter}two{Enter}three{Enter}four{Enter}five{Enter}six')
    await expect.poll(() => height(root)).toBeGreaterThan(empty * 2)
    expect(field.scrollHeight).toBeLessThanOrEqual(field.clientHeight)
    expectClassContract(root)
    await expectNoAxeViolations(root)
    await userEvent.clear(field)
    await expect.poll(() => height(root)).toBe(empty)
  })

  test('a value set by the app, not typed, resizes the textarea on the next render', async () => {
    const { root, text } = await renderAutosize()
    await started(root)
    const empty = height(root)
    text.value = lines(8)
    await nextTick()
    expect(height(root)).toBeGreaterThan(empty * 2)
    text.value = ''
    await nextTick()
    expect(height(root)).toBe(empty)
  })

  test('starts at the height of the text it mounts with', async () => {
    const { root } = await renderAutosize({ initial: lines(8) })
    await started(root)
    expect(textarea(root).style.height).not.toBe('')
    expect(textarea(root).scrollHeight).toBeLessThanOrEqual(textarea(root).clientHeight)
  })

  test('a textarea hidden when it starts takes its height once it is shown, with no render', async () => {
    const screen = await render({
      render: () =>
        h('div', { style: 'display: none' }, [
          withDirectives(
            h('textarea', { class: 'form-control', rows: 2, 'aria-label': 'Notes', value: lines(8) }),
            [[vAutosize]],
          ),
        ]),
    })
    const root = screen.container
    await started(root)
    expect(textarea(root).style.height).toBe('')
    // Shown by something outside this component (a tab, a dialog): only Tabler's resize observer sees it.
    const wrapper = textarea(root).parentElement
    if (!wrapper) throw new Error('Missing wrapper')
    wrapper.style.display = ''
    await expect.poll(() => textarea(root).style.height).not.toBe('')
    expect(textarea(root).scrollHeight).toBeLessThanOrEqual(textarea(root).clientHeight)
  })

  test('false leaves the textarea alone; true starts it; false again puts its own style back', async () => {
    const { root, enabled, text } = await renderAutosize({ on: false, style: 'color: red;' })
    const Autosize = await loadAutosize()
    const field = textarea(root)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(Autosize.getInstance(field)).toBeNull()
    text.value = lines(8)
    await nextTick()
    const plain = height(root)
    enabled.value = true
    await nextTick()
    expect(Autosize.getInstance(field)).not.toBeNull()
    expect(height(root)).toBeGreaterThan(plain)
    enabled.value = false
    await nextTick()
    expect(Autosize.getInstance(field)).toBeNull()
    expect(field.getAttribute('style')).toBe('color: red;')
    expect(height(root)).toBe(plain)
  })

  test('works on TTextarea inside a form field, through its v-model', async () => {
    const model = ref('')
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Notes' }, () =>
          withDirectives(
            h(TTextarea, {
              rows: 2,
              modelValue: model.value,
              'onUpdate:modelValue': (next: string | undefined) => {
                model.value = next ?? ''
              },
            }),
            [[vAutosize]],
          ),
        ),
    })
    const root = screen.container
    await started(root)
    const empty = height(root)
    textarea(root).focus()
    await userEvent.keyboard('a{Enter}b{Enter}c{Enter}d{Enter}e{Enter}f{Enter}g{Enter}h')
    await expect.poll(() => height(root)).toBeGreaterThan(empty * 2)
    expect(model.value).toBe('a\nb\nc\nd\ne\nf\ng\nh')
    model.value = ''
    await nextTick()
    expect(height(root)).toBe(empty)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('unmount leaves no instance, no stray element, and the textarea its own style', async () => {
    const before = bodyChildren()
    const { screen, root } = await renderAutosize({ style: 'color: red;' })
    const Autosize = await started(root)
    const field = textarea(root)
    expect(field.getAttribute('style')).not.toBe('color: red;')
    await screen.unmount()
    expect(field.getAttribute('style')).toBe('color: red;')
    expectWidgetReleased(Autosize, field, before, screen.container)
  })

  test('a widget that fails to start dispatches load-error and leaves a plain textarea', async () => {
    const Autosize = await loadAutosize()
    const reason = new Error('create failed')
    vi.spyOn(Autosize, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const { root, errors } = await renderAutosize()
    await expect.poll(() => errors).toEqual([reason])
    expect(Autosize.getInstance(textarea(root))).toBeNull()
    expect(textarea(root).getAttribute('style')).toBeNull()
  })
})
