import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { commentBody, commentMarker, lockedCoreVersion, main, maxCommentChars } from './upstream-bump.ts'
import { newestSurfaceFile } from './upstream-coverage.ts'

const script = new URL('./upstream-bump.ts', import.meta.url).pathname

function lockfile(coreVersion: string, section = 'devDependencies'): string {
  return [
    "lockfileVersion: '9.0'",
    '',
    'importers:',
    '',
    '  .:',
    '    devDependencies:',
    '      tabler-core-min:',
    '        specifier: npm:@tabler/core@1.6.0',
    "        version: '@tabler/core@1.6.0(vanilla-calendar-pro@3.4.1)'",
    '',
    '  packages/tabler-vue:',
    `    ${section}:`,
    "      '@tabler/core':",
    '        specifier: ^1.7.5',
    `        version: ${coreVersion}`,
    '',
  ].join('\n')
}

function surfaceDocument(version: string, components: Record<string, string[]>) {
  return {
    schema: 2,
    version,
    source: `fixture ${version}`,
    colors: ['blue'],
    components: Object.fromEntries(
      Object.entries(components).map(([name, classes]) => [
        name,
        {
          title: name,
          source: 'fixture.scss',
          entries: classes.map((c) => ({ group: 'part', class: c, desc: `${c} fixture`, default: false })),
          classes,
          templates: [],
        },
      ]),
    ),
  }
}

await test('lockedCoreVersion reads the library importer and drops the peer suffix', () => {
  assert.equal(lockedCoreVersion('lock', lockfile("'1.7.5(vanilla-calendar-pro@3.4.1)'")), '1.7.5')
  assert.equal(lockedCoreVersion('lock', lockfile('1.6.1')), '1.6.1')
})

// pnpm 10 and later write the package manager's own lock as a first YAML document.
const packageManagerDocument = [
  '---',
  "lockfileVersion: '9.0'",
  '',
  'importers:',
  '',
  '  .:',
  '    configDependencies: {}',
  '    packageManagerDependencies:',
  '      pnpm:',
  '        specifier: 12.11.2',
  '        version: 12.11.2',
  '',
  '---',
  '',
].join('\n')

await test('lockedCoreVersion reads the project document of a two-document lockfile', () => {
  assert.equal(lockedCoreVersion('lock', packageManagerDocument + lockfile('1.7.5')), '1.7.5')
})

await test('lockedCoreVersion refuses a lockfile with two library documents', () => {
  assert.throws(
    () => lockedCoreVersion('lock', `${lockfile('1.7.5')}---\n${lockfile('1.7.6')}`),
    /lock: more than one document locks packages\/tabler-vue/,
  )
})

await test('lockedCoreVersion never reads the min alias in the root importer', () => {
  assert.throws(
    () => lockedCoreVersion('lock', lockfile('1.7.5', 'dependencies')),
    /lock: no @tabler\/core in packages\/tabler-vue devDependencies/,
  )
})

await test('lockedCoreVersion refuses a version that is not plain semver', () => {
  for (const bad of ["'1.7'", "'1.7.5-beta.1'", "'link:../core'", "'01.7.5'", "'1.7.5; rm -rf /'"]) {
    assert.throws(
      () => lockedCoreVersion('lock', lockfile(bad)),
      /lock: @tabler\/core version is not X\.Y\.Z/,
      bad,
    )
  }
})

await test('lockedCoreVersion refuses a file that is not a pnpm lockfile', () => {
  assert.throws(() => lockedCoreVersion('lock', 'a: [\n'), /lock: invalid YAML/)
  assert.throws(() => lockedCoreVersion('lock', '- 1\n- 2\n'), /lock: no @tabler\/core/)
  assert.throws(() => lockedCoreVersion('lock', 'importers: 3\n'), /lock: no @tabler\/core/)
})

await test('newestSurfaceFile with a ceiling picks the newest surface not above the base version', () => {
  const names = ['surface-1.6.0.json', 'surface-1.6.1.json', 'surface-1.10.0.json', 'README.md']
  assert.deepEqual(newestSurfaceFile(names, '1.6.0'), { file: 'surface-1.6.0.json', version: '1.6.0' })
  assert.deepEqual(newestSurfaceFile(names, '1.7.5'), { file: 'surface-1.6.1.json', version: '1.6.1' })
  assert.deepEqual(newestSurfaceFile(names, '1.10.0'), { file: 'surface-1.10.0.json', version: '1.10.0' })
  assert.deepEqual(newestSurfaceFile(names, '2.0.0'), { file: 'surface-1.10.0.json', version: '1.10.0' })
})

await test('newestSurfaceFile with a ceiling fails when no surface is at or below the base version', () => {
  assert.throws(
    () => newestSurfaceFile(['surface-1.6.0.json'], '1.5.9'),
    /upstream: no surface-X\.Y\.Z\.json at or below 1\.5\.9/,
  )
})

await test('commentBody starts with the marker and names the baseline and the class contract job', () => {
  const body = commentBody(
    '## Upstream surface: 1.6.0 → 1.6.1\n\nNo change.\n',
    'upstream/surface-1.6.0.json',
    '1.6.1',
  )
  assert.equal(
    body,
    [
      commentMarker,
      '## Upstream surface: 1.6.0 → 1.6.1',
      '',
      'No change.',
      '',
      'Compared with `upstream/surface-1.6.0.json`, the newest committed surface at or below the base branch. The `check (latest)` job runs the class contract on 1.6.1.',
      '',
    ].join('\n'),
  )
})

