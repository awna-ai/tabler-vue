// Load Tabler's own Clipboard source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

// A type alias, not an interface, so it is assignable to Bootstrap's config record. `target` is always null, so a
// `data-bs-target` attribute that falls through to the button can never pick what is copied.
export type ClipboardConfig = { text: string; delay: number; target: null }

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface ClipboardInstance extends TablerWidget {
  copy(): Promise<void>
  reset(): void
}

let loaded: TablerWidgetClass<ClipboardInstance, ClipboardConfig> | undefined

export async function loadClipboard(): Promise<TablerWidgetClass<ClipboardInstance, ClipboardConfig>> {
  if (loaded) return loaded
  const { default: Clipboard } = await import('@tabler/core/js/src/clipboard')
  // Tabler's copy awaits the clipboard, then shows the copied state. A component that unmounts, or recreates its
  // widget, while that write is pending has disposed the instance, and disposing nulls the instance's fields, so
  // Tabler's update would throw an unhandled rejection. Skip it once the instance is disposed. One subclass serves
  // every component, so `getInstance` and test spies see one class.
  class DisposableClipboard extends Clipboard {
    override _showCopied(): void {
      if ((this._element as HTMLElement | null) !== null) super._showCopied()
    }
  }
  loaded ??= DisposableClipboard
  return loaded
}
