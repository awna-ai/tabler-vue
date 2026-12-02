// Mirrors Reka FocusScope/utils getTabbableCandidates and isHidden.
export function tabbableCandidates(container: HTMLElement, includeContentEditable = false) {
  const candidates: (HTMLElement | SVGElement)[] = []
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      if (!(node instanceof HTMLElement || node instanceof SVGElement)) return NodeFilter.FILTER_SKIP
      const hiddenInput = node instanceof HTMLInputElement && node.type === 'hidden'
      if (('disabled' in node && node.disabled) || ('hidden' in node && node.hidden) || hiddenInput)
        return NodeFilter.FILTER_SKIP
      const editableHost =
        includeContentEditable &&
        node instanceof HTMLElement &&
        node.isContentEditable &&
        !node.parentElement?.isContentEditable &&
        (!node.hasAttribute('tabindex') || node.tabIndex >= 0)
      return node.tabIndex >= 0 || editableHost ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
    },
  })
  while (walker.nextNode()) candidates.push(walker.currentNode as HTMLElement | SVGElement)
  // An implicit contenteditable tab stop belongs with tabindex=0, in DOM order.
  const tabIndex = (node: HTMLElement | SVGElement) => Math.max(0, node.tabIndex)
  candidates.sort((a, b) => {
    if (tabIndex(a) === tabIndex(b)) return 0
    if (tabIndex(a) === 0) return 1
    if (tabIndex(b) === 0) return -1
    return tabIndex(a) - tabIndex(b)
  })
  return candidates.filter((node) => !isHidden(node, container))
}

function isHidden(node: HTMLElement | SVGElement, upTo: HTMLElement): boolean {
  if (getComputedStyle(node).visibility === 'hidden') return true
  let current: HTMLElement | SVGElement | null = node
  while (current) {
    if (current === upTo) return false
    if (getComputedStyle(current).display === 'none') return true
    current = current.parentElement
  }
  return false
}
