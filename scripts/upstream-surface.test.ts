import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import {
  pageListUrl,
  pageNames,
  maxPages,
  fetchTimeoutMs,
  maxBodyBytes,
  extractFrontmatter,
  parsePage,
  paletteNames,
  expandEntry,
  buildSurface,
  formatSurface,
  main,
} from './upstream-surface.ts'
import { definedClasses } from '../packages/tabler-vue/test/support/defined-classes.ts'

const fixture = new URL('./fixtures/upstream-surface/', import.meta.url)
const text = await readFile(new URL('widget.mdx', fixture), 'utf8')
const site: unknown = JSON.parse(await readFile(new URL('site.json', fixture), 'utf8'))
const cssText = await readFile(new URL('tabler.css', fixture), 'utf8')
const names = ['primary', 'shared', 'blue', 'social', 'missing', 'negated']
const entries = [
  { group: 'component', class: 'widget', desc: 'A fixture component', default: true },
  { group: 'part', class: 'widget-label', desc: 'A fixture part', default: false },
  { group: 'color', class: 'widget-{color}', desc: 'A fixture palette choice', default: false },
  { group: 'size', class: 'widget-sm', desc: 'A small fixture', default: false },
  { group: 'size', class: 'widget-{size}', desc: 'Every fixture size', default: false },
]
const entry = (className: string) => ({ group: 'color', class: className, desc: 'Fixture', default: false })
const document = (yaml: string) => `---\n${yaml}\n---\n`
const valid =
  'title: Widget\nsource: fixture.scss\nclassnames:\n  component:\n    - class: widget\n      desc: Fixture'

