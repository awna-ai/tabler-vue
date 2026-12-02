import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, shallowRef, type Component } from 'vue'
import SortableJS from 'sortablejs'
import { TSortable } from '../src/index'
import { loadSortable } from '../src/widgets/sortable'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

interface Task {
  id: number
  name: string
}

interface LiveSortable {
  option(name: string): unknown
}

const tasks: Task[] = [
  { id: 1, name: 'Write' },
  { id: 2, name: 'Review' },
  { id: 3, name: 'Ship' },
]

function list(root: ParentNode): HTMLElement {
  const found = root.querySelector<HTMLElement>('[aria-label="Tasks"]')
  if (!found) throw new Error('Missing list')
  return found
}
function items(root: ParentNode): HTMLElement[] {
  return [...list(root).children] as HTMLElement[]
}
function names(root: ParentNode): string[] {
  return items(root).map((item) => item.textContent)
}
function status(root: ParentNode): HTMLElement {
  const found = root.querySelector<HTMLElement>('[role="status"]')
  if (!found) throw new Error('Missing status')
  return found
}

async function loaded(root: ParentNode) {
  const Sortable = await loadSortable()
  await expect.poll(() => Sortable.getInstance(list(root))).not.toBeNull()
  return Sortable
}
async function live(root: ParentNode): Promise<LiveSortable> {
  const Sortable = await loaded(root)
  const instance = Sortable.getInstance(list(root)) as unknown as { sortable: LiveSortable | null }
  if (!instance.sortable) throw new Error('SortableJS did not start')
  return instance.sortable
}

// A generic component's own type asks for its typed slots, which `h` cannot check against an item type it infers.
const SortableList = TSortable as unknown as Component

async function renderSortable(props: Record<string, unknown> = {}) {
  const model = shallowRef<Task[]>([...tasks])
  const sorts: { from: number; to: number }[] = []
  const screen = await render({
    render: () =>
      h(
        SortableList,
        {
          modelValue: model.value,
          'onUpdate:modelValue': (value: Task[]) => {
            model.value = value
          },
          onSort: (move: { from: number; to: number }) => sorts.push(move),
          label: 'Tasks',
          ...props,
        },
        { item: ({ item }: { item: Task }) => item.name },
      ),
  })
  return { screen, model, sorts, root: screen.container }
}

// What SortableJS does on a drop within one list: it has already moved the node (next to its target element, so inside
// Vue's anchors), then calls `onUpdate`. Returns the order the DOM shows once `onUpdate` returns, before Vue renders.
// With `started` false, `onStart` is not called, so the component has no sibling to put the node back before.
async function drop(
  root: ParentNode,
  sortable: LiveSortable,
  from: number,
  to: number,
  started = true,
): Promise<string[]> {
  const element = list(root)
  const item = items(root)[from] as HTMLElement
  if (started) (sortable.option('onStart') as (event: object) => void)({ item })
  item.remove()
  const target = element.children[to]
  const last = element.lastElementChild as HTMLElement
  element.insertBefore(item, target ?? last.nextSibling)
  ;(sortable.option('onUpdate') as (event: object) => void)({
    item,
    from: element,
    oldIndex: from,
    newIndex: to,
  })
  const beforeRender = names(root)
  await nextTick()
  return beforeRender
}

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

