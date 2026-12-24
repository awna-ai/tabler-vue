import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { resolve, join } from 'node:path'
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'
import { TypeMeta } from 'vue-component-meta'
import type { ComponentMeta } from 'vue-component-meta'
import {
  reportPath,
  reportAtBase,
  addedChangesets,
  componentExports,
  componentEntry,
  buildReport,
  formatReport,
  changesetVerdict,
  statusFailure,
  unionMembers,
  sameUnion,
  keepRecordedOrder,
  type Report,
} from './api-report.ts'

const root = fileURLToPath(new URL('../', import.meta.url))

const unionPairs = [
  ['"solid" | "light" | "outline"', '"solid" | "outline" | "light"'],
  [
    '"number" | "text" | "email" | "password" | "search" | "tel" | "url"',
    '"number" | "search" | "text" | "email" | "password" | "tel" | "url"',
  ],
  ['"default" | "pills" | "boxes" | undefined', '"pills" | "default" | "boxes" | undefined'],
] as const

for (const [before, after] of unionPairs) {
  await test('unionMembers splits a printed union: ' + before, () => {
    assert.deepEqual(unionMembers(before), before.split(' | '))
    assert.deepEqual(unionMembers(after), after.split(' | '))
  })
  await test('sameUnion accepts reordered members: ' + before, () => {
    assert.equal(sameUnion(before, after), true)
  })
}

for (const [type, members] of [
  ['"a|b" | "c"', ['"a|b"', '"c"']],
  ['Array<"a" | "b"> | string', ['Array<"a" | "b">', 'string']],
  ['{ a: "x" | "y" }', ['{ a: "x" | "y" }']],
  ['() => "a" | "b"', ['() => "a" | "b"']],
  ['string', ['string']],
  [' T extends U ? "a" | "b" : "c" ', ['T extends U ? "a" | "b" : "c"']],
  ['["a" | "b"] | (() => "c" | "d")', ['["a" | "b"]', '(() => "c" | "d")']],
  ['Array<() => "a" | "b"> | string', ['Array<() => "a" | "b">', 'string']],
  ["'a|b' | `c|d`", ["'a|b'", '`c|d`']],
  [String.raw`"a\"|b" | "c"`, [String.raw`"a\"|b"`, '"c"']],
] as const) {
  await test('unionMembers respects type boundaries: ' + type, () => {
    assert.deepEqual(unionMembers(type), members)
  })
}

for (const [a, b] of [
  ['"a" | "b"', '"a" | "c"'],
  ['"a" | "b"', '"a" | "b" | "c"'],
  ['() => "a" | "b"', '() => "b" | "a"'],
  ['"a" | "a" | "b"', '"a" | "b" | "b"'],
  ['string', ' string '],
] as const) {
  await test('sameUnion rejects different types: ' + a + ' / ' + b, () => {
    assert.equal(sameUnion(a, b), false)
  })
}
await test('sameUnion accepts identical text', () => {
  assert.equal(sameUnion('string', 'string'), true)
})

function unionReport(type: string): Report {
  return {
    schema: 1,
    exports: {
      BadgeVariant: { kind: 'type', type },
      value: { kind: 'value', type, typeOnly: true },
      Shape: { kind: 'interface', members: [{ name: 'variant', type, optional: true }] },
      XWidget: { kind: 'component' },
    },
    components: {
      XWidget: {
        props: [{ name: 'variant', type, required: false, default: '"solid"' }],
        events: [{ name: 'change', type, description: 'A change', deprecated: true }],
        slots: [{ name: 'default', type }],
        exposed: [{ name: 'variant', type }],
      },
    },
  }
}

await test('keepRecordedOrder preserves every matching union without mutating reports', () => {
  const previous = unionReport(unionPairs[0][0])
  const next = unionReport(unionPairs[0][1])
  const previousCopy = structuredClone(previous)
  const nextCopy = structuredClone(next)
  assert.deepEqual(keepRecordedOrder(next, previous), previous)
  assert.deepEqual(previous, previousCopy)
  assert.deepEqual(next, nextCopy)
})

