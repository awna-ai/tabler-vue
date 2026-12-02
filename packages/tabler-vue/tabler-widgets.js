/** @type {readonly string[]} */
export const tablerWidgetModules = Object.freeze([
  'autosize',
  'clipboard',
  'confetti',
  'countup',
  'datepicker',
  'input-mask',
  'otp-input',
  'sortable',
  'sparkline',
  'strength',
  'switch-icon',
])

/** @param {string} id */
export function isTablerWidgetSource(id) {
  return tablerWidgetModules.some((name) => id === `@tabler/core/js/src/${name}`)
}