for (const ending of ['\n', '\r\n']) {
  await test(`extracts frontmatter with ${JSON.stringify(ending)}`, () => {
    assert.equal(
      extractFrontmatter(['---', 'title: Widget', '---', 'body', '---'].join(ending)),
      'title: Widget',
    )
  })
}
for (const [label, value] of [
  ['missing opening', 'title: Widget\n---'],
  ['missing closing', '---\ntitle: Widget'],
  ['inexact opening', ' ---\ntitle: Widget\n---'],
  ['inexact closing', '---\ntitle: Widget\n--- '],
] as const) {
  await test(`rejects ${label} fence`, () => {
    assert.throws(() => extractFrontmatter(value), /^Error: no frontmatter$/)
  })
}
await test('parses entries in source order and fills absent defaults', () => {
  assert.deepEqual(parsePage('widget', text), {
    title: 'Widget',
    source: 'core/scss/ui/_widgets.scss',
    entries,
  })
})
const invalidPages: [string, string, string][] = [
  ['scalar document', 'hello', 'document'],
  ['null document', '', 'document'],
  ['array document', '[]', 'document'],
  ['missing title', valid.replace('title: Widget\n', ''), 'title'],
  ['non-string title', valid.replace('title: Widget', 'title: 3'), 'title'],
  ['missing source', valid.replace('source: fixture.scss\n', ''), 'source'],
  ['non-string source', valid.replace('source: fixture.scss', 'source: false'), 'source'],
  ['non-mapping classnames', 'title: Widget\nsource: fixture.scss\nclassnames: []', 'classnames'],
  ['empty classnames', 'title: Widget\nsource: fixture.scss\nclassnames: {}', 'classnames'],
  ...['__proto__', 'Component'].map((group): [string, string, string] => [
    `invalid group ${group}`,
    valid.replace('  component:', `  ${group}:`),
    `classnames.${group}`,
  ]),
  ['null classnames', 'title: Widget\nsource: fixture.scss\nclassnames: null', 'classnames'],
  [
    'non-list group',
    valid.replace('    - class: widget\n      desc: Fixture', '    class: widget'),
    'classnames.component',
  ],
  [
    'empty group',
    valid.replace('    - class: widget\n      desc: Fixture', '    []'),
    'classnames.component',
  ],
  ['non-object entry', valid.replace('class: widget\n      desc: Fixture', 'hello'), 'classnames.component'],
  ['array entry', valid.replace('class: widget\n      desc: Fixture', '[]'), 'classnames.component'],
  ['unknown entry key', valid + '\n      extra: true', 'extra'],
  ['missing class', valid.replace('class: widget\n      ', ''), 'class'],
  ['non-string class', valid.replace('class: widget', 'class: 1'), 'class'],
  ['missing desc', valid.replace('\n      desc: Fixture', ''), 'desc'],
  ['non-string desc', valid.replace('desc: Fixture', 'desc: false'), 'desc'],
  ['non-boolean default', valid + '\n      default: 1', 'default'],
  ['invalid class', valid.replace('class: widget', 'class: Widget'), 'class'],
  ['malformed placeholder', valid.replace('class: widget', 'class: widget-{bad!}'), 'class'],
  ...['widget-{Size}', 'widget-{n1}', 'widget-{a_b}'].map((name): [string, string, string] => [
    `placeholder ${name}`,
    valid.replace('class: widget', `class: ${name}`),
    'class',
  ]),
  ['duplicate class', valid + '\n    - class: widget\n      desc: Other', 'class'],
  ['duplicate YAML key', valid + '\ntitle: Other', 'frontmatter'],
  [
    'YAML alias',
    valid.replace('title: Widget', 'title: &value Widget').replace('source: fixture.scss', 'source: *value'),
    'frontmatter',
  ],
]
for (const [label, yaml, field] of invalidPages) {
  await test(`rejects ${label} with page and field`, () => {
    assert.throws(
      () => parsePage('widget', document(yaml)),
      (error: unknown) => {
        assert.ok(error instanceof Error)
        assert.ok(error.message.includes('widget:'), error.message)
        assert.ok(error.message.includes(field), error.message)
        return true
      },
    )
  })
}
await test('accepts a well-formed placeholder before expansion', () => {
  assert.equal(
    parsePage('widget', document(valid.replace('class: widget', 'class: widget-{size}'))).entries[0]?.class,
    'widget-{size}',
  )
})
await test('palette names preserve set order and deduplicate', () => {
  assert.deepEqual(paletteNames(site), names)
})
for (const key of ['themeColors', 'colors', 'socialColors', 'colorsExtra']) {
  for (const value of [undefined, null, [], 'invalid']) {
    await test(`rejects invalid palette set ${key}: ${JSON.stringify(value)}`, () => {
      const changed = { ...(site as Record<string, unknown>), [key]: value }
      assert.throws(() => paletteNames(changed), new RegExp(key))
    })
  }
}
await test('rejects invalid palette names', () => {
  assert.throws(() => paletteNames({ ...(site as object), colors: { 'Bad!': '' } }), /colors/)
})
await test('plain classes need no stylesheet match', () => {
  assert.deepEqual(expandEntry('widget', entry('widget-plain'), names, new Set()), entry('widget-plain'))
})
await test('expands only defined colors in sorted order', () => {
  assert.deepEqual(expandEntry('widget', entry('widget-{color}'), names, definedClasses(cssText)), {
    ...entry('widget-{color}'),
    expands: ['widget-blue', 'widget-primary', 'widget-social'],
  })
})
await test('does not keep a class defined only inside :not()', () => {
  assert.deepEqual(
    expandEntry('widget', entry('widget-{color}'), ['negated', 'blue'], definedClasses(cssText)),
    { ...entry('widget-{color}'), expands: ['widget-blue'] },
  )
})
await test('rejects a planted template with no stylesheet expansion', () => {
  assert.throws(
    () => expandEntry('widget', entry('absent-{color}'), names, definedClasses(cssText)),
    /^Error: widget: absent-\{color\} expands to no class in the stylesheet$/,
  )
})
for (const className of ['widget-{size}', 'widget-{color}-{size}', 'widget-{color}-{color}']) {
  await test(`keeps ${className} as a template with no expansion`, () => {
    assert.deepEqual(
      expandEntry('widget', entry(className), names, definedClasses(cssText)),
      entry(className),
    )
  })
}
await test('an entry may list several classes separated by single spaces', () => {
  const page = parsePage('widget', document(valid.replace('class: widget', 'class: widget widget-row')))
  assert.equal(page.entries[0]?.class, 'widget widget-row')
})
for (const className of ['"widget  widget-row"', '" widget"', '"widget "', '"widget\\twidget-row"']) {
  await test(`rejects the class list ${className}`, () => {
    assert.throws(
      () => parsePage('widget', document(valid.replace('class: widget', `class: ${className}`))),
      /widget: invalid classnames\.component\[0\]\.class/,
    )
  })
}
await test('a class list expands to its classes, sorted, with no stylesheet check', () => {
  assert.deepEqual(expandEntry('widget', entry('widget-row widget lh-1'), names, new Set()), {
    ...entry('widget-row widget lh-1'),
    expands: ['lh-1', 'widget', 'widget-row'],
  })
})
await test('rejects a placeholder inside a class list', () => {
  assert.throws(
    () => expandEntry('widget', entry('widget widget-{color}'), names, definedClasses(cssText)),
    /^Error: widget: placeholder in the class list widget widget-\{color\}$/,
  )
})
await test('a page without classnames has no entries', () => {
  assert.deepEqual(parsePage('plain', document('title: Plain\nsource: plain.ts')), {
    title: 'Plain',
    source: 'plain.ts',
    entries: [],
  })
})
await test('templates are listed apart from concrete classes', () => {
  const surface = buildSurface({
    version: '1.6.0',
    pages: { widget: text, plain: document('title: Plain\nsource: plain.ts') },
    site,
    cssText,
  })
  assert.equal(surface.schema, 2)
  const page = surface.components.widget
  assert.ok(page)
  assert.deepEqual(page.templates, ['widget-{size}'])
  assert.equal(page.classes.includes('widget-{size}'), false)
  assert.deepEqual(surface.components.plain, {
    title: 'Plain',
    source: 'plain.ts',
    entries: [],
    classes: [],
    templates: [],
  })
})
await test('the page list URL names the encoded tag', () => {
  assert.equal(
    pageListUrl('1.6.0'),
    'https://api.github.com/repos/tabler/tabler/contents/docs/content/ui/components?ref=%40tabler%2Fcore%401.6.0',
  )
})
const file = (name: string, type = 'file') => ({ name, type, size: 1 })
await test('page names are sorted, without index, directories or other files', () => {
  assert.deepEqual(
    pageNames([
      file('zebra.mdx'),
      file('index.mdx'),
      file('alpha-2.mdx'),
      file('notes.md'),
      file('Folder', 'dir'),
      file('Nested.mdx', 'dir'),
    ]),
    ['alpha-2', 'zebra'],
  )
})
for (const [label, list, message] of [
  ['a non-array', { name: 'widget.mdx' }, /^Error: page list: not an array$/],
  ['too many items', Array.from({ length: 201 }, (_, i) => file(`p${String(i)}.mdx`)), /more than 200/],
  ['a non-object item', ['widget.mdx'], /item 0/],
  ['a non-string name', [{ name: 1, type: 'file' }], /item 0/],
  ['a non-string type', [{ name: 'widget.mdx' }], /item 0/],
  ['an uppercase page name', [file('Widget.mdx')], /Widget\.mdx/],
  ['an underscore page name', [file('a_b.mdx')], /a_b\.mdx/],
  ['no page left', [file('index.mdx'), file('readme.md')], /^Error: page list: no component page$/],
] as const) {
  await test(`page names reject ${label}`, () => {
    assert.throws(() => pageNames(list), message)
  })
}
await test('page names accept exactly maxPages items', () => {
  assert.equal(maxPages, 200)
  assert.equal(pageNames(Array.from({ length: 200 }, (_, i) => file(`p${String(i)}.mdx`))).length, 200)
})
await test('supports prefix and suffix around a color', () => {
  assert.deepEqual(
    expandEntry('widget', entry('widget-{color}-soft'), names, new Set(['widget-blue-soft'])),
    { ...entry('widget-{color}-soft'), expands: ['widget-blue-soft'] },
  )
})
await test('builds and formats the complete expected fixture surface byte for byte', async () => {
  const file = new URL('expected-surface.json', fixture)
  const surface = buildSurface({ version: '1.6.0', pages: { widget: text }, site, cssText })
  assert.equal(await formatSurface(surface), await readFile(file, 'utf8'))
})
await test('sorts pages by name and deduplicates concrete classes', () => {
  const repeated = text
    .replace('widget-{color}', 'widget{color}')
    .replace('class: widget-sm', 'class: widgetblue')
  const surface = buildSurface({
    version: '1.6.0',
    pages: { zebra: repeated, alpha: text },
    site,
    cssText: cssText + '\n.widgetblue {}',
  })
  assert.deepEqual(Object.keys(surface.components), ['alpha', 'zebra'])
  assert.equal(surface.components.zebra?.classes.filter((name) => name === 'widgetblue').length, 1)
})

