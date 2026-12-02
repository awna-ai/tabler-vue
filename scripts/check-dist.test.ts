import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { distProblems, noticesFile } from './check-dist.ts'

const permission = 'Permission is hereby granted, free of charge, to any person obtaining a copy'
const notices = [
  'Copyright (c) 2018-2026 The Tabler Authors',
  permission,
  'Copyright (c) 2011-2025 The Bootstrap Authors',
  permission,
].join('\n')

async function packageDir(
  files: Record<string, string>,
  listed: string[] = ['dist', noticesFile],
): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'check-dist-'))
  await writeFile(join(dir, 'package.json'), JSON.stringify({ files: listed }))
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  return dir
}

const clean = {
  'dist/index.js': 'export {}',
  'dist/widgets/switch-icon.d.ts': 'export interface SwitchIconInstance {}',
  'dist/vendor/tabler-core/switch-icon.js': 'export default class {}',
  [noticesFile]: notices,
}

await test('a dist with vendored widget code, its notices and own declarations passes', async () => {
  const dir = await packageDir(clean)
  try {
    assert.deepEqual(await distProblems(dir), [])
  } finally {
    await rm(dir, { recursive: true })
  }
})

await test('a dist with no vendored code needs no notices', async () => {
  const dir = await packageDir({ 'dist/index.js': 'export {}' }, ['dist'])
  try {
    assert.deepEqual(await distProblems(dir), [])
  } finally {
    await rm(dir, { recursive: true })
  }
})

await test('reports a store path, a declaration naming upstream source, and missing or unlisted notices', async () => {
  const dir = await packageDir(
    {
      'dist/node_modules/.pnpm/x/node_modules/@tabler/core/js/src/switch-icon.js': '',
      'dist/widgets/datepicker.d.ts': 'Promise<typeof import("@tabler/core/js/src/datepicker").default>',
      'dist/vendor/tabler-core/switch-icon.js': '',
      [noticesFile]: 'Copyright (c) 2018-2026 The Tabler Authors',
    },
    ['dist'],
  )
  try {
    assert.deepEqual(await distProblems(dir), [
      'dist/node_modules: bundled sources must be renamed out of the package store',
      'dist/widgets/datepicker.d.ts: names @tabler/core/js/src; declare the type in tabler-vue',
      `${noticesFile}: missing "The Bootstrap Authors"`,
      `${noticesFile}: missing "Permission is hereby granted"`,
      `package.json: "files" must list ${noticesFile}`,
    ])
  } finally {
    await rm(dir, { recursive: true })
  }
})

await test('vendored code without a notices file is reported', async () => {
  const dir = await packageDir({ 'dist/vendor/tabler-core/clipboard.js': '' })
  try {
    assert.deepEqual(await distProblems(dir), [
      `${noticesFile}: missing; vendored widget code needs its notices`,
    ])
  } finally {
    await rm(dir, { recursive: true })
  }
})

await test('reports a package-store path written inside a built file, and one permission text for two notices', async () => {
  const dir = await packageDir({
    ...clean,
    'dist/vendor/tabler-core/clipboard.js':
      '// ../../node_modules/.pnpm/@tabler+core@1.7.5/node_modules/x.ts\nexport {}',
    [noticesFile]: notices.replace(permission, 'P'),
  })
  try {
    assert.deepEqual(await distProblems(dir), [
      'dist/vendor/tabler-core/clipboard.js: names a node_modules path; strip it at the build',
      `${noticesFile}: needs the MIT permission text once for each of the two notices`,
    ])
  } finally {
    await rm(dir, { recursive: true })
  }
})
