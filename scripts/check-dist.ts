// Checks the built package for the rules that come with Tabler's bundled widget code (ADR-002): no package-store
// paths in `dist`, no declaration that names Tabler's source, and Tabler's and Bootstrap's MIT notices shipped.
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The notices file, beside `package.json`, that `files` publishes. */
export const noticesFile = 'THIRD-PARTY-NOTICES.md'
const permission = 'Permission is hereby granted'
const noticeMarks = ['The Tabler Authors', 'The Bootstrap Authors', permission]

async function files(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true })
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
}

/** Every rule the built package breaks, one line each, empty when it passes. */
export async function distProblems(packageDir: string): Promise<string[]> {
  const dist = join(packageDir, 'dist')
  const problems: string[] = []
  const name = (path: string) => relative(packageDir, path).split(sep).join('/')
  if (existsSync(join(dist, 'node_modules'))) {
    problems.push('dist/node_modules: bundled sources must be renamed out of the package store')
  }
  for (const path of (await files(dist)).sort()) {
    const text = await readFile(path, 'utf8')
    // The bundler marks each module with its source path; a store path depends on the build machine's install.
    if (!`/${name(path)}`.includes('/node_modules/') && text.includes('node_modules/')) {
      problems.push(`${name(path)}: names a node_modules path; strip it at the build`)
    }
    if (path.endsWith('.d.ts') && text.includes('@tabler/core/js/src')) {
      problems.push(`${name(path)}: names @tabler/core/js/src; declare the type in tabler-vue`)
    }
  }
  if (existsSync(join(dist, 'vendor'))) {
    const noticesPath = join(packageDir, noticesFile)
    if (!existsSync(noticesPath)) {
      problems.push(`${noticesFile}: missing; vendored widget code needs its notices`)
    } else {
      const text = await readFile(noticesPath, 'utf8')
      for (const mark of noticeMarks)
        if (!text.includes(mark)) problems.push(`${noticesFile}: missing "${mark}"`)
      if (text.includes(permission) && text.split(permission).length - 1 < 2) {
        problems.push(`${noticesFile}: needs the MIT permission text once for each of the two notices`)
      }
      const manifest = JSON.parse(await readFile(join(packageDir, 'package.json'), 'utf8')) as {
        files?: unknown
      }
      if (!Array.isArray(manifest.files) || !manifest.files.includes(noticesFile)) {
        problems.push(`package.json: "files" must list ${noticesFile}`)
      }
    }
  }
  return problems
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = await distProblems(fileURLToPath(new URL('../packages/tabler-vue/', import.meta.url)))
  for (const problem of problems) console.error(problem)
  process.exitCode = problems.length === 0 ? 0 : 1
}