async function withPackage(
  run: (directory: string, out: string) => void | Promise<void>,
  metadata = { name: '@tabler/core', version: '1.6.0' },
  vendorsText = '',
) {
  const directory = await mkdtemp(join(tmpdir(), 'surface-'))
  try {
    await mkdir(join(directory, 'dist/css'), { recursive: true })
    await writeFile(join(directory, 'package.json'), JSON.stringify(metadata))
    await writeFile(join(directory, 'dist/css/tabler.css'), cssText)
    await writeFile(join(directory, 'dist/css/tabler-vendors.css'), vendorsText)
    await run(directory, join(directory, 'output/nested/surface.json'))
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
const base = 'https://raw.githubusercontent.com/tabler/tabler/refs/tags/@tabler/core@1.6.0/'
const listing = JSON.stringify([file('button.mdx'), file('index.mdx'), file('badge.mdx')])
const body = (url: string) =>
  url.startsWith('https://api.github.com/')
    ? listing
    : url.endsWith('site.json')
      ? JSON.stringify(site)
      : text
await test('main writes formatted output and requests exactly the fixed URLs with fetch controls', async (t) => {
  const timeout = AbortSignal.timeout.bind(AbortSignal)
  const timeoutMock = t.mock.method(AbortSignal, 'timeout', (delay: number) => {
    assert.equal(delay, 30_000)
    return timeout(delay)
  })
  await withPackage(async (directory, out) => {
    const requests: [string, unknown][] = []
    await main(['1.6.0', '--tabler-core', directory, '--out', out], {
      fetch: (input, init) => {
        assert.equal(typeof input, 'string')
        const url = input as string
        requests.push([url, init?.headers])
        assert.equal(init?.redirect, 'error')
        assert.ok(init.signal instanceof AbortSignal)
        assert.equal(init.signal.aborted, false)
        return Promise.resolve(new Response(body(url)))
      },
    })
    assert.equal(timeoutMock.mock.callCount(), 4)
    assert.deepEqual(requests, [
      [
        pageListUrl('1.6.0'),
        { Accept: 'application/vnd.github+json', 'User-Agent': 'tabler-vue-upstream-surface' },
      ],
      [base + 'shared/data/site.json', undefined],
      [base + 'docs/content/ui/components/badge.mdx', undefined],
      [base + 'docs/content/ui/components/button.mdx', undefined],
    ])
    const expected = buildSurface({ version: '1.6.0', pages: { badge: text, button: text }, site, cssText })
    assert.equal(await readFile(out, 'utf8'), await formatSurface(expected))
  })
})
await test('main sends a given token to the listing request only', async () => {
  for (const [token, authorization] of [
    ['read-only-fixture', { Authorization: 'Bearer read-only-fixture' }],
    ['', {}],
  ] as const) {
    await withPackage(async (directory, out) => {
      const requests: [string, unknown][] = []
      await main(['1.6.0', '--tabler-core', directory, '--out', out], {
        fetch: (input, init) => {
          requests.push([input as string, init?.headers])
          return Promise.resolve(new Response(body(input as string)))
        },
        token,
      })
      assert.deepEqual(requests, [
        [
          pageListUrl('1.6.0'),
          {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'tabler-vue-upstream-surface',
            ...authorization,
          },
        ],
        [base + 'shared/data/site.json', undefined],
        [base + 'docs/content/ui/components/badge.mdx', undefined],
        [base + 'docs/content/ui/components/button.mdx', undefined],
      ])
    })
  }
})
await test('main expands colors against the vendors stylesheet too', async () => {
  const vendorsText = '.widget-missing { color: red; }'
  await withPackage(
    async (directory, out) => {
      await main(['1.6.0', '--tabler-core', directory, '--out', out], {
        fetch: (url) => Promise.resolve(new Response(body(url as string))),
      })
      const written = JSON.parse(await readFile(out, 'utf8')) as {
        components: Record<string, { classes: string[] }>
      }
      assert.ok(written.components.badge?.classes.includes('widget-missing'))
      const expected = buildSurface({
        version: '1.6.0',
        pages: { badge: text, button: text },
        site,
        cssText: cssText + '\n' + vendorsText,
      })
      assert.equal(await readFile(out, 'utf8'), await formatSurface(expected))
    },
    undefined,
    vendorsText,
  )
})
await test('main rejects a package without the vendors stylesheet', async () => {
  await withPackage(async (directory, out) => {
    await rm(join(directory, 'dist/css/tabler-vendors.css'))
    await assert.rejects(
      main(['1.6.0', '--tabler-core', directory, '--out', out], {
        fetch: () => {
          throw new Error('must not fetch')
        },
      }),
      /ENOENT.*tabler-vendors\.css/,
    )
  })
})
for (const [label, metadata, message] of [
  ['version mismatch', { name: '@tabler/core', version: '1.6.1' }, /version.*1\.6\.0/],
  ['wrong package name', { name: 'other', version: '1.6.0' }, /name.*@tabler\/core/],
] as const) {
  await test(`main rejects ${label} before fetching`, async () => {
    await withPackage(async (directory, out) => {
      await assert.rejects(
        main(['1.6.0', '--tabler-core', directory, '--out', out], {
          fetch: () => {
            throw new Error('must not fetch')
          },
        }),
        message,
      )
    }, metadata)
  })
}
for (const [label, response, message] of [
  ['404', () => new Response('missing', { status: 404 }), /404/],
  [
    'oversized streamed body',
    () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(maxBodyBytes / 2))
            controller.enqueue(new Uint8Array(maxBodyBytes / 2 + 1))
            controller.close()
          },
        }),
        { headers: { 'content-length': '1' } },
      ),
    /2 MiB/,
  ],
  ['invalid JSON', () => new Response('not json'), /JSON/],
] as const) {
  await test(`main rejects ${label} and names the URL`, async () => {
    await withPackage(async (directory, out) => {
      await assert.rejects(
        main(['1.6.0', '--tabler-core', directory, '--out', out], {
          fetch: () => Promise.resolve(response()),
        }),
        (error: unknown) => {
          assert.ok(error instanceof Error)
          assert.match(error.message, message)
          assert.ok(error.message.startsWith(pageListUrl('1.6.0') + ': '), error.message)
          return true
        },
      )
      await assert.rejects(readFile(out), /ENOENT/)
    })
  })
}
for (const [label, reply, message] of [
  [
    'site.json that is not JSON',
    (url: string) => (url.endsWith('site.json') ? 'not json' : body(url)),
    /site\.json: invalid JSON$/,
  ],
  [
    'a page list naming no page',
    (url: string) => (url.startsWith('https://api.github.com/') ? '[]' : body(url)),
    /no component page/,
  ],
] as const) {
  await test(`main rejects ${label}`, async () => {
    await withPackage(async (directory, out) => {
      await assert.rejects(
        main(['1.6.0', '--tabler-core', directory, '--out', out], {
          fetch: (url) => Promise.resolve(new Response(reply(url as string))),
        }),
        message,
      )
      await assert.rejects(readFile(out), /ENOENT/)
    })
  })
}
for (const argv of [
  [],
  ['bad'],
  ...['1.6.0-rc.1', '1.6.0/../x', 'v1.6.0', '1.6'].map((version) => [
    version,
    '--tabler-core',
    'not-an-installed-package',
  ]),
  ['1.6.0', '--tabler-core'],
  ['1.6.0', '--unknown', 'x'],
  ['1.6.0', '--out', 'x'],
  ['1.6.0', '--tabler-core', 'x', '--out'],
  ['1.6.0', '--tabler-core', 'x', '--out', 'a', '--out', 'b'],
  ['1.6.0', '--tabler-core', 'a', '--tabler-core', 'b'],
]) {
  await test(`main rejects invalid arguments ${JSON.stringify(argv)} with usage`, async () => {
    await assert.rejects(
      main(argv, {
        fetch: () => {
          throw new Error('must not fetch')
        },
      }),
      /usage:/,
    )
  })
}
await test('entry point prints a one-line error and exits non-zero', () => {
  const result = spawnSync(
    process.execPath,
    [new URL('./upstream-surface.ts', import.meta.url).pathname, 'bad'],
    { encoding: 'utf8' },
  )
  assert.equal(result.status, 1)
  assert.match(result.stderr, /^usage: [^\n]+\n$/)
})

