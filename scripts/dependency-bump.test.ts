import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import * as dependencyBump from './dependency-bump.ts'
import { classifyDependencyRange } from './dependency-bump.ts'

const manifest = 'packages/widget-kit/package.json'
const before = JSON.stringify({
  name: 'widget-kit',
  version: '1.0.0',
  devDependencies: { 'left-pad-ish': '3.4.1' },
})
const after = before.replace('3.4.1', '3.4.2')
const modified = (path: string) => ({ path, status: 'M', oldMode: '100644', newMode: '100644' })
const bump = {
  changes: [modified(manifest), modified('pnpm-lock.yaml')],
  manifests: [{ path: manifest, before, after }],
  lockfile: {
    before: "'@tabler/core@1.7.5(left-pad-ish@3.4.1)':",
    after: "'@tabler/core@1.7.5(left-pad-ish@3.4.2)':",
  },
}

await test('a devDependency bump with only a lockfile peer suffix change is exempt', () => {
  assert.deepEqual(classifyDependencyRange(bump), { exempt: true })
})

for (const path of ['package.json', 'docs/package.json']) {
  await test(`${path} devDependencies alone are exempt`, () => {
    assert.deepEqual(
      classifyDependencyRange({
        changes: [modified(path)],
        manifests: [{ path, before, after }],
        lockfile: null,
      }),
      { exempt: true },
    )
  })
}

await test('lockfile-only changes preserve the de-duplicated sorted core version set', () => {
  assert.deepEqual(
    classifyDependencyRange({
      changes: [modified('pnpm-lock.yaml')],
      manifests: [],
      lockfile: {
        before: '@tabler/core@1.7.5 @tabler/core@1.8.0-beta.1+build @tabler/core@1.7.5(peer@1)',
        after: '@tabler/core@1.8.0-beta.1+build(peer@2) @tabler/core@1.7.5',
      },
    }),
    { exempt: true },
  )
})

await test('an empty range is not exempt', () => {
  assert.deepEqual(classifyDependencyRange({ changes: [], manifests: [], lockfile: null }), {
    exempt: false,
    reason: 'Rule 1: no changes.',
  })
})

for (const path of [
  '.github/workflows/ci.yml',
  'packages/widget-kit/src/x.ts',
  'packages/a/b/package.json',
  '.changeset/x.md',
]) {
  await test(`rejects path ${path}`, () => {
    assert.deepEqual(classifyDependencyRange({ ...bump, changes: [modified(path)] }), {
      exempt: false,
      reason: `Rule 2: ${path} is not the lockfile or a workspace manifest.`,
    })
  })
}

for (const status of ['A', 'D', 'R', 'T']) {
  await test(`rejects manifest status ${status}`, () => {
    assert.deepEqual(classifyDependencyRange({ ...bump, changes: [{ ...modified(manifest), status }] }), {
      exempt: false,
      reason: `Rule 3: disallowed change at ${manifest}.`,
    })
  })
}

for (const modes of [
  { oldMode: '100644', newMode: '100755' },
  { oldMode: '100755', newMode: '100644' },
  { oldMode: '120000', newMode: '120000' },
]) {
  await test(`rejects modes ${modes.oldMode} to ${modes.newMode}`, () => {
    assert.deepEqual(classifyDependencyRange({ ...bump, changes: [{ ...modified(manifest), ...modes }] }), {
      exempt: false,
      reason: `Rule 3: disallowed mode at ${manifest}.`,
    })
  })
}

for (const invalid of [
  '{',
  '[]',
  'null',
  '1',
  '{"devDependencies":[]}',
  '{"devDependencies":null}',
  '{"devDependencies":"x"}',
]) {
  for (const side of ['before', 'after']) {
    await test(`rejects invalid JSON object ${invalid} on ${side}`, () => {
      assert.deepEqual(
        classifyDependencyRange({ ...bump, manifests: [{ path: manifest, before, after, [side]: invalid }] }),
        { exempt: false, reason: `Rule 4: invalid JSON at ${manifest}.` },
      )
    })
  }
}

