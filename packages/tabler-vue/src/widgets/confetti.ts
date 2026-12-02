// Load Tabler's own Confetti source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

// A type alias, not an interface, so it is assignable to Bootstrap's config record.
export type ConfettiConfig = {
  count?: number
  duration?: number
  decay?: number
  fade?: number
  speed?: number
  colors?: string[]
}

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface ConfettiInstance extends TablerWidget {
  burst(): void
  stop(): void
}

export async function loadConfetti(): Promise<TablerWidgetClass<ConfettiInstance, ConfettiConfig>> {
  const { default: Confetti } = await import('@tabler/core/js/src/confetti')
  return Confetti
}