await test('entry point through a symlink prints usage and exits non-zero', async () => {
  await withPackage(async (directory) => {
    const link = join(directory, 'surface.ts')
    await symlink(new URL('./upstream-surface.ts', import.meta.url), link)
    const result = spawnSync(process.execPath, [link, 'bad-version'], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /^usage: [^\n]+\n$/)
  })
})

await test('entry point strips control characters from its one-line error', async () => {
  await withPackage(
    (directory) => {
      const result = spawnSync(
        process.execPath,
        [new URL('./upstream-surface.ts', import.meta.url).pathname, '1.6.0', '--tabler-core', directory],
        { encoding: 'utf8' },
      )
      assert.equal(result.status, 1)
      assert.equal(result.stderr, 'package version must be 1.6.0; found 1.0.0 [31m x\n')
      assert.equal(result.stderr.includes('\u001b'), false)
    },
    { name: '@tabler/core', version: '1.0.0\u001b[31m\nx' },
  )
})

await test('main uses repository formatting even when the output directory has its own config', async () => {
  await withPackage(async (directory, out) => {
    await writeFile(join(directory, '.prettierrc.json'), JSON.stringify({ useTabs: true }))
    await main(['1.6.0', '--tabler-core', directory, '--out', out], {
      fetch: (url) => {
        assert.equal(typeof url, 'string')
        return Promise.resolve(new Response(body(url as string)))
      },
    })
    const surface = buildSurface({ version: '1.6.0', pages: { badge: text, button: text }, site, cssText })
    assert.equal(await readFile(out, 'utf8'), await formatSurface(surface))
    const fixtureSurface = buildSurface({ version: '1.6.0', pages: { widget: text }, site, cssText })
    assert.equal(
      await formatSurface(fixtureSurface),
      await readFile(new URL('expected-surface.json', fixture), 'utf8'),
    )
  })
})

