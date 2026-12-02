export function srgb(value: string): [number, number, number, number] {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Expected a canvas context')
  context.fillStyle = '#010203'
  context.fillStyle = value
  if (context.fillStyle === '#010203') {
    context.fillStyle = '#040506'
    context.fillStyle = value
    if (context.fillStyle === '#040506') throw new Error(`Invalid canvas color: ${value}`)
  }
  context.fillRect(0, 0, 1, 1)
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data
  if (red === undefined || green === undefined || blue === undefined || alpha === undefined)
    throw new Error('Expected one pixel of color data')
  return [red / 255, green / 255, blue / 255, alpha / 255]
}

function linear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

function luminance([red, green, blue]: [number, number, number]): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
}

export function contrastRatio(foreground: string, background: string): number {
  const [red, green, blue, alpha] = srgb(foreground)
  const backdrop = srgb(background)
  if (backdrop[3] < 1) throw new Error('Contrast requires an opaque background')
  const front = luminance([
    red * alpha + backdrop[0] * (1 - alpha),
    green * alpha + backdrop[1] * (1 - alpha),
    blue * alpha + backdrop[2] * (1 - alpha),
  ])
  const back = luminance([backdrop[0], backdrop[1], backdrop[2]])
  return (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05)
}

export function resolveColor(element: HTMLElement, value: string): string {
  const probe = document.createElement('span')
  probe.style.color = value
  element.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

export function compositeColor(foreground: string, background: string): string {
  const [red, green, blue, alpha] = srgb(foreground)
  const back = srgb(background)
  if (back[3] < 1) throw new Error('Compositing requires an opaque backdrop')
  const channels = [
    (red * alpha + back[0] * (1 - alpha)) * 255,
    (green * alpha + back[1] * (1 - alpha)) * 255,
    (blue * alpha + back[2] * (1 - alpha)) * 255,
  ]
  return `rgb(${channels.join(' ')})`
}
