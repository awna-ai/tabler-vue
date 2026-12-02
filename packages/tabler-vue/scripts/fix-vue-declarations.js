import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { URL, fileURLToPath } from 'node:url'

const directory = resolve(process.argv[2] ?? fileURLToPath(new URL('../dist', import.meta.url)))

function rewriteDeclarations(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name)
    if (entry.isDirectory()) {
      rewriteDeclarations(file)
    } else if (entry.name.endsWith('.d.ts')) {
      const source = readFileSync(file, 'utf8')
      const rewritten = source.replace(
        /\b(from\s*|import\s*\(\s*)(['"])((?:\.\/|\.\.\/)[^'"\r\n]+\.vue)\2/g,
        (match, prefix, quote, specifier) => {
          for (const extension of ['.js', '.d.ts']) {
            const target = resolve(dirname(file), `${specifier}${extension}`)
            if (!statSync(target, { throwIfNoEntry: false })?.isFile()) {
              throw new Error(`${file}: missing declaration target ${specifier}${extension}`)
            }
          }
          return `${prefix}${quote}${specifier}.js${quote}`
        },
      )
      if (rewritten !== source) writeFileSync(file, rewritten)
    }
  }
}

try {
  rewriteDeclarations(directory)
} catch (error) {
  process.stderr.write(`${error.message}\n`)
  process.exitCode = 1
}
