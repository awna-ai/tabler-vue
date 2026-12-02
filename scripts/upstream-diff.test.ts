import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseSurface, diffSurfaces, formatDiff, main } from './upstream-diff.ts'

interface FixtureEntry {
  group: string
  class: string
  desc: string
  default: boolean
  expands?: string[]
}

const fixture = new URL('./fixtures/upstream-diff/', import.meta.url)
const script = new URL('./upstream-diff.ts', import.meta.url).pathname
const empty = 'No component or class was added, removed or renamed.'

const item = (group: string, className: string, desc = `${className} fixture`, expands?: string[]) =>
  ({ group, class: className, desc, default: false, ...(expands ? { expands } : {}) }) as FixtureEntry

function component(title: string, entries: FixtureEntry[]) {
  const names = entries.flatMap((entry) => entry.expands ?? [entry.class])
  return {
    title,
    source: 'fixture.scss',
    entries,
    classes: [...new Set(names.filter((name) => !name.includes('{')))].sort(),
    templates: [...new Set(names.filter((name) => name.includes('{')))].sort(),
  }
}

function surface(version: string, components: Record<string, ReturnType<typeof component>>) {
  return parseSurface(version, {
    schema: 2,
    version,
    source: `fixture ${version}`,
    colors: ['blue'],
    components,
  })
}

const widget = component('Widget', [
  item('component', 'widget'),
  item('part', 'widget-label'),
  item('color', 'widget-{color}', 'Palette', ['widget-blue', 'widget-red']),
  item('size', 'widget-{size}', 'Sizes'),
])

await test('an empty diff prints only the heading and the empty line', () => {
  const diff = diffSurfaces(surface('1.0.0', { widget }), surface('1.0.1', { widget }))
  assert.equal(formatDiff('1.0.0', '1.0.1', diff), `## Upstream surface: 1.0.0 → 1.0.1\n\n${empty}\n`)
})

await test('components added and removed carry their class counts, singular for one', () => {
  const single = component('Single', [item('component', 'single')])
  const diff = diffSurfaces(surface('1.0.0', { widget, single }), surface('1.1.0', { widget: widget }))
  assert.deepEqual(diff.components.removed, [{ name: 'single', classes: 1 }])
  const back = diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { widget, single }))
  assert.deepEqual(back.components.added, [{ name: 'single', classes: 1 }])
  assert.equal(
    formatDiff('1.0.0', '1.1.0', back),
    '## Upstream surface: 1.0.0 → 1.1.0\n\n### Components\n\n- added: `single` (1 class)\n',
  )
  assert.match(formatDiff('1.0.0', '1.1.0', diff), /- removed: `single` \(1 class\)\n/)
  const many = diffSurfaces(surface('1.0.0', {}), surface('1.1.0', { widget }))
  assert.match(formatDiff('1.0.0', '1.1.0', many), /- added: `widget` \(5 classes\)\n/)
})

await test('a component with an equal title is a rename even with no shared class', () => {
  const tabs = component('Widget', [item('component', 'other')])
  const diff = diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { tabs }))
  assert.deepEqual(diff.components, { added: [], removed: [], renamed: [{ from: 'widget', to: 'tabs' }] })
})

await test('a component sharing at least half its names is a rename', () => {
  // Five old names; the new page keeps four and adds one: 4 shared of 6 in the union.
  const moved = component('Moved', [...widget.entries.slice(0, 3), item('part', 'widget-extra')])
  const diff = diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { moved }))
  assert.deepEqual(diff.components.renamed, [{ from: 'widget', to: 'moved' }])
  assert.deepEqual(diff.classes, [
    { component: 'moved', added: ['widget-extra'], removed: ['widget-{size}'], renamed: [] },
  ])
})