for (const [name, beforeText, afterText] of [
  ['dependencies', '{"dependencies":{"x":"1"}}', '{"dependencies":{"x":"2"}}'],
  ['peerDependencies', '{"peerDependencies":{"x":"1"}}', '{"peerDependencies":{"x":"2"}}'],
  ['optionalDependencies', '{"optionalDependencies":{"x":"1"}}', '{"optionalDependencies":{"x":"2"}}'],
  ['version', '{"version":"1.0.0"}', '{"version":"1.0.1"}'],
  ['scripts', '{"scripts":{"build":"one"}}', '{"scripts":{"build":"two"}}'],
  ['key order', '{"name":"widget-kit","version":"1.0.0"}', '{"version":"1.0.0","name":"widget-kit"}'],
] as const) {
  await test(`rejects changed ${name} outside devDependencies`, () => {
    assert.deepEqual(
      classifyDependencyRange({
        ...bump,
        manifests: [{ path: manifest, before: beforeText, after: afterText }],
      }),
      { exempt: false, reason: `Rule 4: fields other than devDependencies changed at ${manifest}.` },
    )
  })
}

for (const [beforeText, afterText] of [
  ['{"devDependencies":{"@tabler/core":"^1.7.5"}}', '{"devDependencies":{"@tabler/core":"^1.7.6"}}'],
  ['{}', '{"devDependencies":{"@tabler/core":"^1.7.5"}}'],
  ['{"devDependencies":{"@tabler/core":"^1.7.5"}}', '{}'],
  ['{"devDependencies":{"@tabler/core":1}}', '{"devDependencies":{"@tabler/core":1}}'],
] as const) {
  await test(`rejects changed or non-string core devDependency: ${beforeText} to ${afterText}`, () => {
    assert.deepEqual(
      classifyDependencyRange({
        ...bump,
        manifests: [{ path: manifest, before: beforeText, after: afterText }],
      }),
      { exempt: false, reason: `Rule 5: @tabler/core changed at ${manifest}.` },
    )
  })
}

await test('adding or removing other devDependencies and moving their key is exempt', () => {
  assert.deepEqual(
    classifyDependencyRange({
      ...bump,
      manifests: [
        {
          path: manifest,
          before: '{"name":"widget-kit","devDependencies":{}}',
          after: '{"devDependencies":{"x":"1"},"name":"widget-kit"}',
        },
      ],
    }),
    { exempt: true },
  )
})

await test('unchanged core devDependency is exempt', () => {
  assert.deepEqual(
    classifyDependencyRange({
      ...bump,
      manifests: [
        {
          path: manifest,
          before: '{"devDependencies":{"@tabler/core":"^1.7.5","x":"1"}}',
          after: '{"devDependencies":{"@tabler/core":"^1.7.5","x":"2"}}',
        },
      ],
    }),
    { exempt: true },
  )
})

await test('a changed core resolution without a manifest change is not exempt', () => {
  assert.deepEqual(
    classifyDependencyRange({
      changes: [modified('pnpm-lock.yaml')],
      manifests: [],
      lockfile: { before: '@tabler/core@1.7.5', after: '@tabler/core@1.7.6' },
    }),
    { exempt: false, reason: "Rule 6: the lockfile's @tabler/core entries changed." },
  )
})

await test('rejects missing manifest text', () => {
  assert.deepEqual(classifyDependencyRange({ ...bump, manifests: [] }), {
    exempt: false,
    reason: `Rule 4: missing manifest at ${manifest}.`,
  })
})

await test('rejects missing lockfile text', () => {
  assert.deepEqual(classifyDependencyRange({ ...bump, lockfile: null }), {
    exempt: false,
    reason: 'Rule 6: missing lockfile text.',
  })
})

