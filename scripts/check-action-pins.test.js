import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const checker = join(import.meta.dirname, 'check-action-pins.js')
const sha = 'a'.repeat(40)

function fixture(t, content, file = 'workflows/ci.yml') {
  const root = mkdtempSync(join(tmpdir(), 'action-pins-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const path = join(root, file)
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, content)
  return root
}

function run(...args) {
  return spawnSync(process.execPath, [checker, ...args], { encoding: 'utf8', cwd: tmpdir() })
}

test('accepts SHA pins, local paths and docker digests, including quotes and nested actions', (t) => {
  const root = fixture(t, `steps:\n  - uses: owner/repo@${sha} # v1.2.3\n  - uses: './local' # local\n`)
  mkdirSync(join(root, 'actions/nested'), { recursive: true })
  writeFileSync(
    join(root, 'actions/nested/action.yaml'),
    `steps:\n  - uses: "docker://image@sha256:${'b'.repeat(64)}"\n  - uses: 'owner/repo/path@${sha}' # v2\n`,
  )
  const result = run(root)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /check-action-pins: ok \(4 uses in 2 files\)/)
})

for (const [name, value] of [
  ['tag', 'owner/repo@v4'],
  ['branch', 'owner/repo@main'],
  ['short SHA', 'owner/repo@abcdef0 # v4'],
  ['uppercase SHA', `owner/repo@${'A'.repeat(40)} # v4`],
  ['missing comment', `owner/repo@${sha}`],
  ['quoted tag', '"owner/repo@v4" # v4'],
  ['empty value', ''],
  ['unclosed quote', `"owner/repo@${sha} # v4`],
  ['block scalar', '|'],
  ['empty comment', `owner/repo@${sha} #`],
]) {
  test(`rejects ${name} with the source line`, (t) => {
    const result = run(fixture(t, `steps:\n  - name: Check\n  - uses: ${value}\n`))
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stdout, /check-action-pins: .*workflows[/\\]ci.yml:3: /)
    assert.doesNotMatch(result.stdout, /: ok/)
  })
}

test('checks job-level reusable workflows', (t) => {
  const result = run(fixture(t, 'jobs:\n  check:\n    uses: owner/repo/.github/workflows/ci.yml@v1\n'))
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /ci.yml:3: /)
})

test('reports every finding and ignores comments and non-YAML files', (t) => {
  const root = fixture(t, '# uses: owner/repo@v1\n- uses: owner/repo@v1\n- uses: owner/repo@main\n')
  writeFileSync(join(root, 'workflows/readme.md'), 'uses: owner/repo@v1\n')
  const result = run(root)
  assert.equal(result.status, 1)
  assert.equal(result.stdout.trim().split('\n').length, 2)
  assert.match(result.stdout, /ci.yml:2: /)
  assert.match(result.stdout, /ci.yml:3: /)
})

test('an existing directory without workflows is clean', (t) => {
  const root = fixture(t, '', 'readme.md')
  const result = run(root)
  assert.equal(result.status, 0)
  assert.match(result.stdout, /ok \(0 uses in 0 files\)/)
})

test('the default directory is relative to the script, not the caller', () => {
  const result = run()
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /check-action-pins: ok/)
})

test('usage and read errors exit 2', (t) => {
  const root = fixture(t, '')
  for (const args of [[root, root], [join(root, 'missing')], [join(root, 'workflows/ci.yml')]]) {
    const result = run(...args)
    assert.equal(result.status, 2)
    assert.match(result.stderr, /check-action-pins:/)
  }
})

for (const content of [
  '- { name: x, uses: actions/checkout@v4 }',
  "- { name: Don't cache, uses: actions/cache@v4 }",
  '- { name: a#b, uses: actions/cache@v4 }',
  '- { name: "a # b", uses: x@v4 }',
  `- { uses: actions/checkout@${sha} } # v4`,
  '  "uses": actions/checkout@v4',
  "  'uses': actions/checkout@v4",
  'run: echo "uses: x"',
]) {
  test(`rejects unsupported form: ${content}`, (t) => {
    const result = run(fixture(t, `${content}\n`))
    assert.equal(result.status, 1)
    assert.match(result.stdout, /unsupported uses form; write it as a plain "uses:" key/)
  })
}

test('ignores inline comments containing uses keys', (t) => {
  const result = run(fixture(t, 'name: x # uses: actions/checkout@v4\n- run: echo hi # uses: nothing\n'))
  assert.equal(result.status, 0)
})

for (const comment of ['main', 'TODO']) {
  test(`rejects a non-version release comment: ${comment}`, (t) => {
    const result = run(fixture(t, `uses: owner/repo@${sha} # ${comment}\n`))
    assert.equal(result.status, 1)
    assert.match(result.stdout, /release comment must name a version tag/)
  })
}

test('accepts a release version without v and plain uses without a step dash', (t) => {
  const result = run(fixture(t, `  uses: owner/repo@${sha} # 6.1.1\n`))
  assert.equal(result.status, 0)
})

test('accepts extra whitespace before a release version', (t) => {
  const result = run(fixture(t, `uses: owner/repo@${sha} #  v4\n`))
  assert.equal(result.status, 0)
})

for (const value of ['./../outside', './local/../outside', './local/..', `owner/repo/../x@${sha} # v4`]) {
  test(`rejects local parent traversal: ${value}`, (t) => {
    const result = run(fixture(t, `uses: ${value}\n`))
    assert.equal(result.status, 1)
    assert.match(result.stdout, /local path must not contain a \.\. segment/)
  })
}

for (const base of ['workflows', 'actions']) {
  for (const kind of ['file', 'directory', 'dangling', 'root']) {
    test(`reports ${kind} symlinks in ${base}`, (t) => {
      const root = fixture(t, '', 'readme.md')
      const target = join(root, 'target')
      if (kind === 'file') writeFileSync(target, `uses: owner/repo@${sha} # v1\n`)
      if (kind === 'directory' || kind === 'root') mkdirSync(target)
      const link = kind === 'root' ? join(root, base) : join(root, base, 'linked.yml')
      mkdirSync(join(link, '..'), { recursive: true })
      symlinkSync(target, link)
      const result = run(root)
      assert.equal(result.status, 1, result.stderr)
      assert.match(result.stdout, /symlinked workflow path is not checked/)
    })
  }
}

test('reports paths relative to the repository parent of the checked directory', (t) => {
  const root = fixture(t, '', 'readme.md')
  mkdirSync(join(root, '.github/workflows'), { recursive: true })
  writeFileSync(join(root, '.github/workflows/ci.yml'), 'uses: owner/repo@v4\n')
  const result = run(join(root, '.github'))
  assert.equal(result.status, 1)
  assert.match(result.stdout, /check-action-pins: \.github[/\\]workflows[/\\]ci.yml:1: /)
})
