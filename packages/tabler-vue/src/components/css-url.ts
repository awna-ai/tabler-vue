/** Quotes a source as a CSS URL without allowing it to add declarations. */
export function cssUrl(src: string): string {
  const escaped = src.replace(/[\\"\u0000-\u001f\u007f]/g, (character) => {
    if (character === '\\' || character === '"') return '\\' + character
    return '\\' + character.charCodeAt(0).toString(16) + ' '
  })
  return 'url("' + escaped + '")'
}