await test('a component sharing exactly half its names is a rename, below half it is not', () => {
  const half = component('Half', [item('component', 'a'), item('part', 'b')])
  const halfNew = component('Other', [item('component', 'a'), item('part', 'c')])
  // Jaccard 1 of 3 is below the threshold.
  assert.deepEqual(
    diffSurfaces(surface('1.0.0', { half }), surface('1.1.0', { other: halfNew })).components,
    {
      added: [{ name: 'other', classes: 2 }],
      removed: [{ name: 'half', classes: 2 }],
      renamed: [],
    },
  )
  const halfAgain = component('Other', [
    item('component', 'a'),
    item('part', 'b'),
    item('part', 'c'),
    item('part', 'd'),
  ])
  // Jaccard 2 of 4 meets the threshold.
  assert.deepEqual(
    diffSurfaces(surface('1.0.0', { half }), surface('1.1.0', { other: halfAgain })).components.renamed,
    [{ from: 'half', to: 'other' }],
  )
})

await test('component renames pair the best score first, then by name', () => {
  const a = component('A', [item('component', 'x'), item('part', 'y')])
  const b = component('B', [item('component', 'x'), item('part', 'z')])
  const best = component('C', [item('component', 'x'), item('part', 'y'), item('part', 'w')])
  // a scores 2/3 with best; b scores 1/4, below the threshold: only a pairs.
  const diff = diffSurfaces(surface('1.0.0', { a, b }), surface('1.1.0', { best }))
  assert.deepEqual(diff.components.renamed, [{ from: 'a', to: 'best' }])
  assert.deepEqual(diff.components.removed, [{ name: 'b', classes: 2 }])
  // Two equal candidates: the lower removed name wins the added component.
  const twin = component('Twin', [item('component', 'x'), item('part', 'y')])
  const tie = diffSurfaces(
    surface('1.0.0', { b: twin, a: twin }),
    surface('1.1.0', { c: component('C2', twin.entries) }),
  )
  assert.deepEqual(tie.components.renamed, [{ from: 'a', to: 'c' }])
  // Two equal targets: the lower added name is taken.
  const pick = diffSurfaces(
    surface('1.0.0', { a: twin }),
    surface('1.1.0', { z: component('Z', twin.entries), m: component('M', twin.entries) }),
  )
  assert.deepEqual(pick.components.renamed, [{ from: 'a', to: 'm' }])
})

await test('the higher score wins an added component over a lower removed name', () => {
  const a = component('A', [item('component', 'x'), item('part', 'y')])
  const b = component('B', [item('component', 'x'), item('part', 'y'), item('part', 'z'), item('part', 'q')])
  const target = component('T', [item('component', 'x'), item('part', 'y'), item('part', 'z')])
  // a scores 2/3 and b scores 3/4 with t: b pairs although a sorts first by name.
  const diff = diffSurfaces(surface('1.0.0', { a, b }), surface('1.1.0', { t: target }))
  assert.deepEqual(diff.components.renamed, [{ from: 'b', to: 't' }])
  assert.deepEqual(diff.components.removed, [{ name: 'a', classes: 2 }])
})

await test('component renames are listed by old name, not by score', () => {
  const z = component('Same', [item('component', 'z')])
  const b = component('B', [item('component', 'x'), item('part', 'y'), item('part', 'w')])
  const c = component('C', [item('component', 'x'), item('part', 'y'), item('part', 'v')])
  // z → a scores 1 (equal title) and b → c scores 2/4, so score order puts z first.
  const diff = diffSurfaces(
    surface('1.0.0', { z, b }),
    surface('1.1.0', { a: component('Same', z.entries), c }),
  )
  assert.deepEqual(diff.components.renamed, [
    { from: 'b', to: 'c' },
    { from: 'z', to: 'a' },
  ])
})

