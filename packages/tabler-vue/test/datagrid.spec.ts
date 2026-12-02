import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TDatagrid, TDatagridItem } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

function grid() {
  return {
    render: () =>
      h('main', [
        h(TDatagrid, null, () => [
          h(TDatagridItem, { title: 'Registrar' }, () => 'Third party'),
          h(TDatagridItem, { title: 'Port number' }, () => '3306'),
          h(
            TDatagridItem,
            { title: 'Unused' },
            { title: () => 'Expiration date', default: () => '2026-12-31' },
          ),
        ]),
      ]),
  }
}

describe.each(['light', 'dark'])('%s datagrid', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test("renders a description list of label and value pairs in Tabler's grid", async () => {
    const screen = await render(grid())
    const list = element(screen.container, 'dl')
    expect(list.className).toBe('datagrid mb-0')
    expect(getComputedStyle(list).display).toBe('grid')
    const groups = [...list.children]
    expect(groups.map((group) => group.tagName)).toEqual(['DIV', 'DIV', 'DIV'])
    expect(groups.map((group) => group.className)).toEqual(['', '', ''])
    expect(
      groups.map((group) => [...group.children].map((child) => `${child.tagName}.${child.className}`)),
    ).toEqual([
      ['DT.datagrid-title', 'DD.mb-0'],
      ['DT.datagrid-title', 'DD.mb-0'],
      ['DT.datagrid-title', 'DD.mb-0'],
    ])
    expect(groups.map((group) => [...group.children].map((child) => child.textContent))).toEqual([
      ['Registrar', 'Third party'],
      ['Port number', '3306'],
      ['Expiration date', '2026-12-31'],
    ])
  })

  test("the label takes Tabler's subheader style and the value sits flush", async () => {
    const screen = await render(grid())
    const title = element(screen.container, 'dt')
    expect(getComputedStyle(title).textTransform).toBe('uppercase')
    const value = element(screen.container, 'dd')
    expect(getComputedStyle(value).marginBottom).toBe('0px')
    expect(getComputedStyle(value).marginLeft).toBe('0px')
    expect(getComputedStyle(element(screen.container, 'dl')).marginBottom).toBe('0px')
  })

  test('a markup-like title renders as text, and an item with no title keeps an empty label', async () => {
    const title = '<img src=x onerror=alert(1)>'
    const screen = await render({
      render: () =>
        h(TDatagrid, null, () => [
          h(TDatagridItem, { title }, () => 'Value'),
          h(TDatagridItem, null, () => 'Bare'),
        ]),
    })
    expect(screen.container.querySelector('img')).toBeNull()
    const titles = [...screen.container.querySelectorAll('dt')]
    expect(titles.map((dt) => dt.textContent)).toEqual([title, ''])
    expect(titles.map((dt) => dt.className)).toEqual(['datagrid-title', 'datagrid-title'])
  })

  test("attributes reach the list and each pair, and Tabler's item width variable sets the columns", async () => {
    const screen = await render({
      render: () =>
        h(TDatagrid, { 'data-grid': 'server', style: '--tblr-datagrid-item-width: 10rem' }, () => [
          h(TDatagridItem, { title: 'Region', 'data-item': 'region' }, () => 'East'),
        ]),
    })
    const list = element(screen.container, 'dl.datagrid')
    expect(list.dataset.grid).toBe('server')
    expect(getComputedStyle(list).getPropertyValue('--tblr-datagrid-item-width').trim()).toBe('10rem')
    expect(element(list, ':scope > div').dataset.item).toBe('region')
  })

  test('the grid passes axe with contrast and the class contract', async () => {
    const screen = await render(grid())
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })
})
