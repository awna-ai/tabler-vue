import minimumCss from 'tabler-core-min/dist/css/tabler.css?raw'
import latestCss from '@tabler/core/dist/css/tabler.css?raw'
import { expect } from 'vitest'
import { definedClasses } from './defined-classes'

export { definedClasses } from './defined-classes'

export const bannedClasses = ['form-hint'] as const

// Classes that Tabler's own widget JavaScript reads or sets and no stylesheet defines, so the contract cannot find them
// in the CSS. Each is named in the widget source the build bundles: `clipboard-label`, `clipboard-feedback` and
// `copied` in `js/src/clipboard.ts`; `otp-slot-filled` in `js/src/otp-input.ts`, which the stylesheet names only inside
// `:not()`.
export const widgetHookClasses = [
  'clipboard-feedback',
  'clipboard-label',
  'copied',
  'otp-slot-filled',
] as const

let stylesheets: [Set<string>, Set<string>] | undefined

export function classContractViolations(classes: Iterable<string>): string[] {
  stylesheets ??= [definedClasses(minimumCss), definedClasses(latestCss)]
  const [minimum, latest] = stylesheets
  const banned: ReadonlySet<string> = new Set(bannedClasses)
  const hooks: ReadonlySet<string> = new Set(widgetHookClasses)
  return [...new Set(classes)]
    .filter((name) => banned.has(name) || (!hooks.has(name) && (!minimum.has(name) || !latest.has(name))))
    .sort()
}

export function collectClasses(root: Element): string[] {
  return [root, ...root.querySelectorAll('*')].flatMap((element) => [...element.classList])
}

export function expectClassContract(root: Element): void {
  const violations = classContractViolations(collectClasses(root))
  expect(violations, `Class contract violations: ${violations.join(', ')}`).toEqual([])
}