for (const type of ['"solid" | "light"', '"solid" | "light" | "outline" | "new"']) {
  await test('keepRecordedOrder retains a real union change: ' + type, () => {
    const next = unionReport(type)
    assert.deepEqual(keepRecordedOrder(next, unionReport(unionPairs[0][0])), next)
  })
}

await test('keepRecordedOrder retains unmatched entries and all other metadata', () => {
  const previous = unionReport(unionPairs[0][0])
  const next = unionReport(unionPairs[0][1])
  next.exports.BadgeVariant = { kind: 'value', type: unionPairs[0][1] }
  next.exports.NewType = { kind: 'type', type: unionPairs[0][1] }
  const component = next.components.XWidget
  assert.ok(component)
  component.props.unshift({ name: 'new', type: unionPairs[0][1], required: true })
  const prop = component.props[1]
  assert.ok(prop)
  prop.required = true
  component.events = [{ name: 'new', type: unionPairs[0][1] }]
  const expected = structuredClone(next)
  const recordedComponent = previous.components.XWidget
  const expectedComponent = expected.components.XWidget
  assert.ok(recordedComponent && expectedComponent)
  const expectedProp = expectedComponent.props[1]
  assert.ok(expectedProp)
  assert.ok(previous.exports.value && previous.exports.Shape)
  expected.exports.value = previous.exports.value
  expected.exports.Shape = previous.exports.Shape
  expectedProp.type = unionPairs[0][0]
  expectedComponent.slots = recordedComponent.slots
  expectedComponent.exposed = recordedComponent.exposed
  assert.deepEqual(keepRecordedOrder(next, previous), expected)
})

await test('keepRecordedOrder accepts a missing previous report', () => {
  const next = unionReport(unionPairs[0][1])
  const result = keepRecordedOrder(next, null)
  assert.deepEqual(result, next)
  assert.notEqual(result, next)
})

await test('changesetVerdict accepts union reordering without a releasing changeset', () => {
  assert.deepEqual(
    changesetVerdict({
      base: JSON.stringify(unionReport(unionPairs[0][0])),
      current: JSON.stringify(unionReport(unionPairs[0][1])),
      changesets: [],
      added: new Set(),
    }),
    { ok: true, note: 'API report unchanged apart from union member order' },
  )
})

await test('changesetVerdict rejects a real type change without a releasing changeset', () => {
  assert.equal(
    changesetVerdict({
      base: JSON.stringify(unionReport(unionPairs[0][0])),
      current: JSON.stringify(unionReport('"solid" | "light"')),
      changesets: [],
      added: new Set(),
    }).ok,
    false,
  )
})

await test('status failure gives the process error precedence over output', () => {
  assert.equal(
    statusFailure({ error: new Error('spawn failed'), stderr: 'stderr', stdout: 'stdout' }),
    'spawn failed',
  )
})

await test('status failure preserves the changeset stdout reason without banners', () => {
  assert.equal(
    statusFailure({
      stderr: '',
      stdout:
        "🦋 changeset v3.0.3\n🦋 Some packages have been changed but no changesets were found. Run changeset add to resolve this error.\n🦋 If this change doesn't need a release, run changeset add --empty.\n🦋 Exited with code 1\n",
    }),
    "Some packages have been changed but no changesets were found. Run changeset add to resolve this error. If this change doesn't need a release, run changeset add --empty.",
  )
})

await test('status failure trims lines and puts stderr before stdout', () => {
  assert.equal(
    statusFailure({ stderr: '  🦋 first  \r\n\r\n second \r\n', stdout: '\n third \n' }),
    'first second third',
  )
})

await test('status failure falls back when both output streams are empty', () => {
  assert.equal(statusFailure({ stderr: '', stdout: '' }), 'changeset status did not write its output')
})

await test('lists added changesets with the exact diff and untracked argv', () => {
  const calls: string[][] = []
  addedChangesets((args) => {
    calls.push(args)
    return { status: 0, stdout: '', stderr: '' }
  }, 'base')
  assert.deepEqual(calls, [
    ['diff', '--name-only', '--diff-filter=A', 'base', '--', '.changeset'],
    ['ls-files', '--others', '--exclude-standard', '--', '.changeset'],
  ])
})

