import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import {
  TAccordion,
  type AccordionToggle,
  type AccordionVariant,
  type HeadingLevel,
  type TAccordionItem,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const items: TAccordionItem[] = [
  { value: 'design', title: 'What makes it different?' },
  { value: 'theme', title: 'How do I customize it?' },
  { value: 'speed', title: 'Is it fast?' },
]

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
function at<T>(list: readonly T[], index: number): T {
  const found = list[index]
  if (found === undefined) throw new Error(`Missing item ${String(index)}`)
  return found
}
const buttons = (root: ParentNode) => [...root.querySelectorAll<HTMLButtonElement>('.accordion-button')]
const button = (root: ParentNode, index: number) => at(buttons(root), index)
const panels = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('.accordion-collapse')]
const panel = (root: ParentNode, index: number) => at(panels(root), index)
const shown = (root: ParentNode) =>
  panels(root).flatMap((node, index) => (getComputedStyle(node).display === 'none' ? [] : [index]))
const expanded = (root: ParentNode) => buttons(root).map((node) => node.getAttribute('aria-expanded'))
async function settle(): Promise<void> {
  for (let tick = 0; tick < 4; tick++) await nextTick()
}
async function rest(root: ParentNode): Promise<void> {
  await settle()
  await vi.waitFor(() => {
    expect(root.querySelector('.collapsing')).toBeNull()
  })
}

let speed: HTMLStyleElement | undefined
function motion(duration: string): void {
  speed?.remove()
  speed = document.createElement('style')
  speed.textContent = `.collapsing { transition-duration: ${duration} !important; }`
  document.head.append(speed)
}

const panelSlot = ({ item, open }: { item: TAccordionItem; open: boolean }) =>
  h('p', `${item.value} answer${open ? ' (open)' : ''}`)

// A parent that applies each update, as `v-model` does.
async function renderModel(
  initial: string | string[] | undefined,
  extra: Record<string, unknown> = {},
  list: readonly TAccordionItem[] = items,
) {
  const updates: (string | string[] | undefined)[] = []
  const model = ref(initial)
  const screen = await render({
    render: () =>
      h(
        TAccordion,
        {
          items: list,
          modelValue: model.value,
          'onUpdate:modelValue': (value: string | string[] | undefined) => {
            updates.push(value)
            model.value = value
          },
          ...extra,
        },
        { panel: panelSlot },
      ),
  })
  return { screen, model, updates, root: screen.container }
}

