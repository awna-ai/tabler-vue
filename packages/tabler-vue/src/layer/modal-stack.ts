import type { InjectionKey, Ref } from 'vue'

export interface Entry {
  wrapper: Ref<HTMLElement | null>
  dialog: Ref<HTMLElement | null>
  depth: Ref<number>
  parent: Entry | undefined
}

export const modalStackKey: InjectionKey<Entry> = Symbol('modal-stack')
const stack: Entry[] = []
let pushes = 0
let deferred: (HTMLElement | SVGElement)[] = []

export function pushCount(): number {
  return pushes
}

export function deferReturn(target: HTMLElement | SVGElement | null) {
  if (target) deferred.push(target)
}

export function takeDeferredReturns(): (HTMLElement | SVGElement)[] {
  const targets = deferred.reverse()
  deferred = []
  return targets
}

export function clearDeferredReturns() {
  if (stack.length === 0) takeDeferredReturns()
}

export function push(entry: Entry) {
  pushes += 1
  const previous = stack.indexOf(entry)
  if (previous !== -1) stack.splice(previous, 1)
  const descendant = stack.findIndex((candidate) => {
    for (let parent = candidate.parent; parent; parent = parent.parent) {
      if (parent === entry) return true
    }
    return false
  })
  stack.splice(descendant === -1 ? stack.length : descendant, 0, entry)
  stack.forEach((candidate, index) => {
    candidate.depth.value = index
    if (candidate.wrapper.value) candidate.wrapper.value.inert = index < stack.length - 1
  })
}

export function remove(entry: Entry) {
  const index = stack.indexOf(entry)
  if (index === -1) return
  const wasTop = index === stack.length - 1
  stack.splice(index, 1)
  const wrapper = top()?.wrapper.value
  if (wasTop && wrapper) wrapper.inert = false
}

export function top(): Entry | undefined {
  return stack.at(-1)
}

export function isCovered(entry: Entry): boolean {
  const index = stack.indexOf(entry)
  return index !== -1 && index < stack.length - 1
}

export function entriesAbove(entry: Entry): Entry[] {
  const index = stack.indexOf(entry)
  return index === -1 ? [] : stack.slice(index + 1)
}

export function contains(entry: Entry): boolean {
  return stack.includes(entry)
}
