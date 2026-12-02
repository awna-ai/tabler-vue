// Load Tabler's own Sortable source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

/** What SortableJS passes to its `onUpdate` callback, as far as the public Sortable reads it. */
export interface SortableUpdateEvent {
  item: HTMLElement
  from: HTMLElement
  oldIndex?: number | undefined
  newIndex?: number | undefined
}

// A type alias, not an interface, so it is assignable to Bootstrap's config record. Every key the public Sortable
// relies on is set, so an option read from the list's own attributes cannot change which children drag.
export type SortableConfig = {
  animation: number
  disabled: boolean
  draggable: string
  group: { name: string; pull: false; put: false }
  handle: string | null
  sort: true
  onStart: (event: { item: HTMLElement }) => void
  onUpdate: (event: SortableUpdateEvent) => void
}

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface SortableInstance extends TablerWidget {
  toArray(): string[]
}

// Only an empty or falsy name (on which Tabler's Sortable would stay inert), or an element the page's markup put there (named access: an element whose id or name is
// `Sortable`), is replaced. Anything else is the page's own, which it vouches for; if it is not SortableJS, the list can
// stay inert, or fail to start with `load-error`.
function isFreeGlobal(value: unknown): boolean {
  return !value || value instanceof Element || value instanceof HTMLCollection
}

export async function loadSortable(): Promise<TablerWidgetClass<SortableInstance, SortableConfig>> {
  // ADR-002: Tabler's Sortable reads SortableJS only from `window.Sortable`, so the loader sets it (see `isFreeGlobal`).
  const host = window as Window & { Sortable?: unknown }
  const { default: SortableJS } = await import('sortablejs')
  if (isFreeGlobal(host.Sortable)) host.Sortable = SortableJS
  const { default: Sortable } = await import('@tabler/core/js/src/sortable')
  return Sortable
}
