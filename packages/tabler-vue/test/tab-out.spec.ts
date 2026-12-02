import { afterEach, expect, test, vi } from 'vitest'
import { nextTick } from 'vue'
import { useTabOut } from '../src/layer/tab-out'

const roots: HTMLElement[] = []
afterEach(() => {
  for (const root of roots.splice(0)) root.remove()
})
function fixture(dialog = false, last = false) {
  const root = document.createElement('div')
  // Plain DOM isolates the rule from Reka's dismissal and focus scope.
  root.innerHTML = `<button id="outside">Outside</button><section ${dialog ? 'role="dialog"' : ''}><button id="trigger">Trigger</button>${last ? '' : '<button id="after">After</button>'}<div aria-labelledby="trigger" id="content"><button id="inside">Inside</button></div></section>`
  document.body.append(root)
  roots.push(root)
  const get = (id: string) => {
    const node = root.querySelector<HTMLElement>(`#${id}`)
    if (!node) throw new Error(`Missing element: ${id}`)
    return node
  }
  return { root, get, content: get('content'), trigger: get('trigger') }
}
function tab(options: KeyboardEventInit = {}) {
  return new KeyboardEvent('keydown', { key: 'Tab', cancelable: true, ...options })
}
test.each([false, true])('Tab restores the next candidate; nearest dialog=%s', (dialog) => {
  const { get, content, trigger } = fixture(dialog)
  const rule = useTabOut(() => false)
  const close = vi.fn()
  const event = tab()
  rule.trapTabOut(event, content, trigger, close)
  expect(event.defaultPrevented).toBe(true)
  expect(close).toHaveBeenCalledOnce()
  const restore = new Event('close', { cancelable: true })
  expect(rule.restoreAfterTabOut(restore)).toBe(true)
  expect(restore.defaultPrevented).toBe(true)
  expect(document.activeElement).toBe(get('after'))
  expect(rule.restoreAfterTabOut(new Event('close'))).toBe(false)
})
test('Shift-Tab returns to the trigger', () => {
  const { content, trigger } = fixture()
  const rule = useTabOut(() => false)
  rule.trapTabOut(tab({ shiftKey: true }), content, trigger, vi.fn())
  rule.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(trigger)
})
test('last trigger falls back to itself and excludes content descendants', () => {
  const { content, trigger } = fixture(false, true)
  const rule = useTabOut(() => false)
  rule.trapTabOut(tab(), content, trigger, vi.fn())
  rule.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(trigger)
})
test('does not leave the nearest dialog for a later page candidate', () => {
  const { root, content, trigger } = fixture(true, true)
  root.append(document.createElement('button'))
  const rule = useTabOut(() => false)
  rule.trapTabOut(tab(), content, trigger, vi.fn())
  rule.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(trigger)
})
test.each([{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { key: 'Enter' }])(
  'ignores modifiers and other keys: %j',
  (options) => {
    const { content, trigger } = fixture()
    const event = tab(options)
    const close = vi.fn()
    useTabOut(() => false).trapTabOut(event, content, trigger, close)
    expect(event.defaultPrevented).toBe(false)
    expect(close).not.toHaveBeenCalled()
  },
)
test('leaves the browser alone without a trigger ref', () => {
  const { content } = fixture()
  content.removeAttribute('aria-labelledby')
  const event = tab()
  const close = vi.fn()
  useTabOut(() => false).trapTabOut(event, content, null, close)
  expect(event.defaultPrevented).toBe(false)
  expect(close).not.toHaveBeenCalled()
})
test('keeps remembered targets separate per instance', () => {
  const { content, trigger, get } = fixture()
  const first = useTabOut(() => false)
  const second = useTabOut(() => false)
  first.trapTabOut(tab(), content, trigger, vi.fn())
  second.trapTabOut(tab({ shiftKey: true }), content, trigger, vi.fn())
  second.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(trigger)
  first.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(get('after'))
})

test('ignores Reka body-edge sentinels when the trigger is last', () => {
  const { root, content, trigger } = fixture(false, true)
  const guard = document.createElement('span')
  guard.tabIndex = 0
  guard.setAttribute('data-reka-focus-guard', '')
  root.append(guard)
  const rule = useTabOut(() => false)
  rule.trapTabOut(tab(), content, trigger, vi.fn())
  rule.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(trigger)
})

// These regressions use the element reference even when no id links the content to it.
test('uses the trigger ref without aria-labelledby', () => {
  const { content, trigger, get } = fixture()
  content.removeAttribute('aria-labelledby')
  const rule = useTabOut(() => false)
  rule.trapTabOut(tab(), content, trigger, vi.fn())
  rule.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(get('after'))
})

test.each([false, true])('non-tab-stop trigger follows document order; last=%s', (last) => {
  const { content, trigger, get } = fixture(false, last)
  trigger.tabIndex = -1
  const child = document.createElement('span')
  child.tabIndex = 0
  trigger.append(child)
  const rule = useTabOut(() => false)
  rule.trapTabOut(tab(), content, trigger, vi.fn())
  rule.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(last ? trigger : get('after'))
  rule.trapTabOut(tab({ shiftKey: true }), content, trigger, vi.fn())
  rule.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(trigger)
})

test('forgets a Tab destination when the parent vetoes closing', async () => {
  const { content, trigger } = fixture()
  const rule = useTabOut(() => true)
  const event = tab()
  rule.trapTabOut(event, content, trigger, vi.fn())
  expect(event.defaultPrevented).toBe(true)
  await nextTick()
  expect(rule.restoreAfterTabOut(new Event('close', { cancelable: true }))).toBe(false)
})

test('a new Tab attempt clears the old destination even without a trigger', () => {
  const { content, trigger } = fixture()
  const rule = useTabOut(() => false)
  rule.trapTabOut(tab(), content, trigger, vi.fn())
  rule.trapTabOut(tab(), content, null, vi.fn())
  expect(rule.restoreAfterTabOut(new Event('close', { cancelable: true }))).toBe(false)
})

test('the next page candidate can be an implicit editable host', () => {
  const { content, trigger, get } = fixture()
  const editable = document.createElement('div')
  editable.contentEditable = 'true'
  get('after').replaceWith(editable)
  const rule = useTabOut(() => false)
  rule.trapTabOut(tab(), content, trigger, vi.fn())
  rule.restoreAfterTabOut(new Event('close', { cancelable: true }))
  expect(document.activeElement).toBe(editable)
})