await test('an entry with the same group and description is a class rename', () => {
  const renamed = component('Widget', [
    item('component', 'widget'),
    item('part', 'widget-caption', 'widget-label fixture'),
    widget.entries[2] as FixtureEntry,
    item('size', 'widget-{scale}', 'Sizes'),
  ])
  const diff = diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { widget: renamed }))
  assert.deepEqual(diff.classes, [
    {
      component: 'widget',
      added: [],
      removed: [],
      renamed: [
        { from: 'widget-label', to: 'widget-caption' },
        { from: 'widget-{size}', to: 'widget-{scale}' },
      ],
    },
  ])
})

await test('an entry listing several classes is renamed as written', () => {
  const old = component('W', [item('component', 'w a', 'Layout', ['a', 'w'])])
  const next = component('W', [item('component', 'w b', 'Layout', ['b', 'w'])])
  const diff = diffSurfaces(surface('1.0.0', { w: old }), surface('1.1.0', { w: next }))
  assert.deepEqual(diff.classes, [
    { component: 'w', added: [], removed: [], renamed: [{ from: 'w a', to: 'w b' }] },
  ])
  assert.match(formatDiff('1.0.0', '1.1.0', diff), /- renamed: `w a` → `w b`\n/)
})

await test('a renamed color template still reports the colors it gains and loses', () => {
  const old = component('W', [item('color', 'w-{color}', 'Palette', ['w-blue', 'w-red'])])
  const next = component('W', [item('color', 'x-{color}', 'Palette', ['x-blue', 'x-green'])])
  const diff = diffSurfaces(surface('1.0.0', { w: old }), surface('1.1.0', { w: next }))
  assert.deepEqual(diff.classes, [
    {
      component: 'w',
      added: ['x-green'],
      removed: ['w-red'],
      renamed: [{ from: 'w-{color}', to: 'x-{color}' }],
    },
  ])
})

for (const [label, oldEntries, newEntries] of [
  [
    'a literal the renamed template takes over',
    [item('color', 'w-{color}', 'Palette', ['w-blue']), item('part', 'x-green')],
    [item('color', 'x-{color}', 'Palette', ['x-blue', 'x-green'])],
  ],
  [
    'a palette name kept as a literal',
    [item('color', 'w-{color}', 'Palette', ['w-blue', 'w-red'])],
    [item('color', 'x-{color}', 'Palette', ['x-blue']), item('part', 'w-red')],
  ],
] as const) {
  await test(`a renamed color template never reports a name both ways: ${label}`, () => {
    const diff = diffSurfaces(
      surface('1.0.0', { w: component('W', [...oldEntries]) }),
      surface('1.1.0', { w: component('W', [...newEntries]) }),
    )
    assert.deepEqual(diff.classes, [
      { component: 'w', added: [], removed: [], renamed: [{ from: 'w-{color}', to: 'x-{color}' }] },
    ])
  })
}

await test('a blank description or title is no reason to pair', () => {
  const diff = diffSurfaces(
    surface('1.0.0', { w: component(' ', [item('part', 'w-old', ' ')]) }),
    surface('1.1.0', { v: component(' ', [item('part', 'w-new', ' ')]) }),
  )
  assert.deepEqual(diff.components.renamed, [])
  const same = diffSurfaces(
    surface('1.0.0', { w: component('W', [item('part', 'w-old', ' ')]) }),
    surface('1.1.0', { w: component('W', [item('part', 'w-new', ' ')]) }),
  )
  assert.deepEqual(same.classes[0]?.renamed, [])
})

await test('entries with an empty description never pair as a rename', () => {
  const old = component('W', [item('part', 'w-old', '')])
  const next = component('W', [item('part', 'w-unrelated', '')])
  const diff = diffSurfaces(surface('1.0.0', { w: old }), surface('1.1.0', { w: next }))
  assert.deepEqual(diff.classes, [
    { component: 'w', added: ['w-unrelated'], removed: ['w-old'], renamed: [] },
  ])
})

await test('an empty title is no reason to pair components', () => {
  const a = component('', [item('component', 'a')])
  const z = component('', [item('component', 'z')])
  assert.deepEqual(diffSurfaces(surface('1.0.0', { a }), surface('1.1.0', { z })).components.renamed, [])
})

