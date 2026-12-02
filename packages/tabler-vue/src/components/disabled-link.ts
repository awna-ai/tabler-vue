/** Drops consumer click listeners and prevents navigation for a disabled link. */
export function disabledLinkAttrs(attrs: Record<string, unknown>): Record<string, unknown> {
  const filteredAttrs = Object.fromEntries(
    Object.entries(attrs).filter(
      ([key]) => key !== 'onclick' && !/^onClick(?:Capture|Once|Passive)*$/.test(key),
    ),
  )
  return { ...filteredAttrs, onClick: preventLinkClick }
}

function preventLinkClick(event: MouseEvent): void {
  event.preventDefault()
  event.stopPropagation()
}
