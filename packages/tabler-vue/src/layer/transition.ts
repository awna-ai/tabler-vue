function milliseconds(value: string): number {
  const number = Number.parseFloat(value)
  return Number.isFinite(number) ? number * (value.trim().endsWith('ms') ? 1 : 1000) : 0
}

export function afterTransition(elements: Element[], done: () => void): () => void {
  let longest = 0
  for (const element of elements) {
    const style = getComputedStyle(element)
    const durations = style.transitionDuration.split(',').map(milliseconds)
    const delays = style.transitionDelay.split(',').map(milliseconds)
    for (let index = 0; index < Math.max(durations.length, delays.length); index++) {
      longest = Math.max(
        longest,
        (durations[index % durations.length] ?? 0) + (delays[index % delays.length] ?? 0),
      )
    }
  }
  if (longest === 0) {
    done()
    return () => {}
  }
  const timer = setTimeout(done, longest + 5)
  return () => {
    clearTimeout(timer)
  }
}