await test('the same description in another group is not a rename', () => {
  const moved = component('Widget', [
    ...widget.entries.filter((entry) => entry.class !== 'widget-label'),
    item('style', 'widget-caption', 'widget-label fixture'),
  ])
  const diff = diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { widget: moved }))
  assert.deepEqual(diff.classes, [
    { component: 'widget', added: ['widget-caption'], removed: ['widget-label'], renamed: [] },
  ])
})

await test('another description in the same group is not a rename', () => {
  const moved = component('Widget', [
    ...widget.entries.filter((entry) => entry.class !== 'widget-label'),
    item('part', 'widget-caption', 'Something else'),
  ])
  const diff = diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { widget: moved }))
  assert.deepEqual(diff.classes[0]?.renamed, [])
})

await test('each removed entry pairs with the first matching added entry in new order', () => {
  const old = component('W', [item('part', 'a', 'Same'), item('part', 'b', 'Same')])
  const next = component('W', [item('part', 'd', 'Same'), item('part', 'c', 'Same')])
  const diff = diffSurfaces(surface('1.0.0', { w: old }), surface('1.1.0', { w: next }))
  assert.deepEqual(diff.classes[0]?.renamed, [
    { from: 'a', to: 'd' },
    { from: 'b', to: 'c' },
  ])
})

await test('a color template gaining and losing expansions reports classes, not a rename', () => {
  const recolored = component('Widget', [
    ...widget.entries.filter((entry) => entry.group !== 'color'),
    item('color', 'widget-{color}', 'Palette', ['widget-blue', 'widget-green']),
  ])
  const diff = diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { widget: recolored }))
  assert.deepEqual(diff.classes, [
    { component: 'widget', added: ['widget-green'], removed: ['widget-red'], renamed: [] },
  ])
})

await test('a renamed component reports its class changes under the new key', () => {
  const tabs = component('Widget', [...widget.entries, item('part', 'widget-new')])
  const diff = diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { tabs }))
  assert.deepEqual(diff.classes, [{ component: 'tabs', added: ['widget-new'], removed: [], renamed: [] }])
})

await test('the full report has one exact shape and order', () => {
  const gadget = component('Gadget', [item('component', 'gadget'), item('part', 'gadget-x')])
  const gone = component('Gone', [item('component', 'gone')])
  const button = component('Button', [
    item('component', 'btn'),
    item('part', 'btn-a', 'First'),
    item('part', 'btn-old'),
    item('size', 'btn-{size}', 'Sizes'),
  ])
  const buttonNew = component('Button', [
    item('component', 'btn'),
    item('part', 'btn-b', 'First'),
    item('part', 'btn-other'),
    item('part', 'btn-new'),
    item('size', 'btn-{scale}', 'Sizes'),
  ])
  const tab = component('Tab', [item('component', 'tab'), item('part', 'tab-pane')])
  const tabs = component('Tab', [item('component', 'tab'), item('part', 'tab-pane')])
  const diff = diffSurfaces(
    surface('1.6.0', { widget, gone, button, tab }),
    surface('1.7.5', { widget, gadget, button: buttonNew, tabs }),
  )
  assert.equal(
    formatDiff('1.6.0', '1.7.5', diff),
    [
      '## Upstream surface: 1.6.0 → 1.7.5',
      '',
      '### Components',
      '',
      '- added: `gadget` (2 classes)',
      '- removed: `gone` (1 class)',
      '- renamed: `tab` → `tabs`',
      '',
      '### Classes',
      '',
      '#### `button`',
      '',
      '- added: `btn-new`, `btn-other`',
      '- removed: `btn-old`',
      '- renamed: `btn-a` → `btn-b`, `btn-{size}` → `btn-{scale}`',
      '',
    ].join('\n'),
  )
})