themed('sortable', () => {
  test('renders a named list with a focusable item for each entry and an empty status', async () => {
    const { root } = await renderSortable()
    await loaded(root)
    const element = list(root)
    expect(element.tagName).toBe('DIV')
    expect(element.getAttribute('role')).toBe('list')
    expect(names(root)).toEqual(['Write', 'Review', 'Ship'])
    for (const item of items(root)) {
      expect(item.getAttribute('role')).toBe('listitem')
      expect(item.tabIndex).toBe(0)
    }
    expect(status(root).textContent).toBe('')
    expect(status(root).className).toBe('visually-hidden')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a list group in a list element renders Tabler classes on the list and its items', async () => {
    const { root } = await renderSortable({ tag: 'ul', variant: 'list-group' })
    await loaded(root)
    const element = list(root)
    expect(element.tagName).toBe('UL')
    expect(element.className).toBe('list-group')
    expect(element.hasAttribute('role')).toBe(false)
    for (const item of items(root)) {
      expect(item.tagName).toBe('LI')
      expect(item.className).toBe('list-group-item')
      expect(item.hasAttribute('role')).toBe(false)
    }
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('starts SortableJS through Tabler on the list, with every option the component relies on', async () => {
    const { root } = await renderSortable({ animation: 200 })
    const sortable = await live(root)
    expect((window as Window & { Sortable?: unknown }).Sortable).toBe(SortableJS)
    expect(sortable.option('draggable')).toBe('>*')
    expect(sortable.option('animation')).toBe(200)
    expect(sortable.option('disabled')).toBe(false)
    expect(sortable.option('handle')).toBeNull()
    expect(sortable.option('sort')).toBe(true)
    // A group of its own that neither gives nor takes.
    type Check = (to: object, from: object) => unknown
    const group = sortable.option('group') as { name: unknown; checkPull: Check; checkPut: Check }
    // SortableJS asks these with the two lists: this one, and another that takes and gives drops.
    const own = { options: { group } }
    const other = { options: { group: { name: 'shared' } } }
    expect(group.checkPull(other, own)).toBe(false)
    expect(group.checkPut(own, other)).toBe(false)
    expect(group.name).toMatch(/^tabler-vue-sortable-/)
  })

  test('another SortableJS list that takes drops cannot take an item out of this one', async () => {
    const { root, model, sorts } = await renderSortable({ animation: 0 })
    await loaded(root)
    const foreign = document.createElement('div')
    const target = document.createElement('div')
    target.textContent = 'Theirs'
    foreign.append(target)
    document.body.append(foreign)
    const theirs = new SortableJS(foreign, { group: { name: 'shared', put: true }, animation: 0 })
    try {
      await userEvent.dragAndDrop(items(root)[0] as HTMLElement, target)
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(foreign.children).toHaveLength(1)
      expect(names(root)).toEqual(['Write', 'Review', 'Ship'])
      expect(model.value.map((task) => task.name)).toEqual(['Write', 'Review', 'Ship'])
      expect(sorts).toEqual([])
    } finally {
      theirs.destroy()
      foreign.remove()
    }
  })

  test('slides nothing when the user prefers reduced motion', async () => {
    const matchMedia = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query === '(prefers-reduced-motion: reduce)'
        ? ({ matches: true } as MediaQueryList)
        : matchMedia(query),
    )
    const { root } = await renderSortable({ animation: 200 })
    const sortable = await live(root)
    await expect.poll(() => sortable.option('animation')).toBe(0)
  })

  test('an empty handle counts as none: the whole item drags and takes the focus', async () => {
    const { root } = await renderSortable({ handle: '' })
    const sortable = await live(root)
    expect(sortable.option('handle')).toBeNull()
    for (const item of items(root)) expect(item.tabIndex).toBe(0)
  })

  test('a handle starts drags and leaves the items out of the tab order; disabled reaches SortableJS', async () => {
    const { root } = await renderSortable({ handle: '.drag', disabled: true })
    const sortable = await live(root)
    expect(sortable.option('handle')).toBe('.drag')
    expect(sortable.option('disabled')).toBe(true)
    for (const item of items(root)) expect(item.hasAttribute('tabindex')).toBe(false)
  })

  test('a drop puts the dragged node back and emits the new order, which Vue then renders', async () => {
    const { root, model, sorts } = await renderSortable()
    const sortable = await live(root)
    const nodes = items(root)
    // The node is back in its place before Vue renders the emitted order.
    expect(await drop(root, sortable, 0, 2)).toEqual(['Write', 'Review', 'Ship'])
    expect(model.value.map((task) => task.name)).toEqual(['Review', 'Ship', 'Write'])
    expect(sorts).toEqual([{ from: 0, to: 2 }])
    expect(names(root)).toEqual(['Review', 'Ship', 'Write'])
    // Vue moved its own nodes: the same three, no copy left behind.
    expect(items(root)).toEqual([nodes[1], nodes[2], nodes[0]])
    await drop(root, sortable, 2, 0)
    expect(names(root)).toEqual(['Write', 'Review', 'Ship'])
    expect(sorts).toEqual([
      { from: 0, to: 2 },
      { from: 2, to: 0 },
    ])
  })

  test('a real drag of the first item onto the last reorders the list', async () => {
    const { root, model } = await renderSortable({ animation: 0 })
    await loaded(root)
    const [first, , last] = items(root) as [HTMLElement, HTMLElement, HTMLElement]
    await userEvent.dragAndDrop(first, last)
    await expect.poll(() => model.value.map((task) => task.name)).toEqual(['Review', 'Ship', 'Write'])
    expect(names(root)).toEqual(['Review', 'Ship', 'Write'])
    expect(items(root)).toHaveLength(3)
  })

  test("Tabler's CSS styles the class SortableJS sets on the item a drag leaves behind", async () => {
    const { root } = await renderSortable({ variant: 'list-group' })
    await loaded(root)
    const item = items(root)[0] as HTMLElement
    item.classList.add('sortable-ghost')
    expect(getComputedStyle(item).getPropertyValue('--tblr-sortable-ghost-opacity').trim()).toBe('0.6')
  })

  test('a drop with no recorded sibling puts the node back by its old index', async () => {
    const { root, model } = await renderSortable()
    const sortable = await live(root)
    expect(await drop(root, sortable, 0, 2, false)).toEqual(['Write', 'Review', 'Ship'])
    // The last item's old index is past the other nodes: it goes back after them.
    expect(await drop(root, sortable, 2, 0, false)).toEqual(['Review', 'Ship', 'Write'])
    expect(model.value.map((task) => task.name)).toEqual(['Write', 'Review', 'Ship'])
  })

  test('a drop whose recorded sibling has gone puts the node back by its old index', async () => {
    const { root, model } = await renderSortable()
    const sortable = await live(root)
    const element = list(root)
    const item = items(root)[0] as HTMLElement
    ;(sortable.option('onStart') as (event: object) => void)({ item })
    // The sibling recorded at the start, Review, leaves the list during the drag.
    model.value = model.value.filter((task) => task.name !== 'Review')
    await nextTick()
    element.insertBefore(item, (element.lastElementChild as HTMLElement).nextSibling)
    const update = { item, from: element, oldIndex: 0, newIndex: 1 }
    ;(sortable.option('onUpdate') as (event: object) => void)(update)
    expect(names(root)).toEqual(['Write', 'Ship'])
    await nextTick()
    expect(model.value.map((task) => task.name)).toEqual(['Ship', 'Write'])
    expect(names(root)).toEqual(['Ship', 'Write'])
  })

  test('a drop that keeps its place emits nothing', async () => {
    const { root, sorts } = await renderSortable()
    const sortable = await live(root)
    await drop(root, sortable, 1, 1)
    expect(sorts).toEqual([])
    expect(names(root)).toEqual(['Write', 'Review', 'Ship'])
  })

  test('Alt with an arrow moves the focused item, keeps the focus on it and announces its place', async () => {
    const { root, model, sorts } = await renderSortable()
    await loaded(root)
    const first = items(root)[0] as HTMLElement
    first.focus()
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(model.value.map((task) => task.name)).toEqual(['Review', 'Write', 'Ship'])
    expect(names(root)).toEqual(['Review', 'Write', 'Ship'])
    await expect.poll(() => document.activeElement).toBe(first)
    await expect.poll(() => status(root).textContent).toBe('Moved to position 2 of 3')
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}')
    expect(names(root)).toEqual(['Write', 'Review', 'Ship'])
    await expect.poll(() => status(root).textContent).toBe('Moved to position 1 of 3')
    // Already first: nothing moves.
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}')
    // The last item moving up is the node Vue itself moves, which takes the focus from it.
    const last = items(root)[2] as HTMLElement
    last.focus()
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}')
    expect(names(root)).toEqual(['Write', 'Ship', 'Review'])
    await expect.poll(() => document.activeElement).toBe(last)
    expect(sorts).toEqual([
      { from: 0, to: 1 },
      { from: 1, to: 0 },
      { from: 2, to: 1 },
    ])
  })

  test('an arrow without Alt or with another modifier, the last item down, and a disabled list move nothing', async () => {
    const { root, sorts } = await renderSortable()
    await loaded(root)
    const last = items(root)[2] as HTMLElement
    last.focus()
    await userEvent.keyboard('{ArrowUp}')
    await userEvent.keyboard('{Alt>}{Shift>}{ArrowUp}{/Shift}{/Alt}')
    await userEvent.keyboard('{Alt>}{Control>}{ArrowUp}{/Control}{/Alt}')
    await userEvent.keyboard('{Alt>}{Meta>}{ArrowUp}{/Meta}{/Alt}')
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(sorts).toEqual([])
    cleanup()
    const disabled = await renderSortable({ disabled: true })
    await loaded(disabled.root)
    ;(items(disabled.root)[0] as HTMLElement).focus()
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(disabled.sorts).toEqual([])
  })

  test("Alt with an arrow in a form control or editable text inside an item is the control's own", async () => {
    // The select comes last: Alt with an arrow can open its popup, which would take the keys that follow.
    const controls = ['input', 'textarea', 'span', 'select']
    const sorts: unknown[] = []
    const screen = await render({
      render: () =>
        h(
          SortableList,
          { modelValue: controls, label: 'Tasks', onSort: (move: unknown) => sorts.push(move) },
          {
            item: ({ item }: { item: string }) =>
              h(item, { 'aria-label': item, contenteditable: item === 'span' ? 'true' : undefined }),
          },
        ),
    })
    for (const [index, control] of controls.entries()) {
      const target = screen.container.querySelector<HTMLElement>(`[aria-label="${control}"]`)
      target?.focus()
      expect(document.activeElement).toBe(target)
      // A move the item itself could make: down from the first, up from the others.
      await userEvent.keyboard(index === 0 ? '{Alt>}{ArrowDown}{/Alt}' : '{Alt>}{ArrowUp}{/Alt}')
    }
    expect(sorts).toEqual([])
  })

  test('a key moved in a list inside an item leaves the outer list alone', async () => {
    const outer = shallowRef(['Group A', 'Group B'])
    const inner = shallowRef(['One', 'Two'])
    const screen = await render({
      render: () =>
        h(
          SortableList,
          {
            modelValue: outer.value,
            'onUpdate:modelValue': (value: string[]) => (outer.value = value),
            label: 'Groups',
          },
          {
            item: ({ item }: { item: string }) =>
              item === 'Group A'
                ? h(
                    SortableList,
                    {
                      modelValue: inner.value,
                      'onUpdate:modelValue': (value: string[]) => (inner.value = value),
                      label: 'Inner',
                    },
                    { item: ({ item: entry }: { item: string }) => entry },
                  )
                : item,
          },
        ),
    })
    const innerList = screen.container.querySelector<HTMLElement>('[aria-label="Inner"]')
    ;(innerList?.children[0] as HTMLElement).focus()
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(inner.value).toEqual(['Two', 'One'])
    expect(outer.value).toEqual(['Group A', 'Group B'])
    // At the inner list's edge nothing moves, the outer item included.
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(inner.value).toEqual(['Two', 'One'])
    expect(outer.value).toEqual(['Group A', 'Group B'])
  })

  test('drops data-sortable, data-bs… and data-tblr… attributes passed through, keeping the others', async () => {
    const { root } = await renderSortable({
      'data-sortable': '{"group":"shared"}',
      'data-bs-group': 'shared',
      'data-tblr-filter': '.x',
      'data-bsgroup': 'shared',
      'data-test': 'kept',
    })
    const sortable = await live(root)
    const element = list(root)
    expect(element.hasAttribute('data-sortable')).toBe(false)
    expect(element.hasAttribute('data-bs-group')).toBe(false)
    expect(element.hasAttribute('data-tblr-filter')).toBe(false)
    expect(element.hasAttribute('data-bsgroup')).toBe(false)
    expect(element.getAttribute('data-test')).toBe('kept')
    expect((sortable.option('group') as { name: unknown }).name).toMatch(/^tabler-vue-sortable-/)
  })

  test('keeps a window.Sortable the page set, a class or not', async () => {
    const host = window as Window & { Sortable?: unknown }
    const previous = host.Sortable
    try {
      class PageSortable extends SortableJS {}
      host.Sortable = PageSortable
      await loadSortable()
      expect(host.Sortable).toBe(PageSortable)
      const other = { sortTable: () => undefined }
      host.Sortable = other
      await loadSortable()
      expect(host.Sortable).toBe(other)
    } finally {
      host.Sortable = previous
    }
  })

  test('replaces a falsy window.Sortable, on which Tabler would stay inert', async () => {
    const host = window as Window & { Sortable?: unknown }
    const previous = host.Sortable
    host.Sortable = null
    try {
      await loadSortable()
      expect(host.Sortable).toBe(SortableJS)
    } finally {
      host.Sortable = previous
    }
  })

  test('replaces a window.Sortable that is an element of the page named Sortable', async () => {
    const host = window as Window & { Sortable?: unknown }
    const previous = host.Sortable
    delete host.Sortable
    const named = document.createElement('div')
    named.id = 'Sortable'
    document.body.append(named)
    try {
      expect(host.Sortable).toBe(named)
      await loadSortable()
      expect(host.Sortable).toBe(SortableJS)
    } finally {
      named.remove()
      host.Sortable = previous
    }
  })

  test('replaces a window.Sortable that is a collection of page elements named Sortable', async () => {
    const host = window as Window & { Sortable?: unknown }
    const previous = host.Sortable
    delete host.Sortable
    const named = [document.createElement('div'), document.createElement('div')]
    for (const element of named) element.id = 'Sortable'
    document.body.append(...named)
    try {
      expect(host.Sortable).toBeInstanceOf(HTMLCollection)
      await loadSortable()
      expect(host.Sortable).toBe(SortableJS)
    } finally {
      for (const element of named) element.remove()
      host.Sortable = previous
    }
  })

  test('unmounting releases the widget and leaves nothing behind', async () => {
    const before = bodyChildren()
    const { screen, root } = await renderSortable()
    const Sortable = await loaded(root)
    const element = list(root)
    await screen.unmount()
    expectWidgetReleased(Sortable, element, before, root)
  })

  test('a widget that fails to start emits load-error', async () => {
    const Sortable = await loadSortable()
    const reason = new Error('create failed')
    vi.spyOn(Sortable, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const errors: unknown[] = []
    await renderSortable({ 'onLoad-error': (error: unknown) => errors.push(error) })
    await expect.poll(() => errors).toEqual([reason])
  })
})
