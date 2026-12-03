export type Entry = { status: string; path: string; oldMode: string; newMode: string }

export function parseRawDiff(raw: string): Entry[] {
  const parts = raw.split('\0')
  if (parts.pop() !== '') throw new Error('invalid git raw output')
  const entries: Entry[] = []
  for (let i = 0; i < parts.length; i += 2) {
    const header = parts[i]
    const path = parts[i + 1]
    const match = header?.match(
      /^:([0-7]{6}) ([0-7]{6}) ([0-9a-f]{40}|[0-9a-f]{64}) ([0-9a-f]{40}|[0-9a-f]{64}) ([ACDMRTUXB])$/,
    )
    const [, oldMode, newMode, oldSha, newSha, status] = match ?? []
    if (!path || !oldMode || !newMode || !oldSha || !newSha || !status || oldSha.length !== newSha.length) {
      throw new Error('invalid git raw output')
    }
    entries.push({ oldMode, newMode, status, path })
  }
  return entries
}