describe.each(['light', 'dark'])('%s accordion', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    motion('60ms')
  })
  afterEach(() => {
    cleanup()
    speed?.remove()
    speed = undefined
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test("renders Tabler's accordion markup with linked header and region semantics", async () => {
    const screen = await render(TAccordion, {
      props: { items, modelValue: 'design' },
      slots: { panel: panelSlot },
      attrs: { id: 'faq' },
    })
    const root = screen.container
    const accordion = element(root, ':scope > div')
    // One root element, so attributes fall through to it.
    expect(accordion.id).toBe('faq')
    expect(accordion.className).toBe('accordion')
    const sections = [...accordion.children]
    expect(sections.map((node) => node.className)).toEqual([
      'accordion-item',
      'accordion-item',
      'accordion-item',
    ])
    for (const section of sections) {
      expect([...section.children].map((node) => [node.tagName, node.classList[0]])).toEqual([
        ['H2', 'accordion-header'],
        ['DIV', 'accordion-collapse'],
      ])
      expect(section.firstElementChild?.className).toBe('accordion-header')
    }
    expect(
      buttons(root).map((node) => [
        node.tagName,
        node.type,
        node.className,
        node.getAttribute('aria-expanded'),
      ]),
    ).toEqual([
      ['BUTTON', 'button', 'accordion-button', 'true'],
      ['BUTTON', 'button', 'accordion-button collapsed', 'false'],
      ['BUTTON', 'button', 'accordion-button collapsed', 'false'],
    ])
    expect(buttons(root).map((node) => node.textContent.trim())).toEqual(items.map((item) => item.title))
    expect(panels(root).map((node) => [node.className, node.getAttribute('role')])).toEqual([
      ['accordion-collapse collapse show', 'region'],
      ['accordion-collapse collapse', 'region'],
      ['accordion-collapse collapse', 'region'],
    ])
    // Each button names its region and each region its button, by id, and the ids are unique.
    const ids = new Set<string>()
    for (const [index, node] of buttons(root).entries()) {
      expect(node.id).not.toBe('')
      expect(document.getElementById(node.getAttribute('aria-controls') ?? '')).toBe(panel(root, index))
      expect(panel(root, index).getAttribute('aria-labelledby')).toBe(node.id)
      ids.add(node.id).add(panel(root, index).id)
    }
    expect(ids.size).toBe(6)
    // Every body is in the page; only the open one shows.
    expect(panels(root).map((node) => node.querySelector(':scope > .accordion-body')?.textContent)).toEqual([
      'design answer (open)',
      'theme answer',
      'speed answer',
    ])
    expect(shown(root)).toEqual([0])
    // The chevron toggle, hidden from assistive technology.
    const toggle = element(button(root, 0), ':scope > .accordion-button-toggle')
    expect(toggle.className).toBe('accordion-button-toggle')
    const icon = element(toggle, 'svg')
    expect(icon.getAttribute('class')).toBe('icon')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect([...icon.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual([
      'M6 9l6 6l6 -6',
    ])
    expect(button(root, 0).querySelector('.accordion-button-icon')).toBeNull()
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('single: opening one section closes the open one, and the open one closes on its own', async () => {
    const { root, updates } = await renderModel('design')
    button(root, 1).click()
    await settle()
    expect(updates).toEqual(['theme'])
    expect(expanded(root)).toEqual(['false', 'true', 'false'])
    expect(button(root, 0).className).toBe('accordion-button collapsed')
    expect(button(root, 1).className).toBe('accordion-button')
    // Both move at once, as Bootstrap's do.
    expect(panels(root).map((node) => node.className)).toEqual([
      'accordion-collapse collapsing',
      'accordion-collapse collapsing',
      'accordion-collapse collapse',
    ])
    await rest(root)
    expect(shown(root)).toEqual([1])
    expect(panel(root, 1).className).toBe('accordion-collapse collapse show')
    expect(panel(root, 1).textContent).toBe('theme answer (open)')
    button(root, 1).click()
    await rest(root)
    expect(updates).toEqual(['theme', undefined])
    expect(shown(root)).toEqual([])
    expect(expanded(root)).toEqual(['false', 'false', 'false'])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('multiple: sections open and close on their own, and the model is a list', async () => {
    const { root, updates } = await renderModel(['speed'], { multiple: true })
    expect(shown(root)).toEqual([2])
    button(root, 0).click()
    await rest(root)
    expect(updates).toEqual([['speed', 'design']])
    expect(shown(root)).toEqual([0, 2])
    button(root, 2).click()
    await rest(root)
    expect(updates).toEqual([['speed', 'design'], ['design']])
    expect(shown(root)).toEqual([0])
    expect(expanded(root)).toEqual(['true', 'false', 'false'])
    await expectNoAxeViolations(root)
  })

  test.each<[string | string[] | undefined, boolean, number[]]>([
    [undefined, false, []],
    ['unknown', false, []],
    [['theme', 'design'], false, [1]],
    [[], false, []],
    [undefined, true, []],
    ['theme', true, [1]],
    [['theme', 'speed'], true, [1, 2]],
  ])('model %j with multiple=%s shows %j without writing back', async (initial, multiple, expected) => {
    const { root, updates } = await renderModel(initial, { multiple })
    expect(shown(root)).toEqual(expected)
    expect(updates).toEqual([])
  })

  test.each([false, true])(
    'a parent that declines each update keeps every section closed and asked for again, multiple=%s',
    async (multiple) => {
      const updates: (string | string[] | undefined)[] = []
      const screen = await render(TAccordion, {
        props: {
          items,
          multiple,
          modelValue: multiple ? [] : undefined,
          'onUpdate:modelValue': (value: string | string[] | undefined) => updates.push(value),
        },
        slots: { panel: panelSlot },
      })
      const root = screen.container
      button(root, 1).click()
      await rest(root)
      button(root, 1).click()
      await rest(root)
      const asked = multiple ? ['theme'] : 'theme'
      expect(updates).toEqual([asked, asked])
      expect(expanded(root)).toEqual(['false', 'false', 'false'])
      expect(buttons(root).map((node) => node.dataset.state)).toEqual(['closed', 'closed', 'closed'])
      expect(shown(root)).toEqual([])
    },
  )

  test.each<[boolean, string | string[]]>([
    [true, ['unknown', 'design']],
    [false, 'design'],
  ])('a press with an unknown value in the model, multiple=%s, writes %j', async (multiple, written) => {
    const { root, updates } = await renderModel(multiple ? ['unknown'] : 'unknown', { multiple })
    button(root, 0).click()
    await rest(root)
    expect(updates).toEqual([written])
    expect(shown(root)).toEqual([0])
  })

  test('a string model in multiple mode is extended as a list', async () => {
    const { root, updates } = await renderModel('theme', { multiple: true })
    button(root, 0).click()
    await rest(root)
    expect(updates).toEqual([['theme', 'design']])
  })

  test('the parent opens and closes sections through the model', async () => {
    const { root, model, updates } = await renderModel(undefined)
    model.value = 'speed'
    await settle()
    expect(panel(root, 2).className).toBe('accordion-collapse collapsing')
    await rest(root)
    expect(shown(root)).toEqual([2])
    expect(expanded(root)).toEqual(['false', 'false', 'true'])
    model.value = undefined
    await rest(root)
    expect(shown(root)).toEqual([])
    expect(expanded(root)).toEqual(['false', 'false', 'false'])
    expect(updates).toEqual([])
  })

  test('arrow keys, Home and End move between headers, skipping a disabled one; Enter and Space toggle', async () => {
    const list: TAccordionItem[] = [
      items[0] as TAccordionItem,
      { value: 'locked', title: 'Locked', disabled: true },
      ...items.slice(1),
    ]
    const { root, updates } = await renderModel(undefined, {}, list)
    expect(button(root, 1).disabled).toBe(true)
    button(root, 0).focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(button(root, 2))
    await userEvent.keyboard('{ArrowUp}')
    expect(document.activeElement).toBe(button(root, 0))
    await userEvent.keyboard('{End}')
    expect(document.activeElement).toBe(button(root, 3))
    await userEvent.keyboard('{Home}')
    expect(document.activeElement).toBe(button(root, 0))
    await userEvent.keyboard('{Enter}')
    await rest(root)
    expect(shown(root)).toEqual([0])
    await userEvent.keyboard(' ')
    await rest(root)
    expect(shown(root)).toEqual([])
    expect(updates).toEqual(['design', undefined])
    button(root, 1).click()
    await settle()
    expect(updates).toEqual(['design', undefined])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test.each<[AccordionVariant | undefined, boolean, string]>([
    [undefined, false, 'accordion'],
    ['flush', false, 'accordion accordion-flush'],
    ['tabs', false, 'accordion accordion-tabs'],
    [undefined, true, 'accordion accordion-inverted'],
    ['flush', true, 'accordion accordion-flush accordion-inverted'],
    ['constructor' as AccordionVariant, false, 'accordion'],
    ['unknown' as AccordionVariant, false, 'accordion'],
  ])('variant %s, inverted=%s', async (variant, inverted, className) => {
    const screen = await render(TAccordion, {
      props: { items, variant, inverted, modelValue: 'design' },
      slots: { panel: panelSlot },
    })
    expect(element(screen.container, ':scope > div').className).toBe(className)
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test.each<[AccordionToggle, string, string[]]>([
    ['chevron', 'accordion-button-toggle', ['M6 9l6 6l6 -6']],
    ['plus', 'accordion-button-toggle accordion-button-toggle-plus', ['M12 5l0 14', 'M5 12l14 0']],
    ['constructor' as AccordionToggle, 'accordion-button-toggle', ['M6 9l6 6l6 -6']],
  ])('toggle %s', async (toggle, className, paths) => {
    const screen = await render(TAccordion, { props: { items, toggle } })
    for (const node of buttons(screen.container)) {
      const span = element(node, '.accordion-button-toggle')
      expect(span.className).toBe(className)
      expect([...span.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual(paths)
    }
    expectClassContract(screen.container)
  })

  test.each<[HeadingLevel, string]>([
    [3, 'H3'],
    [6, 'H6'],
    [9 as HeadingLevel, 'H2'],
  ])('level %s renders %s headers', async (level, tag) => {
    const screen = await render(TAccordion, { props: { items, level } })
    expect([...screen.container.querySelectorAll('.accordion-header')].map((node) => node.tagName)).toEqual([
      tag,
      tag,
      tag,
    ])
  })

  test('title and icon slots fill the header with each section and its state', async () => {
    const screen = await render(TAccordion, {
      props: { items, modelValue: 'theme' },
      slots: {
        title: ({ item, open }: { item: TAccordionItem; open: boolean }) =>
          h('strong', `${item.title}${open ? ' *' : ''}`),
        icon: ({ item }: { item: TAccordionItem }) => h('span', { 'data-icon': item.value }),
        panel: panelSlot,
      },
    })
    const root = screen.container
    const node = button(root, 1)
    expect([...node.children].map((child) => child.className || child.tagName)).toEqual([
      'accordion-button-icon',
      'STRONG',
      'accordion-button-toggle',
    ])
    expect(element(node, '.accordion-button-icon > span').dataset.icon).toBe('theme')
    expect(buttons(root).map((child) => child.textContent.trim())).toEqual([
      'What makes it different?',
      'How do I customize it? *',
      'Is it fast?',
    ])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('items added later open and close like the rest', async () => {
    const list = ref<TAccordionItem[]>(items.slice(0, 1))
    const model = ref<string | string[] | undefined>(undefined)
    const screen = await render({
      render: () =>
        h(
          TAccordion,
          {
            items: list.value,
            modelValue: model.value,
            'onUpdate:modelValue': (value: string | string[] | undefined) => {
              model.value = value
            },
          },
          { panel: panelSlot },
        ),
    })
    list.value = [...items]
    await settle()
    expect(buttons(screen.container)).toHaveLength(3)
    button(screen.container, 2).click()
    await rest(screen.container)
    expect(model.value).toBe('speed')
    expect(shown(screen.container)).toEqual([2])
  })
})