await test('only classes changed: the components section is left out', () => {
  const more = component('Widget', [...widget.entries, item('part', 'widget-new')])
  const text = formatDiff(
    '1.0.0',
    '1.1.0',
    diffSurfaces(surface('1.0.0', { widget }), surface('1.1.0', { widget: more })),
  )
  assert.equal(
    text,
    '## Upstream surface: 1.0.0 → 1.1.0\n\n### Classes\n\n#### `widget`\n\n- added: `widget-new`\n',
  )
})

await test('class sections follow the new component keys in code-unit order', () => {
  const a = component('A', [item('component', 'a')])
  const b = component('B', [item('component', 'b')])
  const a2 = component('A', [item('component', 'a'), item('part', 'a-x')])
  const b2 = component('B', [item('component', 'b'), item('part', 'b-x')])
  const diff = diffSurfaces(surface('1.0.0', { b, a }), surface('1.1.0', { b: b2, a: a2 }))
  assert.deepEqual(
    diff.classes.map((change) => change.component),
    ['a', 'b'],
  )
})

await test('the report does not depend on the order of component keys in the files', () => {
  const gadget = component('Gadget', [item('component', 'gadget')])
  const more = component('Widget', [...widget.entries, item('part', 'widget-z'), item('part', 'widget-a')])
  const one = diffSurfaces(surface('1.0.0', { widget, gadget }), surface('1.1.0', { gadget, widget: more }))
  const two = diffSurfaces(surface('1.0.0', { gadget, widget }), surface('1.1.0', { widget: more, gadget }))
  assert.equal(formatDiff('1.0.0', '1.1.0', one), formatDiff('1.0.0', '1.1.0', two))
  assert.deepEqual(one.classes[0]?.added, ['widget-a', 'widget-z'])
})

const valid = () => ({
  schema: 2,
  version: '1.0.0',
  source: 'fixture',
  colors: ['blue'],
  components: { widget: structuredClone(widget) },
})
const invalidSurfaces: [string, (value: ReturnType<typeof valid>) => unknown, string][] = [
  ['a non-object', () => [], 'document'],
  ['schema 1', (value) => ({ ...value, schema: 1 }), 'schema'],
  ['a bad version', (value) => ({ ...value, version: '1.0' }), 'version'],
  ['non-mapping components', (value) => ({ ...value, components: [] }), 'components'],
  ['a bad component key', (value) => ({ ...value, components: { 'Bad key': widget } }), 'components key 0'],
  [
    'a missing templates array',
    (value) => {
      const page: Partial<typeof widget> = value.components.widget
      delete page.templates
      return value
    },
    'templates',
  ],
  ['a non-string title', (value) => ({ ...value, components: { widget: { ...widget, title: 1 } } }), 'title'],
  [
    'a non-array entries',
    (value) => ({ ...value, components: { widget: { ...widget, entries: {} } } }),
    'entries',
  ],
  [
    'a non-boolean default',
    (value) => ({
      ...value,
      components: { widget: { ...widget, entries: [{ ...widget.entries[0], default: 'no' }] } },
    }),
    'default',
  ],
  [
    'a bad group',
    (value) => ({
      ...value,
      components: { widget: { ...widget, entries: [{ ...widget.entries[0], group: 'A' }] } },
    }),
    'group',
  ],
  [
    'a non-array expands',
    (value) => ({
      ...value,
      components: { widget: { ...widget, entries: [{ ...widget.entries[0], expands: 'x' }] } },
    }),
    'expands',
  ],
  ...['a`b', 'a<b>', 'a|b', 'a b', 'A', 'a-{Bad}'].map(
    (name): [string, (value: ReturnType<typeof valid>) => unknown, string] => [
      `the class name ${JSON.stringify(name)}`,
      (value) => ({ ...value, components: { widget: { ...widget, classes: [name] } } }),
      'classes',
    ],
  ),
  ...['a  b', ' a', 'a ', 'a\tb', 'a `b'].map(
    (name): [string, (value: ReturnType<typeof valid>) => unknown, string] => [
      `the entry class list ${JSON.stringify(name)}`,
      (value) => ({
        ...value,
        components: { widget: { ...widget, entries: [{ ...widget.entries[0], class: name }] } },
      }),
      'class',
    ],
  ),
  [
    'a markup entry class',
    (value) => ({
      ...value,
      components: { widget: { ...widget, entries: [{ ...widget.entries[0], class: '<b>' }] } },
    }),
    'class',
  ],
  [
    'a markup expansion',
    (value) => ({
      ...value,
      components: { widget: { ...widget, entries: [{ ...widget.entries[0], expands: ['x`y'] }] } },
    }),
    'expands',
  ],
  [
    'a markup template',
    (value) => ({ ...value, components: { widget: { ...widget, templates: ['x y'] } } }),
    'templates',
  ],
]
for (const [label, change, field] of invalidSurfaces) {
  await test(`parseSurface rejects ${label} and names the field`, () => {
    assert.throws(
      () => parseSurface('old.json', change(valid())),
      (error: unknown) => {
        assert.ok(error instanceof Error)
        assert.ok(error.message.startsWith('old.json: invalid '), error.message)
        assert.ok(error.message.includes(field), error.message)
        return true
      },
    )
  })
}
await test('parseSurface never echoes a rejected component key', () => {
  assert.throws(
    () => parseSurface('old.json', { ...valid(), components: { widget, '<img src=x> @u': widget } }),
    /^Error: old\.json: invalid components key 1$/,
  )
})
await test('parseSurface accepts a valid surface', () => {
  assert.equal(parseSurface('old.json', valid()).components.widget?.title, 'Widget')
})