await test('path validation precedes status validation across the range', () => {
  assert.deepEqual(
    classifyDependencyRange({
      ...bump,
      changes: [{ ...modified(manifest), status: 'A' }, modified('source.js')],
    }),
    { exempt: false, reason: 'Rule 2: source.js is not the lockfile or a workspace manifest.' },
  )
})

await test('field validation precedes core validation across manifests', () => {
  const root = 'package.json'
  assert.deepEqual(
    classifyDependencyRange({
      changes: [modified(root), modified(manifest)],
      manifests: [
        { path: root, before: '{}', after: '{"devDependencies":{"@tabler/core":"1.7.5"}}' },
        { path: manifest, before: '{}', after: '{"version":"1.0.0"}' },
      ],
      lockfile: null,
    }),
    { exempt: false, reason: `Rule 4: fields other than devDependencies changed at ${manifest}.` },
  )
})

for (const scenario of [
  'two commits',
  'moved base',
  'merge head',
  'large lockfile',
  'core lockfile',
  'core with changeset',
  'core with source',
  'earlier source change',
  'no argument',
  'option base',
]) {
  await test(`CLI handles ${scenario}`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'dependency-bump-'))
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=Test Author', '-c', 'user.email=test@example.invalid', ...args], {
        cwd: dir,
        encoding: 'utf8',
        stdio: 'pipe',
      }).trim()
    const write = (path: string, text: string) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), text)
    }
    const commit = (message: string) => {
      git('add', '.')
      git('commit', '-m', message)
    }
    try {
      git('init', '-b', 'base')
      write(manifest, before)
      write(
        'pnpm-lock.yaml',
        bump.lockfile.before + (scenario === 'large lockfile' ? '\n#' + 'x'.repeat(1100000) : ''),
      )
      write('packages/widget-kit/src/x.ts', 'export const value = 1')
      commit('Add package')
      git('checkout', '-b', 'bump')
      if (scenario === 'earlier source change') {
        write('packages/widget-kit/src/x.ts', 'export const value = 2')
        commit('Update source')
      }
      if (!scenario.startsWith('core')) write(manifest, after)
      if (!scenario.startsWith('core')) commit('Update development dependency')
      write('pnpm-lock.yaml', scenario.startsWith('core') ? '@tabler/core@1.7.6' : bump.lockfile.after)
      if (scenario === 'core with changeset') write('.changeset/x.md', '---\n---\n')
      if (scenario === 'core with source') write('packages/widget-kit/src/x.ts', 'export const value = 3')
      commit('Update lockfile')
      if (scenario === 'moved base' || scenario === 'merge head') {
        git('checkout', 'base')
        write('packages/widget-kit/src/x.ts', 'export const value = 2')
        commit('Update source on base')
        git('checkout', 'bump')
        if (scenario === 'merge head') {
          git('checkout', '-b', 'merge-result', 'base')
          git('merge', '--no-ff', 'bump', '-m', 'Merge development bump')
        }
      }
      const args = scenario === 'no argument' ? [] : [scenario === 'option base' ? '--output=x' : 'base']
      const result = spawnSync(process.execPath, [join(import.meta.dirname, 'dependency-bump.ts'), ...args], {
        cwd: dir,
        encoding: 'utf8',
      })
      assert.equal(
        result.status,
        scenario === 'no argument' || scenario === 'option base'
          ? 2
          : scenario.startsWith('core')
            ? scenario === 'core with changeset'
              ? 1
              : 3
            : scenario === 'earlier source change'
              ? 1
              : 0,
        result.stderr,
      )
      if (scenario === 'no argument') {
        assert.equal(result.stderr.trim(), 'dependency-bump: usage: node scripts/dependency-bump.ts <base>')
      } else if (scenario === 'option base') {
        assert.match(result.stderr, /^dependency-bump: /)
        assert.equal(existsSync(join(dir, 'x')), false)
      } else {
        assert.equal(
          result.stdout.trim(),
          scenario.startsWith('core')
            ? `dependency-bump: ${scenario === 'core with changeset' ? 'no' : 'core'}: Rule 6: the lockfile's @tabler/core entries changed.`
            : scenario === 'earlier source change'
              ? 'dependency-bump: no: Rule 2: packages/widget-kit/src/x.ts is not the lockfile or a workspace manifest.'
              : 'dependency-bump: yes',
        )
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}

const coreFixture = `lockfileVersion: '9.0'
importers:
  packages/widget-kit:
    devDependencies:
      '@tabler/core':
        specifier: ^1.7.5
        version: 1.7.5(left-pad-ish@3.4.1)
packages:
  '@tabler/core@1.7.5':
    resolution: {integrity: sha512-original}
snapshots:
  '@tabler/core@1.7.5(left-pad-ish@3.4.1)':
    optionalDependencies:
      left-pad-ish: 3.4.1
---
importers:
  docs:
    devDependencies:
      tabler-core-min:
        specifier: npm:@tabler/core@1.6.0
        version: '@tabler/core@1.6.0(left-pad-ish@3.4.1)'
packages:
  '@tabler/core@1.6.0':
    resolution: {integrity: sha512-minimum}
snapshots:
  '@tabler/core@1.6.0(left-pad-ish@3.4.1)': {}
`
for (const [name, after, changed] of [
  ['peer only', coreFixture.replaceAll('3.4.1', '3.4.2'), false],
  ['importer selection', coreFixture.replace('version: 1.7.5(', 'version: 1.6.0('), true],
  ['integrity', coreFixture.replace('sha512-original', 'sha512-changed'), true],
  [
    'tarball',
    coreFixture.replace('    resolution:', '    tarball: https://example.invalid/core.tgz\n    resolution:'),
    true,
  ],
  ['version', coreFixture.replaceAll('1.7.5', '1.7.6'), true],
  ['second document', coreFixture.replace('sha512-minimum', 'sha512-changed'), true],
] as const) {
  await test(`whole lockfile signal: ${name}`, () => {
    assert.deepEqual(
      classifyDependencyRange({
        changes: [modified('pnpm-lock.yaml')],
        manifests: [],
        lockfile: { before: coreFixture, after },
      }),
      changed
        ? { exempt: false, reason: "Rule 6: the lockfile's @tabler/core entries changed." }
        : { exempt: true },
    )
  })
}
const patchedFixture = coreFixture.replace('version: 1.7.5(', 'version: 1.7.5(patch_hash=abc123)(')
for (const [name, before, after] of [
  ['added importer patch', coreFixture, patchedFixture],
  ['changed importer patch hash', patchedFixture, patchedFixture.replace('abc123', 'def456')],
  ['inline patch entry', coreFixture, coreFixture + "patchedDependencies:\n  '@tabler/core@1.7.5': abc123\n"],
  [
    'block patch entry',
    coreFixture,
    coreFixture +
      'patchedDependencies:\n  "@tabler/core@1.7.5":\n    hash: abc123\n    path: patches/core.patch\n',
  ],
] as const) {
  await test(`patch lockfile signal: ${name}`, () => {
    assert.notDeepEqual(dependencyBump.coreLockSignal(before), dependencyBump.coreLockSignal(after))
    assert.deepEqual(
      classifyDependencyRange({
        changes: [modified('pnpm-lock.yaml')],
        manifests: [],
        lockfile: { before, after },
      }),
      { exempt: false, reason: "Rule 6: the lockfile's @tabler/core entries changed." },
    )
  })
}

await test('patch lockfile signal preserves every patch group and drops balanced peer groups', () => {
  const fixture = coreFixture.replace(
    'version: 1.7.5(left-pad-ish@3.4.1)',
    'version: 1.7.5(patch_hash=abc123)(left-pad-ish@3.4.1(vue@3.5.0))(patch_hash=def456)',
  )
  assert.ok(
    dependencyBump
      .coreLockSignal(fixture)
      .includes('importer:packages/widget-kit:@tabler/core:1.7.5(patch_hash=abc123)(patch_hash=def456)'),
  )
  assert.deepEqual(
    dependencyBump.coreLockSignal(fixture),
    dependencyBump.coreLockSignal(fixture.replace('vue@3.5.0', 'vue@3.5.1')),
  )
})

await test('nested peer-only changes remain exempt', () => {
  const before = coreFixture.replace('version: 1.7.5(', 'version: 1.7.5(left-pad-ish@3.4.1(vue@3.5.0))(')
  const after = before.replace('vue@3.5.0', 'vue@3.5.1')
  assert.deepEqual(dependencyBump.coreLockSignal(before), dependencyBump.coreLockSignal(after))
  assert.deepEqual(
    classifyDependencyRange({
      changes: [modified('pnpm-lock.yaml')],
      manifests: [],
      lockfile: { before, after },
    }),
    { exempt: true },
  )
})

const coreManifestInput = {
  changes: [modified(manifest)],
  manifests: [{ path: manifest, before: '{}', after: '{"devDependencies":{"@tabler/core":"1.7.6"}}' }],
  lockfile: null,
}
for (const [name, input, expected] of [
  ['manifest', coreManifestInput, `Rule 5: @tabler/core changed at ${manifest}.`],
  [
    'source alongside manifest',
    { ...coreManifestInput, changes: [...coreManifestInput.changes, modified('source.ts')] },
    `Rule 5: @tabler/core changed at ${manifest}.`,
  ],
  ['added manifest', { ...coreManifestInput, changes: [{ ...modified(manifest), status: 'A' }] }, null],
  [
    'invalid manifest',
    { ...coreManifestInput, manifests: [{ path: manifest, before: '{', after: '{}' }] },
    null,
  ],
  [
    'lockfile',
    {
      changes: [modified('pnpm-lock.yaml')],
      manifests: [],
      lockfile: { before: coreFixture, after: coreFixture.replaceAll('1.7.5', '1.7.6') },
    },
    "Rule 6: the lockfile's @tabler/core entries changed.",
  ],
  [
    'source alongside lockfile',
    {
      changes: [modified('pnpm-lock.yaml'), modified('source.ts')],
      manifests: [],
      lockfile: { before: coreFixture, after: coreFixture.replaceAll('1.7.5', '1.7.6') },
    },
    "Rule 6: the lockfile's @tabler/core entries changed.",
  ],
] as const) {
  await test(`coreChange: ${name}`, () => {
    assert.equal(
      dependencyBump.coreChange({ ...input, changes: [...input.changes], manifests: [...input.manifests] }),
      expected,
    )
  })
}
await test('coreLockSignal stops at a long whitespace line within two seconds', (t) => {
  const fixture = [
    'packages:',
    "  '@tabler/core@1.7.5':",
    ' '.repeat(60_000),
    '    resolution: {integrity: sha512-original}',
  ].join('\n')
  const start = performance.now()
  const signal = dependencyBump.coreLockSignal(fixture)
  const elapsed = performance.now() - start
  t.diagnostic(`coreLockSignal elapsed: ${elapsed.toFixed(3)} ms`)
  assert.deepEqual(signal, ["package:  '@tabler/core@1.7.5':", 'version:1.7.5'])
  assert.ok(elapsed < 2_000, `coreLockSignal took ${elapsed.toFixed(3)} ms`)
})

await test('coreLockSignal reads importers, aliases and complete packages across documents', () => {
  assert.deepEqual(dependencyBump.coreLockSignal(coreFixture), [
    'importer:docs:tabler-core-min:@tabler/core@1.6.0',
    'importer:packages/widget-kit:@tabler/core:1.7.5',
    "package:  '@tabler/core@1.6.0':\n    resolution: {integrity: sha512-minimum}",
    "package:  '@tabler/core@1.7.5':\n    resolution: {integrity: sha512-original}",
    'version:1.6.0',
    'version:1.7.5',
  ])
})
