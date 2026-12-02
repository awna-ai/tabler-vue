// Load Tabler's own SwitchIcon source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface SwitchIconInstance extends TablerWidget {
  readonly isActive: boolean
  toggle(force?: boolean): void
}

export async function loadSwitchIcon(): Promise<
  TablerWidgetClass<SwitchIconInstance, Record<string, never>>
> {
  const { default: SwitchIcon } = await import('@tabler/core/js/src/switch-icon')
  return SwitchIcon
}

/**
 * `TSwitchIcon`'s `toggle` event, fired before a switch. Cancel it, or hold the switch on a promise, straight away in
 * the listener: Tabler reads both as soon as the listener returns.
 */
export interface TSwitchIconToggleEvent {
  /** The state the switch is about to take. */
  readonly active: boolean
  /** Shows Tabler's spinner until the promise settles; the switch happens only if it resolves. */
  wait(promise: Promise<unknown>): void
  /** Cancels the switch. */
  preventDefault(): void
}
