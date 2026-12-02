// Load Tabler's own Autosize source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface AutosizeInstance extends TablerWidget {
  update(): void
}

export async function loadAutosize(): Promise<TablerWidgetClass<AutosizeInstance, Record<string, never>>> {
  const { default: Autosize } = await import('@tabler/core/js/src/autosize')
  return Autosize
}
