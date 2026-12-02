import { ESLint } from 'eslint'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const eslint = new ESLint({ cwd: root })
let directory: string
let vuePath: string

beforeAll(async () => {
  directory = await mkdtemp(join(root, 'packages/tabler-vue/src/lint-probe-'))
  await writeFile(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      extends: '../../tsconfig.json',
      compilerOptions: { jsx: 'preserve' },
      include: ['*.ts', '*.tsx', '*.jsx', '*.vue'],
    }),
  )
  vuePath = join(directory, 'RuleProbe.vue')
  await writeFile(vuePath, '<template><div /></template>')
  // The first lint pays ESLint's cold start, which must not count against a case's 5 s.
  await eslint.lintText('<template><div /></template>', { filePath: vuePath })
  await eslint.lintText('export {}\n', { filePath: join(directory, 'probe.js') })
}, 30_000)

afterAll(async () => {
  await rm(directory, { recursive: true, force: true })
})

test.each([
  [
    'template next-line disable',
    '<!-- eslint-disable-next-line vue/no-v-html -->\n<div v-html="x" />',
    'vue/no-v-html',
  ],
  ['template disable', '<!-- eslint-disable --><div :innerHTML="x" />', 'vue/no-restricted-syntax'],
  ['outer binding', '<div v-bind:outer-html="x" />', 'vue/no-restricted-syntax'],
  ['dynamic binding', '<div v-bind:[n]="x" />', 'vue/no-restricted-syntax'],
  ['srcdoc binding', '<iframe :srcdoc="x" />', 'vue/no-restricted-syntax'],
  ['computed template assignment', '<div @click="el[\'innerHTML\'] = x" />', 'vue/no-restricted-syntax'],
  [
    'template insertion',
    '<div @click="el.insertAdjacentHTML(\'beforeend\', x)" />',
    'vue/no-restricted-syntax',
  ],
  ['template assign', '<div @click="Object.assign(el, { innerHTML: x })" />', 'vue/no-restricted-syntax'],
  ['className template', '<div :className="`btn-${x}`" />', 'local/literal-classes'],
  ['object class template', '<div v-bind="{ class: `btn-${x}` }" />', 'local/literal-classes'],
  ['array class template', '<div :class="[`btn-${x}`]" />', 'local/literal-classes'],
  ['computed class key', '<div :class="{ [\'btn-\' + x]: true }" />', 'local/literal-classes'],
  ['v-html', '<div v-html="x" />', 'vue/no-v-html'],
  [':innerHTML', '<div :innerHTML="x" />', 'vue/no-restricted-syntax'],
  ['object bind HTML', '<div v-bind="{ innerHTML: x }" />', 'vue/no-restricted-syntax'],
  ['template assignment', '<div @click="el.innerHTML = x" />', 'vue/no-restricted-syntax'],
  ['class template', '<div :class="`btn-${x}`" />', 'local/literal-classes'],
  ['class concatenation', '<div :class="\'btn-\' + x" />', 'local/literal-classes'],
  ['class call', "<div :class=\"['btn', x].join('-')\" />", 'local/literal-classes'],
])('rejects %s', async (_name, template, rule) => {
  const results = await eslint.lintText(`<template>${template}</template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: rule, severity: 2 })]),
  )
})

test.each([
  ['contextual fragment', 'range.createContextualFragment(x)'],
  ['unsafe HTML', 'el.setHTMLUnsafe(x)'],
  ['unsafe parsing', 'Document.parseHTMLUnsafe(x)'],
  ['computed insertion', "el['insertAdjacentHTML']('beforeend', x)"],
  ['indirect insertion', "el.insertAdjacentHTML.call(el, 'beforeend', x)"],
  ['document write', 'document.write(x)'],
  ['nested document writeln', 'window.document.writeln(x)'],
  ['computed document write', "document['write'](x)"],
  ['nested computed document write', "window.document['write'](x)"],
  ['destructured document write', 'const { write } = document'],
  ['outer assignment', 'el.outerHTML = x'],
  ['quoted HTML key', "Object.assign(el, { 'innerHTML': x })"],
  ['computed HTML key', "Object.assign(el, { ['innerHTML']: x })"],
  ['srcdoc assignment', 'el.srcdoc = x'],
  ['computed srcdoc assignment', "el['srcdoc'] = x"],
  ['srcdoc property', 'Object.assign(el, { srcdoc: x })'],
  ['srcdoc attribute', "el.setAttribute('SrCdOc', x)"],
  ['reflect HTML', "Reflect.set(el, 'innerHTML', x)"],
  ['object HTML definition', "Object.defineProperty(el, 'outerHTML', { value: x })"],
  ['reflect srcdoc', "Reflect.set(el, 'srcdoc', x)"],
  ['DOM assignment', 'el.innerHTML = x'],
  ['computed assignment', "el['innerHTML'] = x"],
  ['render HTML', "h('div', { innerHTML: x })"],
  ['HTML insertion', "el.insertAdjacentHTML('beforeend', x)"],
  ['inline disable', '// eslint-disable-next-line\nel.innerHTML = x'],
])('rejects %s', async (_name, script) => {
  const results = await eslint.lintText(script, {
    filePath: join(directory, 'probe.js'),
  })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'no-restricted-syntax', severity: 2 })]),
  )
})

test('accepts a clean control without errors or warnings', async () => {
  const results = await eslint.lintText('<template><div class="badge">Ready</div></template>', {
    filePath: vuePath,
  })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})

// Script restrictions also apply to template expressions.
test.each([
  'range.createContextualFragment(x)',
  "el['setHTMLUnsafe'](x)",
  'Document.parseHTMLUnsafe(x)',
  'document.write(x)',
  'window.document.writeln(x)',
  "document['write'](x)",
  "window.document['writeln'](x)",
  'el.outerHTML = x',
  "Object.assign(el, { 'innerHTML': x })",
  "Object.assign(el, { ['innerHTML']: x })",
  'el.srcdoc = x',
  "el['srcdoc'] = x",
  'Object.assign(el, { srcdoc: x })',
  "el.setAttribute('srcdoc', x)",
  "Reflect.set(el, 'innerHTML', x)",
])('rejects template sink %s', async (expression) => {
  const results = await eslint.lintText(`<template><div @click="${expression}" /></template>`, {
    filePath: vuePath,
  })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'vue/no-restricted-syntax', severity: 2 })]),
  )
})

test.each(['ts', 'vue'])('rejects HTML sinks in %s scripts', async (extension) => {
  const script = "document['write']('text')"
  const code =
    extension === 'vue' ? `<script setup lang="ts">${script}</script><template><div /></template>` : script
  const filePath = join(directory, `typed-probe.${extension}`)
  await writeFile(filePath, code)
  const results = await eslint.lintText(code, { filePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'no-restricted-syntax', severity: 2 })]),
  )
})

test.each([
  ':class="{ active: isOn(x) }"',
  ':class="{ active: `value-${x}` }"',
  ':class="{ active: x + y }"',
  'v-bind="{ class: { active: isOn(x) } }"',
])('allows class object conditions %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})

// String sinks and dynamic keys are forbidden regardless of their eventual use.
const sinkNames =
  'innerHTML outerHTML srcdoc insertAdjacentHTML createContextualFragment setHTMLUnsafe parseHTMLUnsafe'.split(
    ' ',
  )
const indirectSinks = [
  ...sinkNames.flatMap((name) => [
    `consume('${name.toUpperCase()}')`,
    'consume(`' + name.toUpperCase() + '`)',
  ]),
  'el.srcDoc = x',
  'consume({ srcDoc: x })',
  "el.setAttributeNS(null, 'SrCdOc', x)",
  'iframe.contentDocument.write(x)',
  'el.ownerDocument.writeln(x)',
  "window['document'].write(x)",
  "window['CONTENTDOCUMENT']['writeln'](x)",
  'const { write } = anything',
  "const { 'writeln': saved } = anything",
]
test.each(indirectSinks)('rejects indirect script sink %s', async (script) => {
  const results = await eslint.lintText(script, { filePath: join(directory, 'probe.js') })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'no-restricted-syntax', severity: 2 })]),
  )
})
test.each(indirectSinks.filter((script) => !script.startsWith('const ')))(
  'rejects indirect template sink %s',
  async (expression) => {
    const results = await eslint.lintText(`<template><div @click="${expression}" /></template>`, {
      filePath: vuePath,
    })
    expect(results.flatMap((result) => result.messages)).toEqual(
      expect.arrayContaining([expect.objectContaining({ ruleId: 'vue/no-restricted-syntax', severity: 2 })]),
    )
  },
)
test.each([
  ':srcDoc="x"',
  ':innerHTML-="x"',
  ':--src-doc--="x"',
  ':SRCDOC="x"',
  ':inner-h-t-m-l="x"',
  ':OUTER-H-T-M-L="x"',
  ':title.camel="x"',
  'v-bind.camel="x"',
])('rejects bind route %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'vue/no-restricted-syntax', severity: 2 })]),
  )
})
test.each([
  ':CLASS="`btn-${x}`"',
  ':class="ok ? `btn-${x}` : \'btn\'"',
  ":class=\"ok ? 'btn' : 'btn-' + x\"",
  ':class="ok && `btn-${x}`"',
  ':class="ok || makeClass(x)"',
  ':class="ok ?? `btn-${x}`"',
  ':class="(`btn-${x}` as string)"',
  ':class="(`btn-${x}` satisfies string)"',
  ':class="(`btn-${x}`)!"',
  ':class="[ok ? [(`btn-${x}` as string)!] : \'btn\']"',
  'v-bind="{ CLASS: ok && `btn-${x}` }"',
])('rejects wrapped class position %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'local/literal-classes', severity: 2 })]),
  )
})
test('allows a static class template literal', async () => {
  const results = await eslint.lintText('<template><div :class="`btn`" /></template>', { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})

const memberSinks = [
  'consume(el.innerHTML)',
  'consume(el.OUTERhtml)',
  'consume(el.srcDoc)',
  "consume(el['SRCdoc'])",
  '({ value: el.innerHTML } = source)',
  'for (el.outerHTML of values) {}',
  'alias.write(x)',
  "alias['writeln'](x)",
  "document.execCommand('insertHTML', false, x)",
]
test.each(memberSinks)('rejects member route %s in scripts and templates', async (code) => {
  for (const [source, filePath, ruleId] of [
    [code, join(directory, 'probe.js'), 'no-restricted-syntax'],
    [`<template><div @click="${code}" /></template>`, vuePath, 'vue/no-restricted-syntax'],
  ] as const) {
    const results = await eslint.lintText(source, { filePath })
    expect(results.flatMap((result) => result.messages)).toEqual(
      expect.arrayContaining([expect.objectContaining({ ruleId, severity: 2 })]),
    )
  }
})

const foldedSinks = [
  "document.execCommand((0, 'insert' + 'HTML'), false, 'x')",
  "el['inner' + 'HTML'] = x",
  "const k = 'inner'; function run() { consume(k + 'HTML') }; run()",
  "const k = 'inner' + 'HTML'",
  "consume(['inner', 'HTML'].join(''))",
  "consume(`inner${'HTML'}`)",
  "consume('src'.concat('doc'))",
  "Reflect.set(el, 'inner' + 'HTML', x)",
  "el.setAttribute('src' + 'doc', x)",
  "const a = 'inner'; const b = a; consume(b + 'HTML')",
  "consume(['innerHTML'].join())",
  "consume('OUTER'.concat('HTML'))",
]
test.each([
  "el.setAttribute(('inner' + 'HTML') as string, x)",
  "el.setAttribute(('inner' + 'HTML') satisfies string, x)",
  "document.execCommand(`insert${'HTML'}`!, false, x)",
  "<template><div @click=\"el.setAttribute(('inner' + 'HTML') as string, x)\" /></template>",
])('rejects wrapped sink %s', async (code) => {
  const filePath = code.startsWith('<') ? vuePath : join(directory, 'wrapped.ts')
  await writeFile(filePath, code)
  const results = await eslint.lintText(code, { filePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ ruleId: 'local/no-static-sink-strings', severity: 2 }),
    ]),
  )
})
test.each(foldedSinks)('rejects folded sink %s', async (code) => {
  const results = await eslint.lintText(code, { filePath: join(directory, 'probe.js') })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ ruleId: 'local/no-static-sink-strings', severity: 2 }),
    ]),
  )
})
test.each(foldedSinks.filter((code) => !code.startsWith('const ')))(
  'rejects folded template sink %s',
  async (code) => {
    const results = await eslint.lintText(`<template><div @click="${code}" /></template>`, {
      filePath: vuePath,
    })
    expect(results.flatMap((result) => result.messages)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ruleId: 'local/no-static-sink-strings', severity: 2 }),
      ]),
    )
  },
)
test.each([
  ':class="`btn-${x}` || \'b\'"',
  ':class="x ? \'a\' : (0, `btn-${x}`)"',
  ':class="[...[`btn-${x}`]]"',
  ':class="{ ...{ [`btn-${x}`]: true } }"',
])('rejects remaining class route %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'local/literal-classes', severity: 2 })]),
  )
})
test.each([
  "const k = 'inner' + 'Text'; void k",
  'const arr = [1]; const i = 0; void arr[i + 1]',
  'const el = { textContent: 1 }; void el.textContent',
  'const alias = { read() {} }; alias.read()',
  "const k = 'src'.concat('set'); void k",
  "const k = ['inner', 'Text'].join(''); void k",
  "const k = `inner${'Text'}`; void k",
  "const k = 'a'; const other = k + 'b'; void other",
])('accepts clean script route %s', async (code) => {
  const results = await eslint.lintText(code, { filePath: join(directory, 'probe.js') })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})
test.each([
  ":class=\"'a' || 'b'\"",
  ":class=\"x ? 'a' : (0, 'b')\"",
  ':class="[...[\'a\']]"',
  ':class="{ ...{ a: true } }"',
  '@click="arr[i + 1]"',
  '@click="el.textContent"',
  '@click="alias.read(x)"',
  "@click=\"consume('inner' + 'Text')\"",
])('accepts clean template route %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})
test.each('innerHTML OUTERhtml srcdoc dangerouslySetInnerHTML title'.split(' '))(
  'checks JSX attribute %s',
  async (name) => {
    const code = `const probe = <div ${name}="value" />; void probe`
    const filePath = join(directory, 'jsx-probe.tsx')
    await writeFile(filePath, code)
    const results = await eslint.lintText(code, { filePath })
    expect(results.flatMap((result) => result.messages).some((message) => message.fatal)).toBe(false)
    const restricted = results
      .flatMap((result) => result.messages)
      .filter((message) => message.ruleId === 'no-restricted-syntax')
    expect(restricted.length > 0).toBe(name !== 'title')
  },
)
test.each('innerHTML textContent'.split(' '))('checks non-null target %s', async (name) => {
  const code = `declare const el: { ${name}: string } | null; el!.${name} = 'value'`
  const filePath = join(directory, 'nonnull-probe.ts')
  await writeFile(filePath, code)
  const results = await eslint.lintText(code, { filePath })
  expect(results.flatMap((result) => result.messages).some((message) => message.fatal)).toBe(false)
  const restricted = results
    .flatMap((result) => result.messages)
    .filter((message) => message.ruleId === 'no-restricted-syntax')
  expect(restricted.length > 0).toBe(name !== 'textContent')
})

const computedWrites = [
  'document[`write`](x)',
  'document[`writeln`](x)',
  "document['wr' + 'ite'](x)",
  "const w = 'write'; document[w](x)",
  "consume({ ['wr' + 'ite']: x })",
  'consume({ [`WRITELN`]: x })',
  "el['' + '' + 'i' + 'n' + 'n' + 'e' + 'r' + 'H' + 'T' + 'M' + 'L'] = x",
]
test.each(computedWrites)('rejects fix7 computed sink %s in scripts and templates', async (code) => {
  for (const [source, filePath] of [
    [code, join(directory, 'probe.js')],
    [`<template><div @click="${code}" /></template>`, vuePath],
  ] as const) {
    const results = await eslint.lintText(source, { filePath })
    expect(results.flatMap((result) => result.messages)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ruleId: 'local/no-static-sink-strings', severity: 2 }),
      ]),
    )
  }
})
test.each([
  ':class="String.raw`btn-${x}`"',
  ':class="fn?.(x)"',
  ':class="(c = `btn-${x}`)"',
  'v-bind="{ ...{ class: `btn-${x}` } }"',
])('rejects fix7 class position %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'local/literal-classes', severity: 2 })]),
  )
})
test.each([
  "const document = { read() {} }; const w = 'read'; document[w]()",
  'const navigator = { clipboard: {} }; navigator.clipboard.write([])',
  'const navigator = { clipboard: {} }; navigator.clipboard[`write`]([])',
  "const document = { reader: 1 }; void document['rea' + 'der']",
])('accepts fix7 script control %s', async (code) => {
  const results = await eslint.lintText(code, { filePath: join(directory, 'probe.js') })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})
test.each([
  '@click="navigator.clipboard.write([item])"',
  '@click="navigator.clipboard[`write`]([item])"',
  '@click="document[`read`](x)"',
  "@click=\"consume({ ['read' + 'er']: x })\"",
  ':class="(c = \'btn\')"',
  'v-bind="{ ...{ class: \'btn\' } }"',
])('accepts fix7 template control %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})
test.each([
  [
    'packages/tabler-vue/test/sink-control.js',
    "const el = { innerHTML: 'x' }; const expect = (x) => x; expect(el.innerHTML)",
  ],
  [
    'scripts/sink-control.js',
    "const process = { stdout: { write(x) { return x } } }; process.stdout.write('x')",
  ],
])('allows sinks outside library source at %s', async (filePath, code) => {
  const results = await eslint.lintText(code, { filePath: join(root, filePath) })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})

// Fix-up 9 keeps the guards useful for ordinary source without claiming a sandbox.
test.each(['tsx', 'jsx'])('checks fix9 JSX sinks and control in %s', async (extension) => {
  for (const name of ['innerHTML', 'title']) {
    const code = `const x = 'value'; const probe = <div ${name}={x} />; void probe`
    const filePath = join(directory, `fix9-probe.${extension}`)
    await writeFile(filePath, code)
    const results = await eslint.lintText(code, { filePath })
    const messages = results.flatMap((result) => result.messages)
    expect(messages.some((message) => message.fatal)).toBe(false)
    if (name === 'title')
      expect(
        messages.filter((message) => /restricted-syntax|no-static-sink-strings/.test(message.ruleId ?? '')),
      ).toEqual([])
    else
      expect(messages).toEqual(
        expect.arrayContaining([expect.objectContaining({ ruleId: 'no-restricted-syntax', severity: 2 })]),
      )
  }
})

test.each([
  '({ clipboard: document }).clipboard.write(x)',
  "o['clipboard'].write(x)",
  '({ clipboard: document }).clipboard[`write`](x)',
  "o['clipboard'][`write`](x)",
])('rejects fix9 clipboard lookalike %s', async (code) => {
  for (const [source, filePath] of [
    [code, join(directory, 'probe.js')],
    [`<template><div @click="${code}" /></template>`, vuePath],
  ] as const) {
    const results = await eslint.lintText(source, { filePath })
    const ruleId = code.includes('`write`')
      ? 'local/no-static-sink-strings'
      : filePath === vuePath
        ? 'vue/no-restricted-syntax'
        : 'no-restricted-syntax'
    expect(results.flatMap((result) => result.messages)).toEqual(
      expect.arrayContaining([expect.objectContaining({ ruleId, severity: 2 })]),
    )
  }
})

test.each(['navigator.clipboard', 'window.navigator.clipboard'])(
  'accepts fix9 exact clipboard receiver %s',
  async (receiver) => {
    for (const method of ['write', 'writeln', '[`write`]', '[`writeln`]']) {
      const member = method.startsWith('[') ? method : `.${method}`
      const code = `const navigator = { clipboard: {} }; const window = { navigator }; ${receiver}${member}([]); void window`
      const results = await eslint.lintText(code, { filePath: join(directory, 'probe.js') })
      expect(results.flatMap((result) => result.messages)).toEqual([])
      const template = await eslint.lintText(
        `<template><div @click="${receiver}${member}([])" /></template>`,
        { filePath: vuePath },
      )
      expect(template.flatMap((result) => result.messages)).toEqual([])
    }
  },
)

test.each([
  "const a = 'inner' as const; el[`${a}HTML`] = x",
  "const a = 'inner' satisfies string; el[`${a}HTML`] = x",
  "const a = 'inner'; el[`${a!}HTML`] = x",
  "document[('x', 'write')](x)",
  "document[0 || 'write'](x)",
  "document[c ? 'write' : 'x'](x)",
  "document[c ? 'x' : 'writeln'](x)",
  "document['write' && c](x)",
  "el[c ? 'inner' + 'HTML' : 'x'] = x",
])('rejects fix9 wrapped sink %s', async (code) => {
  const filePath = join(directory, 'fix9-wrapped.ts')
  await writeFile(filePath, code)
  const results = await eslint.lintText(code, { filePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ ruleId: 'local/no-static-sink-strings', severity: 2 }),
    ]),
  )
})

test.each([
  "const a = 'inner' as const; const el = { innerText: '' }; el[`${a}Text`] = 'x'",
  "const a = 'inner' satisfies string; void `${a}Text`",
  "const a = 'inner'; void `${a!}Text`",
  "const document = { read() {} }; document[('x', 'read')]()",
  "const document = { read() {} }; document[0 || 'read']()",
  "const c = true; const document = { read() {}, x() {} }; document[c ? 'read' : 'x']()",
])('accepts fix9 wrapped sink control %s', async (code) => {
  const filePath = join(directory, 'fix9-wrapped.ts')
  await writeFile(filePath, code)
  const results = await eslint.lintText(code, { filePath })
  // Unrelated TypeScript diagnostics do not weaken the sink-rule control.
  expect(
    results
      .flatMap((result) => result.messages)
      .filter(
        (message) => message.fatal || /restricted-syntax|no-static-sink-strings/.test(message.ruleId ?? ''),
      ),
  ).toEqual([])
})

test.each([
  ':class="(c += \'x\')"',
  ':class="(c *= 2)"',
  ':class="new String(`btn-${x}`)"',
  'v-bind="a ? { class: `btn-${x}` } : {}"',
  'v-bind="{ ...(a ? { class: `btn-${x}` } : {}) }"',
  'v-bind="{ class: `btn-${x}` } as any"',
  'v-bind="{ [`class`]: `btn-${x}` }"',
  'v-bind="a || { class: `btn-${x}` }"',
  'v-bind="(a, { class: `btn-${x}` })"',
  'v-bind="{ ...({ class: `btn-${x}` } satisfies object) }"',
  'v-bind="({ class: `btn-${x}` })!"',
  "v-bind=\"{ ['cl' + 'ass']: `btn-${x}` }\"",
])('rejects fix9 class position %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'local/literal-classes', severity: 2 })]),
  )
})

test.each([
  ':class="(c = \'btn\')"',
  ':class="{ active: new Boolean(x) }"',
  'v-bind="a ? { class: \'btn\' } : {}"',
  'v-bind="{ ...(a ? { class: \'btn\' } : {}) }"',
  'v-bind="{ class: \'btn\' } as any"',
  'v-bind="{ [`class`]: \'btn\' }"',
  'v-bind="a || { class: \'btn\' }"',
  'v-bind="(a, { class: \'btn\' })"',
  'v-bind="{ ...({ class: \'btn\' } satisfies object) }"',
  'v-bind="({ class: \'btn\' })!"',
  "v-bind=\"{ ['cl' + 'ass']: 'btn' }\"",
])('accepts fix9 class control %s', async (binding) => {
  const results = await eslint.lintText(`<template><div ${binding} /></template>`, { filePath: vuePath })
  expect(results.flatMap((result) => result.messages)).toEqual([])
})

test.each<[string, string, boolean, (string | string[])?]>([
  ["import 'vuex'", 'ts', true],
  ["import 'vue-router'", 'ts', true],
  ["import '@tabler/core-evil'", 'ts', true],
  ["import '@tabler/icons'", 'ts', true],
  ["import 'node:fs'", 'ts', true],
  ["import 'x'", 'ts', true],
  ["import type { BrowserPage } from 'vitest/browser'; export type Probe = BrowserPage", 'ts', true],
  ["export * from 'x'", 'ts', true],
  ["import('x')", 'ts', true],
  ["import('vuex')", 'ts', true],
  ["import('@tabler/core-evil')", 'ts', true],
  ["import '../../../node_modules/x'", 'ts', true, ['no-restricted-imports', 'no-restricted-syntax']],
  ["import '../../NODE_MODULES/@tabler/core/dist/js/tabler.esm.js'", 'ts', true, 'no-restricted-syntax'],
  [
    "void import('../../NODE_MODULES/@tabler/core/dist/js/tabler.esm.js')",
    'ts',
    true,
    'no-restricted-syntax',
  ],
  [
    "export * from '../../NODE_MODULES/@tabler/core/dist/js/tabler.esm.js'",
    'ts',
    true,
    'no-restricted-syntax',
  ],
  [
    "export { default as probe } from '../../NODE_MODULES/@tabler/core/dist/js/tabler.esm.js'",
    'ts',
    true,
    'no-restricted-syntax',
  ],
  ["import '../../Node_Modules/@tabler/core/dist/js/tabler.esm.js'", 'ts', true, 'no-restricted-syntax'],
  [
    "void import('../../Node_Modules/@tabler/core/dist/js/tabler.esm.js')",
    'ts',
    true,
    'no-restricted-syntax',
  ],
  [
    "export * from '../../Node_Modules/@tabler/core/dist/js/tabler.esm.js'",
    'ts',
    true,
    'no-restricted-syntax',
  ],
  [
    "export { default as probe } from '../../Node_Modules/@tabler/core/dist/js/tabler.esm.js'",
    'ts',
    true,
    'no-restricted-syntax',
  ],
  ["import('../../node_modules/@tabler/core/dist/js/tabler.esm.js')", 'ts', true, 'no-restricted-syntax'],
  [
    '<script setup lang="ts">import type { BrowserPage } from \'vitest/browser\'; const probe: BrowserPage | undefined = undefined; void probe</script>',
    'vue',
    true,
  ],
  ["import 'x'", 'js', true],
  ["import 'vue'", 'ts', false],
  ["import '@tabler/core'", 'ts', true],
  ["import('@tabler/core')", 'ts', true],
  ["import('@tabler/core/js/src/datepicker')", 'ts', false],
  ["import('@tabler/core/js/src/bootstrap')", 'ts', true],
  ["import('@tabler/core/js/tabler')", 'ts', true],
  ["import('@tabler/core/js/src/dropdown')", 'ts', true],
  ["import '@tabler/core/js/src/bootstrap/dropdown'", 'ts', true],
  ["import('@tabler/core/js/src/datepicker.ts')", 'ts', true],
  ["import('@tabler/core/js/src/otp-input')", 'ts', false],
  ["import type Datepicker from '@tabler/core/js/src/datepicker'", 'ts', false],
  ["import type { Dropdown } from '@tabler/core/js/src/bootstrap'", 'ts', false],
  [
    "import { type Datepicker } from '@tabler/core'",
    'ts',
    true,
    '@typescript-eslint/no-import-type-side-effects',
  ],
  ['import(`@tabler/core`)', 'ts', true],
  ['import(name)', 'ts', true],
  ["import('@tabler/core/dist/js/tabler.esm.js')", 'ts', true],
  ["import '@tabler/core/dist/js/tabler.esm.js'", 'ts', true],
  ["import type { Datepicker } from '@tabler/core'", 'ts', false],
  ["import '@tabler/core/dist/css/tabler.min.css'", 'ts', false],
  ["import '@tabler/core/dist/css/tabler-vendors.css'", 'ts', false],
  ["import('@tabler/core/js/src/sparkline')", 'ts', false],
  ["import '@tabler/core/dist/libs/hugerte/hugerte.min.js'", 'ts', true],
  ["import('@tabler/core/dist/libs/fullcalendar/index.global.min.js')", 'ts', true],
  ...[
    '@tabler/core/./js/src/bootstrap',
    '@tabler/core//js/src/bootstrap',
    '@tabler/core/dist/../js/src/bootstrap',
    '@tabler/core/dist//x.css',
    '@tabler/core/dist/./x.css',
    '@tabler/core/dist/../x.css',
    '@tabler/core/dist/css/.hidden.css',
    '@tabler/core/dist/css/x.CSS',
  ].flatMap<[string, string, boolean]>((id) => [
    [`import '${id}'`, 'ts', true],
    [`import('${id}')`, 'ts', true],
  ]),
  ["import '@tabler/core/js/src/Datepicker'", 'ts', true],
  ["export { type Dropdown } from '@tabler/core/js/src/bootstrap'", 'ts', true, 'no-restricted-syntax'],
  ["export { type X } from '@tabler/core'", 'ts', true, 'no-restricted-syntax'],
  ["export * from '@tabler/core/js/src/datepicker'", 'ts', true, 'no-restricted-syntax'],
  ["const x = require('@tabler/core/js/src/bootstrap')", 'ts', true, 'no-restricted-syntax'],
  ["require('./x')", 'ts', true, 'no-restricted-syntax'],
  [
    "import.meta.glob('../../node_modules/@tabler/core/js/src/*.ts', { eager: true })",
    'ts',
    true,
    'no-restricted-syntax',
  ],
  [
    `<script setup lang="ts">import.meta.glob('../../node_modules/@tabler/core/js/src/*.ts', { eager: true })</script>`,
    'vue',
    true,
    'no-restricted-syntax',
  ],
  ["import './x'", 'ts', false],
  ["import '../x'", 'ts', false],
  ["import('./x')", 'ts', false],
  ["import('vue')", 'ts', false],
  ["import('../x')", 'ts', false],
  ["import('@tabler/core/dist/x.css')", 'ts', false],
])(
  'restricts library imports: %s in %s (restricted: %s)',
  async (code, extension, restricted, expectedRuleId) => {
    const filePath = join(directory, `imports.${extension}`)
    await writeFile(filePath, code)
    const results = await eslint.lintText(code, { filePath })
    const messages = results.flatMap((result) => result.messages)
    expect(messages.some((message) => message.fatal)).toBe(false)
    const imports = messages.filter((message) =>
      [
        'no-restricted-imports',
        'no-restricted-syntax',
        '@typescript-eslint/no-import-type-side-effects',
      ].includes(message.ruleId ?? ''),
    )
    if (restricted) {
      const expectedRuleIds = Array.isArray(expectedRuleId) ? expectedRuleId : [expectedRuleId]
      expect(imports).toEqual(
        expectedRuleIds.map((ruleId): unknown =>
          expect.objectContaining({ severity: 2, ...(ruleId ? { ruleId } : {}) }),
        ),
      )
    } else expect(imports).toEqual([])
  },
)

test('keeps HTML sink restrictions alongside library import restrictions', async () => {
  const code = "declare const el: { innerHTML: string }; el.innerHTML = 'value'"
  const filePath = join(directory, 'import-sink.ts')
  await writeFile(filePath, code)
  const results = await eslint.lintText(code, { filePath })
  const messages = results.flatMap((result) => result.messages)
  expect(messages.some((message) => message.fatal)).toBe(false)
  expect(messages).toEqual(
    expect.arrayContaining([expect.objectContaining({ ruleId: 'no-restricted-syntax', severity: 2 })]),
  )
})
