import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { npmProblems, tagProblems } from './release-guard.ts'

const manifest = {
  name: 'widget-kit',
  version: '1.0.0',
  repository: {
    type: 'git',
    url: 'git+https://github.com/awna-ai/tabler-vue.git',
    directory: 'packages/tabler-vue',
  },
  publishConfig: { access: 'public' },
}
const text = (fields = {}) => JSON.stringify({ ...manifest, ...fields })

await test('accepts a matching tag and public manifest', () => {
  assert.deepEqual(tagProblems('v1.0.0', text()), [])
  assert.deepEqual(tagProblems('v1.0.0', text({ private: false })), [])
})

await test('the real package manifest passes the release guard', () => {
  const manifestText = readFileSync(new URL('../packages/tabler-vue/package.json', import.meta.url), 'utf8')
  const { version } = JSON.parse(manifestText) as { version: string }
  assert.deepEqual(tagProblems(`v${version}`, manifestText), [])
})

for (const tag of ['v2.0.0', '1.0.0']) {
  await test(`rejects mismatched tag ${tag}`, () => {
    assert.deepEqual(tagProblems(tag, text()), [`tag ${tag} does not match version 1.0.0`])
  })
}
for (const version of ['1.0.0-beta.1', '01.2.3', '1.02.3', 1, null, undefined]) {
  await test(`rejects version ${String(version)}`, () => {
    assert.ok(
      tagProblems(`v${String(version)}`, text({ version })).includes(
        `version must be X.Y.Z, got ${String(version)}`,
      ),
    )
  })
}
for (const value of [true, null, 'false', 0]) {
  await test(`rejects private field ${JSON.stringify(value)}`, () => {
    assert.deepEqual(tagProblems('v1.0.0', text({ private: value })), ['package is private'])
  })
}
for (const [field, value] of [
  ['type', 'https'],
  ['url', 'git+https://github.com/example/tabler-vue.git'],
  ['url', `${manifest.repository.url}/`],
  ['directory', 'packages/widget-kit'],
] as const) {
  await test(`rejects repository.${field} ${value}`, () => {
    assert.deepEqual(
      tagProblems('v1.0.0', text({ repository: { ...manifest.repository, [field]: value } })),
      [`repository.${field} must be ${manifest.repository[field]}`],
    )
  })
}
for (const repository of [manifest.repository.url, null, undefined, []]) {
  await test(`rejects non-object repository ${JSON.stringify(repository)}`, () => {
    assert.deepEqual(tagProblems('v1.0.0', text({ repository })), [
      'repository.type must be git',
      `repository.url must be ${manifest.repository.url}`,
      'repository.directory must be packages/tabler-vue',
    ])
  })
}
await test('rejects missing public publish access', () => {
  assert.deepEqual(tagProblems('v1.0.0', text({ publishConfig: {} })), [
    'publishConfig.access must be public',
  ])
})
await test('rejects invalid JSON without throwing', () => {
  assert.deepEqual(tagProblems('v1.0.0', '{'), ['manifest must be valid JSON'])
})
await test('reports every broken manifest rule', () => {
  assert.deepEqual(
    tagProblems('wrong', text({ version: 'bad', private: true, repository: {}, publishConfig: {} })),
    [
      'version must be X.Y.Z, got bad',
      'tag wrong does not match version bad',
      'package is private',
      'repository.type must be git',
      `repository.url must be ${manifest.repository.url}`,
      'repository.directory must be packages/tabler-vue',
      'publishConfig.access must be public',
    ],
  )
})
for (const version of ['11.5.1', '11.12.1', '12.0.0']) {
  await test(`accepts npm ${version}`, () => {
    assert.deepEqual(npmProblems(version), [])
  })
}
for (const version of [
  '11.5.0',
  '10.99.99',
  '11.5',
  'abc',
  '11.5.1-pre',
  '01.2.3',
  '1.02.3',
  '011.5.1',
  '11.05.1',
]) {
  await test(`rejects npm ${version}`, () => {
    assert.deepEqual(npmProblems(version), [`npm 11.5.1 or newer is required, got ${version}`])
  })
}
await test('CLI resolves its manifest relative to the script and returns 0, 1 or 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'release-guard-'))
  try {
    mkdirSync(join(dir, 'scripts'))
    mkdirSync(join(dir, 'packages/tabler-vue'), { recursive: true })
    const script = join(dir, 'scripts/release-guard.ts')
    cpSync(fileURLToPath(new URL('./release-guard.ts', import.meta.url)), script)
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
    writeFileSync(join(dir, 'packages/tabler-vue/package.json'), text())
    for (const [args, status, error] of [
      [['tag', 'v1.0.0'], 0, ''],
      [['tag', 'wrong'], 1, 'tag wrong does not match version 1.0.0'],
      [['npm', '11.5.1'], 0, ''],
      [['npm', 'abc'], 1, 'npm 11.5.1 or newer is required, got abc'],
      [[], 2, 'usage:'],
      [['other', 'x'], 2, 'usage:'],
      [['tag'], 2, 'usage:'],
      [['npm', '11.5.1', 'extra'], 2, 'usage:'],
    ] as const) {
      const result = spawnSync(process.execPath, [script, ...args], { cwd: tmpdir(), encoding: 'utf8' })
      assert.equal(result.status, status, result.stderr)
      assert.equal(result.stdout, '')
      assert.ok(result.stderr.includes(error), result.stderr)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
