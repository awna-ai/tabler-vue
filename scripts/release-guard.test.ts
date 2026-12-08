import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { greenProblems, npmProblems, tagProblems } from './release-guard.ts'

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

const first = 'a'.repeat(40)
const second = 'b'.repeat(40)
const greenRef = `${first}\trefs/green/main\n`
const frozenRef = `${second}\trefs/green/frozen\n`
const frozenProblem = 'releases are frozen at bbbbbbbbbbbb; fix main and wait for the next green'
const noAncestry = () => {
  assert.fail('ancestry must not be checked')
}

await test('frozen wins with or without a green ref', () => {
  for (const refs of [frozenRef, greenRef + frozenRef]) {
    assert.deepEqual(greenProblems(second, refs, noAncestry), [frozenProblem])
  }
})
await test('requires a green ref', () => {
  assert.deepEqual(greenProblems(first, '', noAncestry), ['nothing on main has passed the full check yet'])
})
await test('rejects a commit that is not an ancestor of green', () => {
  assert.deepEqual(
    greenProblems(second, greenRef, () => false),
    ['bbbbbbbbbbbb has not passed the full check on main yet (green is aaaaaaaaaaaa)'],
  )
})
await test('accepts an ancestor of green in the correct direction', () => {
  assert.deepEqual(
    greenProblems(second, greenRef, (ancestor, descendant) => {
      assert.equal(ancestor, second)
      assert.equal(descendant, first)
      return true
    }),
    [],
  )
})
await test('accepts the green commit without an ancestry check', () => {
  assert.deepEqual(greenProblems(first, greenRef, noAncestry), [])
})
await test('accepts 64-hex object ids', () => {
  const oid = 'c'.repeat(64)
  assert.deepEqual(greenProblems(oid, `${oid}\trefs/green/main\n`, noAncestry), [])
})
for (const malformed of [
  'not-an-oid\trefs/green/main\n',
  `${first} refs/green/main\n`,
  `${first}\trefs/green/main\textra\n`,
  `${first}\t\n`,
  `${'a'.repeat(41)}\trefs/green/main\n`,
  `${'g'.repeat(40)}\trefs/green/main\n`,
]) {
  await test(`rejects malformed green refs ${JSON.stringify(malformed)}`, () => {
    for (const refs of [malformed, frozenRef + malformed]) {
      assert.deepEqual(greenProblems(first, refs, noAncestry), ['could not read the green refs'])
    }
  })
}

await test('green CLI gates releases against local remote refs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'release-green-'))
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Test Author',
    GIT_AUTHOR_EMAIL: 'test@example.invalid',
    GIT_COMMITTER_NAME: 'Test Author',
    GIT_COMMITTER_EMAIL: 'test@example.invalid',
  }
  const origin = join(dir, 'origin.git')
  const clone = join(dir, 'clone')
  const script = fileURLToPath(new URL('./release-guard.ts', import.meta.url))
  const git = (cwd: string, ...args: string[]) => {
    const result = spawnSync('git', args, { cwd, env, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim()
  }
  const cli = (commit: string, status: number, error = '', green = '') => {
    const result = spawnSync(process.execPath, [script, 'green', commit], {
      cwd: clone,
      env,
      encoding: 'utf8',
    })
    assert.equal(result.status, status, result.stderr)
    assert.equal(result.stderr, error ? `${error}\n` : '')
    assert.equal(
      result.stdout,
      status === 0 ? `${commit.slice(0, 12)} passed the full check (green is ${green.slice(0, 12)})\n` : '',
    )
  }
  try {
    git(dir, 'init', '--bare', '--initial-branch=main', origin)
    git(dir, 'clone', origin, clone)
    git(clone, 'commit', '--allow-empty', '-m', 'First commit.')
    const firstCommit = git(clone, 'rev-parse', 'HEAD')
    git(clone, 'commit', '--allow-empty', '-m', 'Second commit.')
    const secondCommit = git(clone, 'rev-parse', 'HEAD')
    git(clone, 'push', 'origin', 'main', `${firstCommit}:refs/green/main`)
    cli(firstCommit, 0, '', firstCommit)
    cli(
      secondCommit,
      1,
      `release blocked: ${secondCommit.slice(0, 12)} has not passed the full check on main yet (green is ${firstCommit.slice(0, 12)})`,
    )
    const remoteCommit = git(
      origin,
      'commit-tree',
      `${firstCommit}^{tree}`,
      '-p',
      secondCommit,
      '-m',
      'Remote commit.',
    )
    git(origin, 'update-ref', 'refs/green/main', remoteCommit)
    cli(firstCommit, 0, '', remoteCommit)
    cli(secondCommit, 0, '', remoteCommit)
    git(clone, 'push', 'origin', `${secondCommit}:refs/green/frozen`)
    cli(
      firstCommit,
      1,
      `release blocked: releases are frozen at ${secondCommit.slice(0, 12)}; fix main and wait for the next green`,
    )
    git(clone, 'push', 'origin', ':refs/green/main', ':refs/green/frozen')
    cli(firstCommit, 1, 'release blocked: nothing on main has passed the full check yet')
    const blob = spawnSync('git', ['hash-object', '-w', '--stdin'], {
      cwd: origin,
      env,
      input: 'not a commit\n',
      encoding: 'utf8',
    })
    assert.equal(blob.status, 0, blob.stderr)
    git(origin, 'update-ref', 'refs/green/main', blob.stdout.trim())
    cli(firstCommit, 1, 'release blocked: could not fetch the green commit')
    cli('--help', 2, 'usage: node scripts/release-guard.ts tag <tag> | npm <version> | green <commit>')
    git(clone, 'remote', 'set-url', 'origin', join(dir, 'missing.git'))
    cli(firstCommit, 1, 'release blocked: could not read the green refs')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