await test('commentBody cuts a long diff at a line end and stays under the cap', () => {
  const lines = Array.from({ length: 5000 }, (_, i) => `- added: \`class-${String(i).padStart(5, '0')}\``)
  const diff = ['## Upstream surface: 1.6.0 → 1.7.0', '', ...lines, ''].join('\n')
  const body = commentBody(diff, 'upstream/surface-1.6.0.json', '1.7.0', 2000)
  assert.ok(body.length <= 2000, String(body.length))
  assert.ok(body.startsWith(`${commentMarker}\n## Upstream surface: 1.6.0 → 1.7.0\n`))
  const kept = body.split('\n').filter((line) => line.startsWith('- added:'))
  assert.ok(kept.length > 10)
  for (const line of kept) assert.match(line, /^- added: `class-\d{5}`$/)
  assert.match(
    body,
    /\n_Truncated: the diff is longer than one comment\. Run `pnpm upstream:diff` on the two surfaces to read all of it\._\n/,
  )
  assert.match(body, /The `check \(latest\)` job runs the class contract on 1\.7\.0\.\n$/)
})

await test('commentBody keeps a diff that fits whole', () => {
  const diff = `x\n${'y'.repeat(100)}\n`
  const body = commentBody(diff, 'upstream/surface-1.6.0.json', '1.7.0')
  assert.ok(!body.includes('_Truncated'))
  assert.equal(maxCommentChars, 60000)
})

async function fixtureRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'upstream-bump-'))
  await mkdir(join(root, 'upstream'))
  await writeFile(
    join(root, 'upstream/surface-1.6.0.json'),
    JSON.stringify(surfaceDocument('1.6.0', { alpha: ['alpha'], beta: ['beta'] })),
  )
  await writeFile(
    join(root, 'upstream/surface-1.7.0.json'),
    JSON.stringify(surfaceDocument('1.7.0', { alpha: ['alpha'], beta: ['beta'] })),
  )
  await writeFile(
    join(root, 'new.json'),
    JSON.stringify(surfaceDocument('1.6.1', { alpha: ['alpha', 'alpha-x'] })),
  )
  await writeFile(join(root, 'base.yaml'), lockfile('1.6.0'))
  await writeFile(join(root, 'head.yaml'), lockfile("'1.6.1(vanilla-calendar-pro@3.4.1)'"))
  return root
}

await test('main versions prints both versions as output lines', async () => {
  const root = await fixtureRoot()
  try {
    assert.equal(
      await main(['versions', join(root, 'base.yaml'), join(root, 'head.yaml')], root),
      'base=1.6.0\nhead=1.6.1\n',
    )
  } finally {
    await rm(root, { recursive: true })
  }
})

await test('main comment diffs the baseline against the new surface', async () => {
  const root = await fixtureRoot()
  try {
    const body = await main(['comment', '1.6.0', join(root, 'new.json')], root)
    assert.ok(body.startsWith(`${commentMarker}\n## Upstream surface: 1.6.0 → 1.6.1\n`), body)
    assert.match(body, /- removed: `beta`/)
    assert.match(body, /- added: `alpha-x`/)
    assert.match(body, /Compared with `upstream\/surface-1\.6\.0\.json`/)
  } finally {
    await rm(root, { recursive: true })
  }
})

await test('main comment refuses a baseline whose content names another version', async () => {
  const root = await fixtureRoot()
  try {
    await writeFile(join(root, 'upstream/surface-1.6.0.json'), JSON.stringify(surfaceDocument('1.5.0', {})))
    await assert.rejects(
      main(['comment', '1.6.0', join(root, 'new.json')], root),
      /version 1\.5\.0 does not match/,
    )
  } finally {
    await rm(root, { recursive: true })
  }
})

await test('main comment names a new surface that is not JSON', async () => {
  const root = await fixtureRoot()
  try {
    await writeFile(join(root, 'new.json'), '{')
    await assert.rejects(
      main(['comment', '1.6.0', join(root, 'new.json')], root),
      /^Error: new surface: invalid JSON$/,
    )
  } finally {
    await rm(root, { recursive: true })
  }
})

await test('main refuses an input over 20 MB before reading it', async () => {
  const root = await fixtureRoot()
  try {
    await truncate(join(root, 'head.yaml'), 20 * 1024 * 1024 + 1)
    await assert.rejects(
      main(['versions', join(root, 'base.yaml'), join(root, 'head.yaml')], root),
      /^Error: head\.yaml: larger than 20 MB$/,
    )
  } finally {
    await rm(root, { recursive: true })
  }
})

await test('main refuses bad arguments', async () => {
  for (const argv of [
    [],
    ['versions', 'a'],
    ['versions', 'a', 'b', 'c'],
    ['comment', '1.6', 'x'],
    ['other', 'a', 'b'],
  ]) {
    await assert.rejects(main(argv, '/nonexistent'), /^Error: usage: /, argv.join(' '))
  }
})

await test('the command prints errors on one line and exits 1', () => {
  const result = spawnSync(process.execPath, [script, 'versions', '/nonexistent/a\nb', '/nonexistent/c'], {
    encoding: 'utf8',
  })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.equal(result.stderr.trimEnd().split('\n').length, 1)
})