await test('main reads two files and returns the report', async () => {
  const report = await main([new URL('old.json', fixture).pathname, new URL('new.json', fixture).pathname])
  assert.equal(
    report,
    [
      '## Upstream surface: 1.0.0 → 1.1.0',
      '',
      '### Components',
      '',
      '- added: `gadget` (2 classes)',
      '',
      '### Classes',
      '',
      '#### `widget`',
      '',
      '- added: `widget-green`',
      '- renamed: `widget-label` → `widget-caption`',
      '',
    ].join('\n'),
  )
})

await test('main names a file that is not JSON, and a missing file', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'surface-diff-'))
  try {
    const bad = join(directory, 'bad.json')
    await writeFile(bad, 'not json')
    await assert.rejects(main([bad, bad]), new RegExp(`^Error: ${bad}: invalid JSON$`))
    await assert.rejects(main([join(directory, 'missing.json'), bad]), /ENOENT/)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

for (const argv of [[], ['one.json'], ['a', 'b', 'c']]) {
  await test(`main rejects ${String(argv.length)} arguments with usage`, async () => {
    await assert.rejects(
      main(argv),
      /^Error: usage: node scripts\/upstream-diff\.ts <old\.json> <new\.json>$/,
    )
  })
}

await test('the command prints usage and exits non-zero on one argument', () => {
  const result = spawnSync(process.execPath, [script, 'one.json'], { encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.match(result.stderr, /^usage: [^\n]+\n$/)
})

await test('the command prints the report and exits zero on two files', () => {
  const result = spawnSync(
    process.execPath,
    [script, new URL('old.json', fixture).pathname, new URL('old.json', fixture).pathname],
    { encoding: 'utf8' },
  )
  assert.equal(result.status, 0)
  assert.equal(result.stderr, '')
  assert.equal(result.stdout, `## Upstream surface: 1.0.0 → 1.0.0\n\n${empty}\n`)
})

await test('the command strips control characters from its one-line error', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'surface-diff-'))
  try {
    const file = join(directory, 'bad\u001b[31m.json')
    await writeFile(file, 'not json')
    const result = spawnSync(process.execPath, [script, file, file], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.equal(result.stderr.includes('\u001b'), false)
    assert.match(result.stderr, /bad \[31m\.json: invalid JSON\n$/)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
