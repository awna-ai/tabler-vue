import { readdirSync, readFileSync, statSync, lstatSync } from 'node:fs'
import { join, relative, dirname } from 'node:path'

function workflowFiles(directory, report) {
  if (lstatSync(directory).isSymbolicLink()) {
    report(directory, 1, 'symlinked workflow path is not checked')
    return []
  }
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isSymbolicLink()) {
      report(path, 1, 'symlinked workflow path is not checked')
      return []
    }
    if (entry.isDirectory()) return workflowFiles(path, report)
    return entry.isFile() && /\.ya?ml$/.test(entry.name) ? [path] : []
  })
}

function checkValue(raw) {
  const parsed = raw.match(/^(?:'([^']*)'|"([^"\\]*)"|([^'"\s#][^\s#]*))(?:\s+(#.*))?\s*$/)
  if (!parsed) return 'unparseable uses value'
  const value = parsed[1] ?? parsed[2] ?? parsed[3]
  if (value.split('/').includes('..')) return 'local path must not contain a .. segment'
  if (value.startsWith('./')) return undefined
  if (/^docker:\/\/[^\s@]+@sha256:[a-f0-9]{64}$/.test(value)) return undefined
  if (!/^[\w-]+\/[\w.-]+(?:\/[\w.-]+)*@[a-f0-9]{40}$/.test(value)) {
    return 'expected a local path, full lowercase SHA pin, or docker digest'
  }
  if (!/^#\s+\S+/.test(parsed[4] ?? '')) return 'SHA pin requires a release tag comment'
  if (!/^#\s+v?\d/.test(parsed[4])) return 'release comment must name a version tag'
  return undefined
}

function main() {
  if (process.argv.length > 3 || process.argv[2]?.startsWith('-')) {
    throw new Error('usage: node scripts/check-action-pins.js [dir]')
  }
  const directory = process.argv[2] ?? join(import.meta.dirname, '..', '.github')
  if (!statSync(directory).isDirectory()) throw new Error('expected a directory')
  let findings = 0
  function report(file, line, reason) {
    console.log(`check-action-pins: ${relative(dirname(directory), file)}:${line}: ${reason}`)
    findings++
  }
  const files = []
  for (const name of ['workflows', 'actions']) {
    const path = join(directory, name)
    try {
      lstatSync(path)
    } catch (error) {
      if (error.code === 'ENOENT') continue
      throw error
    }
    files.push(...workflowFiles(path, report))
  }
  let uses = 0
  for (const file of files.sort()) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    lines.forEach((line, index) => {
      const match = line.match(/^\s*(?:-\s*)?uses\s*:(.*)$/)
      if (!match) {
        // Ignore comments outside quoted strings; this is deliberately not a YAML parser.
        // Scalar text such as run: echo "uses: x" is conservatively reported too.
        const content = line.match(/^(?:"[^"\\]*(?:\\.[^"\\]*)*(?:"|$)|'[^']*(?:'|$)|(?!^#|(?<=\s)#).)*/)[0]
        if (/(?<![\w-])(?:uses|"uses"|'uses')\s*:/.test(content)) {
          report(file, index + 1, 'unsupported uses form; write it as a plain "uses:" key')
        }
        return
      }
      uses++
      const reason = checkValue(match[1].trim())
      if (reason) report(file, index + 1, reason)
    })
  }
  if (findings) process.exitCode = 1
  else console.log(`check-action-pins: ok (${uses} uses in ${files.length} files)`)
}

try {
  main()
} catch (error) {
  console.error(`check-action-pins: ${error.message}`)
  process.exitCode = 2
}
