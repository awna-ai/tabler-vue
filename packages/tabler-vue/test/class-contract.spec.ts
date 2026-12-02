import { expect, test } from 'vitest'
import {
  bannedClasses,
  classContractViolations,
  collectClasses,
  definedClasses,
  expectClassContract,
  widgetHookClasses,
} from './support/class-contract'
import minimumCss from 'tabler-core-min/dist/css/tabler.css?raw'
import latestCss from '@tabler/core/dist/css/tabler.css?raw'
import clipboardSource from '@tabler/core/js/src/clipboard.ts?raw'
import otpInputSource from '@tabler/core/js/src/otp-input.ts?raw'

const tokenModules = import.meta.glob<Record<string, unknown>>('../src/tokens/*.ts', { eager: true })
// Token exports that hold prop values (the vocabularies and the navbar's and sidebar's root elements) or the option values the
// datepicker hands the calendar and floating-ui, rather than CSS classes.
const valueTokens = [
  'tablerColors',
  'tablerSizes',
  'dropdownAligns',
  'dropdownSides',
  'navbarTags',
  'sidebarTags',
  'datepickerModes',
  'datepickerPlacements',
]

test('accepts known classes and reports unknown and banned classes once, sorted', () => {
  expect(classContractViolations(['btn', 'badge'])).toEqual([])
  expect(classContractViolations(['btn-not-a-class'])).toEqual(['btn-not-a-class'])
  expect(bannedClasses).toContain('form-hint')
  expect(classContractViolations(['form-hint'])).toEqual(['form-hint'])
  expect(classContractViolations(['zzz-unknown', 'form-hint', 'zzz-unknown'])).toEqual([
    'form-hint',
    'zzz-unknown',
  ])
})

test('walks nested at-rules and excludes classes at any depth inside :not', () => {
  const css = `
    .outer:not(.negative, :is(.also-negative)) .positive { color: red }
    @media (min-width: 1px) { .media { color: red } }
    @supports (display: grid) { .supports { display: grid } }
    @layer example { .layer { color: red } }
    @container (min-width: 1px) { .container-class { color: red } }
    .escaped\\:class, :is(.included):not(.excluded) { color: red }
  `
  expect([...definedClasses(css)].sort()).toEqual([
    'container-class',
    'escaped:class',
    'included',
    'layer',
    'media',
    'outer',
    'positive',
    'supports',
  ])
})

test('checks every class list in every exported token map', () => {
  let maps = 0
  function classes(value: unknown): string[] {
    if (typeof value === 'string') return value.split(/\s+/).filter(Boolean)
    if (value && typeof value === 'object') return Object.values(value).flatMap(classes)
    return []
  }
  for (const module of Object.values(tokenModules)) {
    for (const [name, value] of Object.entries(module)) {
      if (valueTokens.includes(name)) continue
      if (value && typeof value === 'object') {
        maps++
        expect(classContractViolations(classes(value)), name).toEqual([])
      }
    }
  }
  expect(maps).toBeGreaterThan(0)
})

test('records the root and descendants and names violations in assertion failures', () => {
  const root = document.createElement('div')
  root.className = 'btn'
  const child = document.createElement('span')
  child.className = 'badge btn-not-a-class'
  root.append(child)
  expect(collectClasses(root)).toEqual(['btn', 'badge', 'btn-not-a-class'])
  expect(() => {
    expectClassContract(root)
  }).toThrow('btn-not-a-class')
  child.classList.remove('btn-not-a-class')
  expectClassContract(root)
})

test("accepts only the widget hook classes no stylesheet defines, each named in its widget's source", () => {
  expect(classContractViolations([...widgetHookClasses])).toEqual([])
  const minimum = definedClasses(minimumCss)
  const latest = definedClasses(latestCss)
  for (const name of widgetHookClasses) {
    expect(minimum.has(name) || latest.has(name), name).toBe(false)
  }
  // Tabler builds these names from its NAME constant and literals.
  expect(clipboardSource).toContain("const NAME = 'clipboard'")
  expect(clipboardSource).toContain('const SELECTOR_LABEL = `.${NAME}-label`')
  expect(clipboardSource).toContain('const SELECTOR_FEEDBACK = `.${NAME}-feedback`')
  expect(clipboardSource).toContain("const CLASS_NAME_COPIED = 'copied'")
  expect(otpInputSource).toContain("const CLASS_NAME_SLOT_FILLED = 'otp-slot-filled'")
})
