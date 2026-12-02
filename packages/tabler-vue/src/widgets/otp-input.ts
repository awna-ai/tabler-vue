// Load Tabler's own OtpInput source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

/** Which characters a `TOtpInput` takes. */
export type TOtpInputType = 'numeric' | 'alphanumeric' | 'alpha'

// A type alias, not an interface, so it is assignable to Bootstrap's config record. Every key Tabler reads is given,
// so a `data-bs-*` attribute on the element can never change one.
export type OtpInputConfig = {
  length: number
  groups: number[] | null
  separator: string
  mask: boolean
  type: TOtpInputType
}

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface OtpInputInstance extends TablerWidget {
  getValue(): string
  setValue(value: string): void
}

export async function loadOtpInput(): Promise<TablerWidgetClass<OtpInputInstance, OtpInputConfig>> {
  const { default: OtpInput } = await import('@tabler/core/js/src/otp-input')
  return OtpInput
}