await test('exports the exact fetch timeout and body limits', () => {
  assert.equal(fetchTimeoutMs, 30_000)
  assert.equal(maxBodyBytes, 2 * 1024 * 1024)
})

await test('main accepts a body of exactly maxBodyBytes in two chunks', async () => {
  await withPackage(async (directory, out) => {
    await main(['1.6.0', '--tabler-core', directory, '--out', out], {
      fetch: (url) => {
        assert.equal(typeof url, 'string')
        const bytes = new TextEncoder().encode(body(url as string).padEnd(maxBodyBytes, ' '))
        assert.equal(bytes.byteLength, maxBodyBytes)
        return Promise.resolve(
          new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(bytes.subarray(0, maxBodyBytes / 2))
                controller.enqueue(bytes.subarray(maxBodyBytes / 2))
                controller.close()
              },
            }),
          ),
        )
      },
    })
    const expected = buildSurface({ version: '1.6.0', pages: { badge: text, button: text }, site, cssText })
    assert.equal(await readFile(out, 'utf8'), await formatSurface(expected))
  })
})

await test('main defaults to the repository output path and logs the exact summary', async (t) => {
  const out = new URL('../upstream/surface-9.9.9.json', import.meta.url)
  await assert.rejects(readFile(out), /ENOENT/)
  const log = t.mock.method(console, 'log', () => {})
  try {
    await withPackage(
      async (directory) => {
        await main(['9.9.9', '--tabler-core', directory], {
          fetch: (url) => {
            assert.equal(typeof url, 'string')
            return Promise.resolve(new Response(body(url as string)))
          },
        })
        const expected = buildSurface({
          version: '9.9.9',
          pages: { badge: text, button: text },
          site,
          cssText,
        })
        assert.equal(await readFile(out, 'utf8'), await formatSurface(expected))
        assert.deepEqual(
          log.mock.calls.map((call) => call.arguments),
          [['wrote upstream/surface-9.9.9.json: 2 components, 12 classes, 2 templates']],
        )
      },
      { name: '@tabler/core', version: '9.9.9' },
    )
  } finally {
    await rm(out, { force: true })
  }
})
