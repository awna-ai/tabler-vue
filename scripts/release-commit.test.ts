import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { classifyRange } from './release-commit.ts'

const manifest = 'packages/widget-kit/package.json'
const deleted = { status: 'D', path: '.changeset/bright-birds.md' }
const packageJson = {
  path: manifest,
  before: '{"name":"widget-kit","version":"0.0.0","private":false}',
  after: '{"name":"widget-kit","version":"0.1.0","private":false}',
}
const release = {
  head: [
    deleted,
    { status: 'D', path: '.changeset/calm-clouds.md' },
    { status: 'M', path: manifest },
    { status: 'A', path: 'packages/widget-kit/CHANGELOG.md' },
  ],
  earlier: [] as string[],
  packageJsons: [packageJson],
}

await test('a version commit consumes changesets and adds a changelog', () => {
  assert.deepEqual(classifyRange(release), { release: true })
})

await test('earlier script and root changes are allowed', () => {
  assert.deepEqual(classifyRange({ ...release, earlier: ['scripts/x.ts', 'README.md'] }), {
    release: true,
  })
})

for (const [name, head, reason] of [
  ['no changeset deletion', release.head.slice(2), 'Rule 1: no changeset deleted in .changeset/.'],
  [
    'only README deleted',
    [{ status: 'D', path: '.changeset/README.md' }],
    'Rule 1: no changeset deleted in .changeset/README.md.',
  ],
  ...[
    { status: 'A', path: '.changeset/new.md' },
    { status: 'M', path: '.changeset/config.json' },
    { status: 'M', path: 'packages/widget-kit/src/x.ts' },
    { status: 'M', path: 'packages/a/b/package.json' },
    { status: 'D', path: '.changeset/README.md' },
    { status: 'R', path: manifest },
    { status: 'A', path: manifest },
    { status: 'D', path: 'packages/widget-kit/CHANGELOG.md' },
    { status: 'D', path: '.changeset/nested/old.md' },
  ].map(
    (entry) =>
      [entry.path + entry.status, [deleted, entry], `Rule 2: disallowed change at ${entry.path}.`] as const,
  ),
] as const) {
  await test(`rejects ${name}`, () => {
    assert.deepEqual(classifyRange({ ...release, head: [...head] }), { release: false, reason })
  })
}

for (const [name, after, reason] of [
  ['unchanged version', packageJson.before, `Rule 3: version must change at ${manifest}.`],
  [
    'another field changed',
    '{"name":"widget-kit","version":"0.1.0","private":true}',
    `Rule 3: fields other than version changed at ${manifest}.`,
  ],
  ['invalid JSON', '{', `Rule 3: invalid JSON at ${manifest}.`],
  [
    'non-string version',
    '{"name":"widget-kit","version":1,"private":false}',
    `Rule 3: version must change at ${manifest}.`,
  ],
] as const) {
  await test(`rejects ${name}`, () => {
    assert.deepEqual(classifyRange({ ...release, packageJsons: [{ ...packageJson, after }] }), {
      release: false,
      reason,
    })
  })
}

await test('compares values even when nested object key order changes', () => {
  assert.deepEqual(
    classifyRange({
      ...release,
      packageJsons: [
        {
          path: manifest,
          before: '{"version":"0.0.0","exports":{"a":1,"b":2}}',
          after: '{"exports":{"b":2,"a":1},"version":"0.1.0"}',
        },
      ],
    }),
    { release: true },
  )
})

await test('rejects a package change earlier in the range', () => {
  const path = 'packages/widget-kit/src/x.ts'
  assert.deepEqual(classifyRange({ ...release, earlier: [path] }), {
    release: false,
    reason: `Rule 4: earlier package change at ${path}.`,
  })
})

await test('CLI accepts a version commit and rejects one that also changes source', () => {
  for (const sourceChanged of [false, true]) {
    const dir = mkdtempSync(join(tmpdir(), 'release-commit-'))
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
    try {
      git('init')
      write(deleted.path, 'release notes')
      write(manifest, packageJson.before)
      git('add', '.')
      git('commit', '-m', 'Add package')
      const base = git('rev-parse', 'HEAD')
      unlinkSync(join(dir, deleted.path))
      write(manifest, packageJson.after)
      write('packages/widget-kit/CHANGELOG.md', '# 0.1.0')
      if (sourceChanged) write('packages/widget-kit/src/x.ts', 'export {}')
      git('add', '.')
      git('commit', '-m', 'Version package')
      const result = spawnSync(process.execPath, [join(import.meta.dirname, 'release-commit.ts'), base], {
        cwd: dir,
        encoding: 'utf8',
      })
      assert.equal(result.status, sourceChanged ? 1 : 0, result.stderr)
      assert.equal(
        result.stdout.trim(),
        sourceChanged
          ? 'release-commit: no: Rule 2: disallowed change at packages/widget-kit/src/x.ts.'
          : 'release-commit: yes',
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})