await test('returns changeset ids excluding README, non-Markdown and nested paths', () => {
  const run = (args: string[]) => ({
    status: 0,
    stdout:
      args[0] === 'diff'
        ? '.changeset/first.md\n.changeset/README.md\n.changeset/config.json\n.changeset/nested/no.md\n'
        : '.changeset/second.md\r\n.changeset/first.md\r\n.changeset/notes.txt\r\n',
    stderr: '',
  })
  assert.deepEqual(addedChangesets(run, 'base'), new Set(['first', 'second']))
})

await test('throws when either changeset listing fails', () => {
  for (const command of ['diff', 'ls-files']) {
    for (const status of [1, null]) {
      for (const stderr of ['listing failed', '']) {
        const run = (args: string[]) => ({
          status: args[0] === command ? status : 0,
          stdout: '',
          stderr,
        })
        assert.throws(() => addedChangesets(run, 'base'), {
          message: stderr || 'git changeset listing failed',
        })
      }
    }
  }
})

await test('returns null for an absent base report without running show', () => {
  const calls: string[][] = []
  const run = (args: string[]) => {
    calls.push(args)
    return { status: 0, stdout: '', stderr: '' }
  }
  assert.equal(reportAtBase(run, 'base'), null)
  assert.deepEqual(calls, [['ls-tree', '--name-only', 'base', '--', reportPath]])
})

await test('returns the listed base report content', () => {
  const calls: string[][] = []
  const run = (args: string[]) => {
    calls.push(args)
    return { status: 0, stdout: args[0] === 'ls-tree' ? reportPath + '\n' : 'content', stderr: '' }
  }
  assert.equal(reportAtBase(run, 'base'), 'content')
  assert.deepEqual(calls, [
    ['ls-tree', '--name-only', 'base', '--', reportPath],
    ['show', `base:${reportPath}`],
  ])
})

await test('throws when listing the base report fails', () => {
  for (const status of [1, null]) {
    for (const stderr of ['bad object', '']) {
      const calls: string[][] = []
      const run = (args: string[]) => {
        calls.push(args)
        return { status, stdout: '', stderr }
      }
      assert.throws(() => reportAtBase(run, 'base'), {
        message: stderr || 'git ls-tree failed',
      })
      assert.deepEqual(calls, [['ls-tree', '--name-only', 'base', '--', reportPath]])
    }
  }
})

await test('throws when showing a listed base report fails', () => {
  for (const status of [1, null]) {
    for (const stderr of ['corrupt object', '']) {
      const calls: string[][] = []
      const run = (args: string[]) => {
        calls.push(args)
        return args[0] === 'ls-tree'
          ? { status: 0, stdout: reportPath + '\n', stderr: '' }
          : { status, stdout: '', stderr }
      }
      assert.throws(() => reportAtBase(run, 'base'), {
        message: stderr || 'git show failed',
      })
      assert.deepEqual(calls, [
        ['ls-tree', '--name-only', 'base', '--', reportPath],
        ['show', `base:${reportPath}`],
      ])
    }
  }
})

await test('returns null for a real commit predating the API report', (t) => {
  const calls: string[][] = []
  const run = (args: string[]) => {
    calls.push(args)
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
    if (result.error) throw result.error
    return result
  }
  if (run(['cat-file', '-e', 'ac58bf6^{commit}']).status !== 0) {
    t.skip('historical commit is not in this clone')
    return
  }
  calls.length = 0
  assert.equal(reportAtBase(run, 'ac58bf6'), null)
  assert.deepEqual(calls, [['ls-tree', '--name-only', 'ac58bf6', '--', reportPath]])
})

await test('extracts only component exports in source order', () => {
  assert.deepEqual(
    componentExports(
      [
        "export { default as XWidget } from './components/XWidget.vue'",
        "export type { Shape } from './types'",
        "export { helper } from './helper'",
        "export { default as XPanel } from './components/XPanel.vue'",
      ].join('\n'),
    ),
    [
      { name: 'XWidget', file: './components/XWidget.vue' },
      { name: 'XPanel', file: './components/XPanel.vue' },
    ],
  )
})

