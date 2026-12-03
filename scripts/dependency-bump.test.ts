import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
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
    { exempt: false, reason: "Rule 6: the lockfile's @tabler/core versions changed." },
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

for (const scenario of ['two commits', 'moved base', 'earlier source change', 'no argument', 'option base']) {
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
      write('pnpm-lock.yaml', bump.lockfile.before)
      write('packages/widget-kit/src/x.ts', 'export const value = 1')
      commit('Add package')
      git('checkout', '-b', 'bump')
      if (scenario === 'earlier source change') {
        write('packages/widget-kit/src/x.ts', 'export const value = 2')
        commit('Update source')
      }
      write(manifest, after)
      commit('Update development dependency')
      write('pnpm-lock.yaml', bump.lockfile.after)
      commit('Update lockfile')
      if (scenario === 'moved base') {
        git('checkout', 'base')
        write('packages/widget-kit/src/x.ts', 'export const value = 2')
        commit('Update source on base')
        git('checkout', 'bump')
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
          scenario === 'earlier source change'
            ? 'dependency-bump: no: Rule 2: packages/widget-kit/src/x.ts is not the lockfile or a workspace manifest.'
            : 'dependency-bump: yes',
        )
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}
