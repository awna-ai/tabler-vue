// Load Tabler's own Datepicker source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

/** The part of the calendar instance the public Datepicker reads: the popup element, once the first show builds it. */
export interface DatepickerCalendar {
  context: { mainElement?: unknown }
}

// Declared here so the built declarations never name Tabler's source module (ADR-002); the public Datepicker
// declares its own config.
export interface DatepickerInstance extends TablerWidget {
  readonly calendar: DatepickerCalendar | null
  getSelectedDates(): string[]
  setSelectedDates(dates: string[]): void
  hide(): Promise<void>
}

type CalendarClass = new (element: HTMLElement | string, options?: object) => object
interface CalendarNamespace {
  Calendar: CalendarClass
}

function hasCalendar(value: unknown): value is CalendarNamespace {
  return (
    (typeof value === 'object' || typeof value === 'function') &&
    value !== null &&
    typeof (value as { Calendar?: unknown }).Calendar === 'function'
  )
}

// The calendar writes these two options into `innerHTML`. Tabler's page scan starts a calendar on any
// `data-bs-toggle="datepicker"` markup when the chunk loads, with options read from that markup's `data-bs-*`
// attributes, so user HTML could carry them. The library never passes either, so the namespace it installs drops them
// from every calendar created through it.
const htmlOptions = ['layouts', 'popups'] as const

function withoutHtmlOptions(calendar: CalendarNamespace): CalendarNamespace {
  const Base = calendar.Calendar
  class Calendar extends Base {
    constructor(element: HTMLElement | string, options?: object) {
      const safe = Object.fromEntries(
        Object.entries(options ?? {}).filter(([key]) => !(htmlOptions as readonly string[]).includes(key)),
      )
      super(element, safe)
    }
  }
  return { ...calendar, Calendar }
}

export async function loadDatepicker(): Promise<
  TablerWidgetClass<DatepickerInstance, Record<string, unknown>>
> {
  // ADR-002: the one window write. A page's own calendar is kept: the page vouches for it. Anything else under that
  // name (nothing, or an element whose id is the name) is replaced, since Tabler's Datepicker cannot run on it.
  const host = window as Window & { VanillaCalendarPro?: unknown }
  const calendar = await import('vanilla-calendar-pro')
  if (!hasCalendar(host.VanillaCalendarPro)) host.VanillaCalendarPro = withoutHtmlOptions(calendar)
  const { default: Datepicker } = await import('@tabler/core/js/src/datepicker')
  return Datepicker
}