await test('rejects an unsupported component export and names its line', () => {
  const line = "export { default as XPanel, foo } from './components/XPanel.vue'"
  assert.throws(
    () => componentExports(line),
    (error: unknown) => {
      assert.ok(error instanceof Error)
      assert.ok(error.message.includes(line))
      return true
    },
  )
})

await test('keeps only public fields, filters globals and sorts all arrays', () => {
  const member = (name: string, description = '') => ({
    name,
    type: 'string',
    description,
    tags: [],
    schema: 'string',
    declarations: [],
    getDeclarations: () => [],
    getTypeObject: () => {
      throw new Error('unused')
    },
  })
  const meta: ComponentMeta = {
    type: TypeMeta.Class,
    tags: [],
    props: [
      { ...member('z'), global: false, required: false },
      { ...member('global'), global: true, required: false },
      { ...member('a', 'A prop'), global: false, required: true, default: '"value"' },
    ],
    events: [
      { ...member('z'), signature: '()', schema: [] },
      { ...member('a', 'An event'), signature: '()', schema: [] },
    ],
    slots: [member('z'), member('a', 'A slot')],
    exposed: [member('z'), member('a', 'A member')],
  }
  assert.deepEqual(componentEntry(meta), {
    props: [
      { name: 'a', type: 'string', required: true, default: '"value"', description: 'A prop' },
      { name: 'z', type: 'string', required: false },
    ],
    events: [
      { name: 'a', type: 'string', description: 'An event' },
      { name: 'z', type: 'string' },
    ],
    slots: [
      { name: 'a', type: 'string', description: 'A slot' },
      { name: 'z', type: 'string' },
    ],
    exposed: [
      { name: 'a', type: 'string', description: 'A member' },
      { name: 'z', type: 'string' },
    ],
  })
})

await test('accepts an initial baseline without a release', () => {
  assert.deepEqual(changesetVerdict({ base: null, current: 'new', changesets: [], added: new Set() }), {
    ok: true,
    note: 'no API report at the base; this commit sets the baseline',
  })
})

await test('accepts an unchanged report without a release', () => {
  assert.deepEqual(changesetVerdict({ base: 'same', current: 'same', changesets: [], added: new Set() }), {
    ok: true,
    note: 'API report unchanged',
  })
})

const missingReleases: [string, { name: string; type: string }[]][] = [
  ['absent', []],
  ['none', [{ name: 'tabler-vue', type: 'none' }]],
  ['other package', [{ name: 'other-package', type: 'patch' }]],
]
for (const [label, releases] of missingReleases) {
  await test('rejects changed API with releases: ' + label, () => {
    assert.deepEqual(
      changesetVerdict({
        base: 'old',
        current: 'new',
        changesets: [{ id: 'new', releases }],
        added: new Set(['new']),
      }),
      {
        ok: false,
        message:
          'the public API changed (api-report.json) but no changeset releases tabler-vue: run pnpm changeset and pick a bump',
      },
    )
  })
}
for (const type of ['patch', 'minor', 'major']) {
  await test('accepts changed API with a package bump: ' + type, () => {
    assert.equal(
      changesetVerdict({
        base: 'old',
        current: 'new',
        changesets: [{ id: 'new', releases: [{ name: 'tabler-vue', type }] }],
        added: new Set(['new']),
      }).ok,
      true,
    )
  })
}

await test('builds the exact fixture report with resolved Vue types', () => {
  assert.deepEqual(buildReport(resolve(root, 'scripts/fixtures/api-report')), {
    schema: 1,
    exports: {
      XItem: {
        kind: 'interface',
        members: [
          { name: 'id', type: 'string', optional: false, readonly: true },
          { name: 'label', type: 'string | undefined', optional: true },
        ],
      },
      XPanel: { kind: 'component' },
      XTone: { kind: 'type', type: '"a" | "b"' },
      XWidget: { kind: 'component' },
      xHelper: { kind: 'value', type: '(n: number) => string' },
    },
    components: {
      XPanel: {
        props: [{ name: 'title', type: 'string | undefined', required: false }],
        events: [],
        slots: [],
        exposed: [],
      },
      XWidget: {
        props: [
          { name: 'as', type: '"button" | "a" | undefined', required: false, default: '"button"' },
          { name: 'label', type: 'string', required: true },
        ],
        events: [{ name: 'select', type: '[value: number]' }],
        slots: [{ name: 'default', type: '{ label: string; }' }],
        exposed: [{ name: 'focus', type: '() => void' }],
      },
    },
  })
})

await test('preserves the real button polymorphic prop exactly', () => {
  assert.deepEqual(
    buildReport(resolve(root, 'packages/tabler-vue')).components.TButton?.props.find(
      (prop) => prop.name === 'as',
    ),
    {
      name: 'as',
      type: '"button" | "a" | undefined',
      default: '"button"',
      required: false,
    },
  )
})

await test('formats using the report configuration with exactly one final newline', async () => {
  const report = buildReport(resolve(root, 'scripts/fixtures/api-report'))
  const formatted = await formatReport(report)
  assert.match(formatted, /[^\n]\n$/)
  assert.equal(
    await prettier.check(formatted, {
      ...(await prettier.resolveConfig(resolve(root, reportPath))),
      parser: 'json',
    }),
    true,
  )
})

async function fixtureCopy(run: (directory: string) => Promise<void>): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), 'api-report-fixture-'))
  try {
    await cp(resolve(root, 'scripts/fixtures/api-report'), directory, { recursive: true })
    const config = await readFile(join(directory, 'tsconfig.json'), 'utf8')
    const vuePath = '"../../../packages/tabler-vue/node_modules/vue"'
    assert.ok(config.includes(vuePath))
    await writeFile(
      join(directory, 'tsconfig.json'),
      config.replace(vuePath, JSON.stringify(resolve(root, 'packages/tabler-vue/node_modules/vue'))),
    )
    await run(directory)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

for (const line of [
  "export type { xHelper } from './extra.js'",
  "export { type xHelper } from './extra.js'",
]) {
  await test('detects a type-only re-export: ' + line, async () => {
    await fixtureCopy(async (directory) => {
      const before = buildReport(directory)
      const file = join(directory, 'src/index.ts')
      const source = await readFile(file, 'utf8')
      await writeFile(file, source.replace(', xHelper', '') + '\n' + line + '\n')
      const after = buildReport(directory)
      assert.notDeepEqual(after, before)
      assert.deepEqual(after.exports.xHelper, {
        kind: 'value',
        type: '(n: number) => string',
        typeOnly: true,
      })
    })
  })
}

for (const [name, source] of [
  ['XEnum', 'export enum XEnum { First, Second }'],
  ['XClass', 'export class XClass { value = 1 }'],
  ['ns', "export * as ns from './extra.js'"],
  ['XAlias', "import XWidget from './components/XPanel.vue'\nexport const XAlias = XWidget"],
] as const) {
  await test('rejects an unsupported export naming ' + name, async () => {
    await fixtureCopy(async (directory) => {
      await writeFile(join(directory, 'src/unsupported.ts'), source + '\n')
      const index = join(directory, 'src/index.ts')
      await writeFile(index, (await readFile(index, 'utf8')) + "\nexport * from './unsupported.js'\n")
      assert.throws(
        () => buildReport(directory),
        (error: unknown) => {
          assert.ok(error instanceof Error)
          assert.ok(error.message.includes(name))
          return true
        },
      )
    })
  })
}

for (const [name, source] of [
  ['XAlias', 'export const XAlias = XWidget'],
  ['XBag', 'export const XBag = { XWidget }'],
  ['XW', 'export type XW = typeof XWidget'],
  ['XTyped', "export interface XTyped { component: import('vue').Component<{ id: string }> }"],
] as const) {
  await test('rejects a slotted component type naming ' + name, async () => {
    await fixtureCopy(async (directory) => {
      await writeFile(
        join(directory, 'src/unsupported.ts'),
        "import XWidget from './components/XWidget.vue'\n" + source + '\n',
      )
      const index = join(directory, 'src/index.ts')
      await writeFile(index, (await readFile(index, 'utf8')) + "\nexport * from './unsupported.js'\n")
      assert.throws(() => buildReport(directory), {
        message: 'unsupported component type in export: ' + name,
      })
    })
  })
}

await test("accepts Vue's bare Component type in an interface member and a function", async () => {
  await fixtureCopy(async (directory) => {
    await writeFile(
      join(directory, 'src/opener.ts'),
      "import type { Component } from 'vue'\n" +
        'export interface XOpen { component: Component }\n' +
        'export function xOpen(component: Component): void { void component }\n',
    )
    const index = join(directory, 'src/index.ts')
    await writeFile(
      index,
      (await readFile(index, 'utf8')) +
        "\nexport { xOpen } from './opener.js'\nexport type { XOpen } from './opener.js'\n",
    )
    const report = buildReport(directory)
    assert.deepEqual(report.exports['XOpen'], {
      kind: 'interface',
      members: [{ name: 'component', type: 'Component', optional: false }],
    })
    assert.deepEqual(report.exports['xOpen'], { kind: 'value', type: '(component: Component) => void' })
  })
})

await test('detects narrowing an exported type alias', async () => {
  await fixtureCopy(async (directory) => {
    const before = buildReport(directory)
    const file = join(directory, 'src/extra.ts')
    await writeFile(file, (await readFile(file, 'utf8')).replace("'a' | 'b'", "'a'"))
    assert.notDeepEqual(buildReport(directory), before)
  })
})

await test('detects a required member added to an exported interface', async () => {
  await fixtureCopy(async (directory) => {
    const before = buildReport(directory)
    const file = join(directory, 'src/extra.ts')
    await writeFile(
      file,
      (await readFile(file, 'utf8')).replace('readonly id:', 'required: number; readonly id:'),
    )
    assert.notDeepEqual(buildReport(directory), before)
  })
})

await test('rejects component exports hidden behind a TypeScript barrel', async () => {
  await fixtureCopy(async (directory) => {
    await writeFile(
      join(directory, 'src/barrel.ts'),
      "export { default as XSneak } from './components/XPanel.vue'\n",
    )
    const index = join(directory, 'src/index.ts')
    for (const line of ["export { XSneak } from './barrel.js'", "export * from './barrel.js'"]) {
      await writeFile(index, line)
      assert.throws(() => buildReport(directory), /XSneak/)
    }
  })
})

await test('rejects a double-quoted Vue export line', () => {
  assert.throws(
    () => componentExports('export { default as XPanel } from "./components/XPanel.vue"'),
    /unsupported component export/,
  )
})

await test('keeps a component own class and style props', async () => {
  await fixtureCopy(async (directory) => {
    await writeFile(
      join(directory, 'src/components/XPanel.vue'),
      '<script setup lang="ts">\ndefineProps<{ class?: string; style?: string }>()\n</script>\n<template><div /></template>',
    )
    assert.deepEqual(buildReport(directory).components.XPanel?.props, [
      { name: 'class', type: 'string | undefined', required: false },
      { name: 'style', type: 'string | undefined', required: false },
    ])
  })
})

await test('records a deprecated fixture prop with its tag text', async () => {
  await fixtureCopy(async (directory) => {
    await writeFile(
      join(directory, 'src/components/XPanel.vue'),
      '<script setup lang="ts">\ndefineProps<{\n/** @deprecated use label */\ntitle?: string\n}>()\n</script>\n<template><div /></template>',
    )
    assert.deepEqual(buildReport(directory).components.XPanel?.props, [
      { name: 'title', type: 'string | undefined', required: false, deprecated: 'use label' },
    ])
  })
})

await test('records deprecation text or true across all component member kinds', () => {
  const member = {
    name: 'old',
    type: 'string',
    description: '',
    tags: [{ name: 'deprecated' }],
    declarations: [],
    getDeclarations: () => [],
    getTypeObject: () => {
      throw new Error('unused')
    },
    schema: 'string',
  }
  assert.deepEqual(
    componentEntry({
      type: TypeMeta.Class,
      tags: [],
      props: [{ ...member, global: false, required: false }],
      events: [
        { ...member, signature: '()', schema: [], tags: [{ name: 'deprecated', text: 'use select' }] },
      ],
      slots: [member],
      exposed: [member],
    }),
    {
      props: [{ name: 'old', type: 'string', required: false, deprecated: true }],
      events: [{ name: 'old', type: 'string', deprecated: 'use select' }],
      slots: [{ name: 'old', type: 'string', deprecated: true }],
      exposed: [{ name: 'old', type: 'string', deprecated: true }],
    },
  )
})

await test('rejects a releasing changeset that was not added on the branch', () => {
  assert.equal(
    changesetVerdict({
      base: 'old',
      current: 'new',
      changesets: [{ id: 'old-release', releases: [{ name: 'tabler-vue', type: 'minor' }] }],
      added: new Set(),
    }).ok,
    false,
  )
})

function cli(args: string[], variables: Record<string, string> = {}) {
  const env = { ...process.env }
  delete env.TABLER_VUE_API_BASE
  delete env.TABLER_VUE_STRICT
  return spawnSync(process.execPath, [resolve(root, 'scripts/api-report.ts'), ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...env, ...variables },
  })
}

await test('CLI rejects an unknown argument', () => {
  assert.equal(cli(['--unknown']).status, 2)
})
await test('CLI rejects an option-like base ref', () => {
  assert.equal(cli(['--check'], { TABLER_VUE_API_BASE: '-x' }).status, 2)
})
await test('CLI fails for an explicitly unresolved base', () => {
  const result = cli(['--check'], { TABLER_VUE_API_BASE: 'no-such-ref-xyz' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /api-report: TABLER_VUE_API_BASE does not resolve: no-such-ref-xyz/)
})
await test('CLI strict mode ignores an unresolved base override', () => {
  const result = cli(['--check'], { TABLER_VUE_API_BASE: 'no-such-ref-xyz', TABLER_VUE_STRICT: '1' })
  const output = result.stdout + result.stderr
  const withoutOverride = cli(['--check'], { TABLER_VUE_STRICT: '1' })
  assert.doesNotMatch(output, /does not resolve/)
  assert.doesNotMatch(output, /no-such-ref-xyz/)
  assert.match(output, /api-report: strict mode ignores TABLER_VUE_API_BASE/)
  assert.equal(result.status, withoutOverride.status)
  assert.equal(
    output.replace(/^api-report: strict mode ignores TABLER_VUE_API_BASE\r?\n/m, ''),
    withoutOverride.stdout + withoutOverride.stderr,
  )
})

await test('CLI sanitises component names from a stale committed report', async () => {
  const file = resolve(root, reportPath)
  const original = await readFile(file, 'utf8')
  try {
    const previous: unknown = JSON.parse(original)
    assert.ok(typeof previous === 'object' && previous !== null && 'components' in previous)
    assert.ok(typeof previous.components === 'object' && previous.components !== null)
    Object.assign(previous.components, {
      ['X\u001b\u0085Bad']: { props: [], events: [], slots: [], exposed: [] },
    })
    await writeFile(file, JSON.stringify(previous))
    const result = cli(['--check'])
    assert.equal(result.status, 1)
    assert.doesNotMatch(result.stdout + result.stderr, /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/)
    assert.match(result.stderr, /X Bad/)
  } finally {
    await writeFile(file, original)
  }
})

await test('CLI preserves recorded union order in check and write modes', async () => {
  const file = resolve(root, reportPath)
  const original = await readFile(file, 'utf8')
  try {
    const report = JSON.parse(original) as Report
    report.exports.BadgeVariant = { kind: 'type', type: '"outline" | "light" | "solid"' }
    const reordered = await prettier.format(JSON.stringify(report), {
      ...(await prettier.resolveConfig(file)),
      parser: 'json',
    })
    assert.notEqual(reordered, original)
    await writeFile(file, reordered)
    const checked = cli(['--check'])
    assert.equal(checked.status, 0, checked.stdout + checked.stderr)
    const written = cli([])
    assert.equal(written.status, 0, written.stdout + written.stderr)
    assert.equal(await readFile(file, 'utf8'), reordered)
  } finally {
    await writeFile(file, original)
  }
})
