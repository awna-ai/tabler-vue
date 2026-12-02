import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import tseslint from 'typescript-eslint'
import vue from 'eslint-plugin-vue'
import vueParser from 'vue-eslint-parser'
import { tablerWidgetModules } from './packages/tabler-vue/tabler-widgets.js'

const manifest = JSON.parse(
  readFileSync(new URL('./packages/tabler-vue/package.json', import.meta.url), 'utf8'),
)
const libraryPackages = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
const libraryPackagePattern = libraryPackages
  .map((name) => name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))
  .join('|')

const widgetPattern = tablerWidgetModules.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
const cssSegmentPattern = '[A-Za-z0-9_-][A-Za-z0-9_.-]*'
const restrictedTablerPattern = `^@tabler/core(?:$|/(?!(?:js/src/(?:${widgetPattern})|dist/(?:${cssSegmentPattern}/)*${cssSegmentPattern}\\.css)$))`
const widgetImportMessage =
  'Widgets import @tabler/core/js/src/<widget> for a tier-3 widget only, so no other Tabler code runs.'

// Share sink restrictions across scripts and template expressions.
const sinkPattern =
  'innerHTML|outerHTML|srcdoc|insertHTML|insertAdjacentHTML|createContextualFragment|setHTMLUnsafe|parseHTMLUnsafe'
// Only these two non-computed receiver chains exempt clipboard writes.
const clipboardExemptions = [
  '[object.object.type="Identifier"][object.object.name="navigator"]',
  '[object.object.type="MemberExpression"][object.object.computed=false][object.object.property.name="navigator"][object.object.object.type="Identifier"][object.object.object.name="window"]',
]
  .map(
    (chain) =>
      `:not([object.type="MemberExpression"][object.computed=false][object.property.name="clipboard"]${chain})`,
  )
  .join('')
const htmlSinks = [
  `Literal[value=/^(${sinkPattern})$/i]`,
  `TemplateElement[value.raw=/^(${sinkPattern})$/i]`,
  `TemplateElement[value.cooked=/^(${sinkPattern})$/i]`,
  'MemberExpression[property.name=/^(innerHTML|outerHTML|srcdoc)$/i]',
  `MemberExpression[property.name=/^(write|writeln)$/i]${clipboardExemptions}`,
  'MemberExpression[property.value=/^(innerHTML|outerHTML|srcdoc)$/i]',
  `MemberExpression[property.value=/^(write|writeln)$/i]${clipboardExemptions}`,
  'JSXAttribute[name.name=/^(innerHTML|outerHTML|srcdoc|dangerouslySetInnerHTML)$/i]',
  'Property[key.name=/^(innerHTML|outerHTML|srcdoc|write|writeln)$/i]',
  'Property[key.value=/^(innerHTML|outerHTML|srcdoc|write|writeln)$/i]',
  'MemberExpression[property.name=/^(insertAdjacentHTML|createContextualFragment|setHTMLUnsafe|parseHTMLUnsafe)$/i]',
].map((selector) => ({
  selector,
  message: 'Use text content or Vue templates instead of HTML sinks.',
}))

function stringFolder(context) {
  function fold(node, depth = 0, seen = new Set(), budget = { remaining: 1000 }) {
    if (!node || depth > 8 || seen.has(node) || --budget.remaining < 0) return undefined
    const next = new Set(seen).add(node)
    const child = (value) => fold(value, depth + (node.type === 'Identifier' ? 1 : 0), next, budget)
    switch (node.type) {
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
        return child(node.expression)
      case 'SequenceExpression':
        return child(node.expressions.at(-1))
      case 'Literal':
        return typeof node.value === 'string' ? node.value : undefined
      case 'Identifier': {
        // Vue event statements have no ESLint scope. Resolve their direct local
        // declarations before consulting the surrounding script scope.
        let container = node.parent
        while (container && !['Program', 'VExpressionContainer'].includes(container.type)) {
          container = container.parent
        }
        if (container?.expression?.type === 'VOnExpression') {
          let parent = node.parent
          while (parent !== container) {
            if (parent.type === 'VOnExpression' || parent.type === 'BlockStatement') {
              for (const statement of parent.body) {
                if (statement.type !== 'VariableDeclaration') continue
                const declaration = statement.declarations.find(
                  (item) => item.id.type === 'Identifier' && item.id.name === node.name,
                )
                if (declaration) return statement.kind === 'const' ? child(declaration.init) : undefined
              }
            }
            if (/Function/.test(parent.type)) return undefined
            parent = parent.parent
          }
        }
        let scope = context.sourceCode.getScope(node)
        while (scope) {
          const variable = scope.set.get(node.name)
          if (variable) {
            const definition = variable.defs[0]
            return definition?.parent?.kind === 'const' && definition.node.id.type === 'Identifier'
              ? child(definition.node.init)
              : undefined
          }
          scope = scope.upper
        }
        return undefined
      }
      case 'TemplateLiteral': {
        let value = node.quasis[0].value.cooked
        if (value === null) return undefined
        for (let i = 0; i < node.expressions.length; i++) {
          const part = child(node.expressions[i])
          if (part === undefined || node.quasis[i + 1].value.cooked === null) return undefined
          value += part + node.quasis[i + 1].value.cooked
        }
        return value
      }
      case 'BinaryExpression': {
        if (node.operator !== '+') return undefined
        const left = child(node.left)
        const right = child(node.right)
        return left === undefined || right === undefined ? undefined : left + right
      }
      case 'CallExpression': {
        const callee = node.callee
        if (callee.type !== 'MemberExpression') return undefined
        const name = callee.computed ? callee.property.value : callee.property.name
        if (name === 'join' && callee.object.type === 'ArrayExpression') {
          if (node.arguments.length > 1) return undefined
          const separator = node.arguments[0]
          if (separator && (separator.type !== 'Literal' || separator.regex)) return undefined
          const parts = callee.object.elements.map(child)
          return parts.some((part) => part === undefined)
            ? undefined
            : parts.join(separator ? String(separator.value) : ',')
        }
        if (name === 'concat') {
          const receiver = child(callee.object)
          const parts = node.arguments.map(child)
          return receiver === undefined || parts.some((part) => part === undefined)
            ? undefined
            : receiver + parts.join('')
        }
        return undefined
      }
    }
    return undefined
  }
  return fold
}

// Fold only known string operations; unknown values, cycles and deep chains stay opaque.
const staticSinkStrings = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { sink: 'Use text content or Vue templates instead of HTML sink strings.' },
  },
  create(context) {
    const sinks = new RegExp(`^(${sinkPattern})$`, 'i')
    const fold = stringFolder(context)
    function clipboard(receiver) {
      if (
        receiver?.type !== 'MemberExpression' ||
        receiver.computed ||
        receiver.property.name !== 'clipboard'
      )
        return false
      const owner = receiver.object
      return (
        (owner.type === 'Identifier' && owner.name === 'navigator') ||
        (owner.type === 'MemberExpression' &&
          !owner.computed &&
          owner.property.name === 'navigator' &&
          owner.object.type === 'Identifier' &&
          owner.object.name === 'window')
      )
    }
    function checkKey(node) {
      if (!node.computed) return
      const key = node.type === 'MemberExpression' ? node.property : node.key
      // Branches are alternatives only in key positions; folding elsewhere stays literal.
      function hasSink(value) {
        if (!value) return false
        switch (value.type) {
          case 'TSAsExpression':
          case 'TSSatisfiesExpression':
          case 'TSNonNullExpression':
            return hasSink(value.expression)
          case 'SequenceExpression':
            return hasSink(value.expressions.at(-1))
          case 'ConditionalExpression':
            return hasSink(value.consequent) || hasSink(value.alternate)
          case 'LogicalExpression':
            return hasSink(value.left) || hasSink(value.right)
        }
        const name = fold(value)
        return (
          name !== undefined &&
          (sinks.test(name) ||
            (/^(write|writeln)$/i.test(name) &&
              !(node.type === 'MemberExpression' && clipboard(node.object))))
        )
      }
      if (hasSink(key)) context.report({ node: key, messageId: 'sink' })
    }
    function check(node) {
      if (node.type === 'Literal') return
      // Only reference identifiers are expressions: declarations and property names are not.
      if (node.type === 'Identifier') {
        const parent = node.parent
        if (
          (parent.type === 'VariableDeclarator' && parent.id === node) ||
          (parent.type === 'MemberExpression' && !parent.computed && parent.property === node) ||
          (parent.type === 'Property' && !parent.computed && parent.key === node)
        )
          return
      }
      const value = fold(node)
      if (value === undefined || !sinks.test(value)) return
      if (fold(node.parent) !== undefined) return
      if (
        node.parent.type === 'MemberExpression' &&
        node.parent.object === node &&
        fold(node.parent.parent) !== undefined
      )
        return
      context.report({ node, messageId: 'sink' })
    }
    const visitor = {
      'BinaryExpression, TemplateLiteral, CallExpression, Identifier, TSAsExpression, TSSatisfiesExpression, TSNonNullExpression, SequenceExpression':
        check,
      'MemberExpression, Property': checkKey,
    }
    const services = context.sourceCode.parserServices
    return services.defineTemplateBodyVisitor ? services.defineTemplateBodyVisitor(visitor, visitor) : visitor
  },
}

// Follow only positions that supply class names. Object values are conditions,
// so their calls and string operations remain valid.
const literalClasses = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { literal: 'Use class names from literal maps.' },
  },
  create(context) {
    const fold = stringFolder(context)
    function check(node) {
      if (!node) return
      switch (node.type) {
        case 'TemplateLiteral':
          if (node.expressions.length > 0) context.report({ node, messageId: 'literal' })
          break
        case 'BinaryExpression':
          if (node.operator === '+') context.report({ node, messageId: 'literal' })
          break
        case 'TaggedTemplateExpression':
        case 'CallExpression':
        case 'NewExpression':
          context.report({ node, messageId: 'literal' })
          break
        case 'ArrayExpression':
          node.elements.forEach(check)
          break
        case 'ObjectExpression':
          node.properties.forEach((property) => {
            if (property.type === 'SpreadElement') check(property.argument)
            else if (property.computed) check(property.key)
          })
          break
        case 'ConditionalExpression':
          check(node.consequent)
          check(node.alternate)
          break
        case 'LogicalExpression':
          check(node.left)
          check(node.right)
          break
        case 'SequenceExpression':
          check(node.expressions.at(-1))
          break
        case 'SpreadElement':
          check(node.argument)
          break
        case 'AssignmentExpression':
          if (node.operator !== '=') context.report({ node, messageId: 'literal' })
          else check(node.right)
          break
        case 'ChainExpression':
        case 'TSAsExpression':
        case 'TSSatisfiesExpression':
        case 'TSNonNullExpression':
          check(node.expression)
          break
      }
    }
    function checkBindings(node) {
      if (!node) return
      switch (node.type) {
        case 'TSAsExpression':
        case 'TSSatisfiesExpression':
        case 'TSNonNullExpression':
          checkBindings(node.expression)
          return
        case 'ConditionalExpression':
          checkBindings(node.consequent)
          checkBindings(node.alternate)
          return
        case 'LogicalExpression':
          checkBindings(node.left)
          checkBindings(node.right)
          return
        case 'SequenceExpression':
          checkBindings(node.expressions.at(-1))
          return
      }
      if (node.type !== 'ObjectExpression') return
      node.properties.forEach((property) => {
        if (property.type === 'SpreadElement') checkBindings(property.argument)
        else {
          const name = property.computed ? fold(property.key) : (property.key?.name ?? property.key?.value)
          if (typeof name === 'string' && /^class(name)?$/i.test(name)) check(property.value)
        }
      })
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor({
      VAttribute(node) {
        if (!node.directive || node.key.name.name !== 'bind') return
        const expression = node.value?.expression
        const argument = node.key.argument
        if (argument?.type === 'VIdentifier' && /^class(name)?$/i.test(argument.rawName)) {
          check(expression)
        } else if (!argument) {
          checkBindings(expression)
        }
      },
    })
  },
}

export default defineConfig([
  {
    ignores: [
      '**/coverage/**',
      '**/dist/**',
      '**/.vitepress/cache/**',
      '**/.vitepress/.temp/**',
      'docs/public/demo/**',
    ],
  },
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } },
  {
    files: ['**/*.{js,mjs,cjs,jsx}'],
    extends: [js.configs.recommended],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  {
    files: ['**/*.{ts,mts,cts,tsx,vue}'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.vue'],
      },
    },
  },
  {
    plugins: {
      local: { rules: { 'literal-classes': literalClasses, 'no-static-sink-strings': staticSinkStrings } },
    },
  },
  ...vue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: { parser: tseslint.parser },
    },
    rules: {
      'local/literal-classes': 'error',
      'vue/comment-directive': 'off',
      'vue/no-v-html': 'off',
    },
  },
  {
    files: ['packages/*/src/**/*.vue'],
    rules: {
      'vue/no-v-html': 'error',
      'vue/no-restricted-syntax': [
        'error',
        ...htmlSinks,
        {
          selector:
            "VAttribute[directive=true][key.name.name='bind'][key.argument.rawName=/^-*(i-*n-*n-*e-*r-*h-*t-*m-*l|o-*u-*t-*e-*r-*h-*t-*m-*l|s-*r-*c-*d-*o-*c)-*$/i]",
          message: 'Use text content or Vue templates instead of HTML bindings.',
        },
        {
          selector:
            "VAttribute[directive=true][key.name.name='bind'] > VDirectiveKey > VIdentifier.modifiers[name='camel']",
          message: 'Use literal binding names without the camel modifier.',
        },
        {
          selector: "VAttribute[directive=true][key.name.name='bind'] > VDirectiveKey > VExpressionContainer",
          message: 'Use literal binding arguments.',
        },
      ],
    },
  },
  {
    files: ['packages/*/src/**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx,vue}'],
    rules: {
      'local/no-static-sink-strings': 'error',
      'no-restricted-syntax': ['error', ...htmlSinks],
    },
  },
  {
    files: ['packages/tabler-vue/src/**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx,vue}'],
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      '@typescript-eslint/no-import-type-side-effects': 'error',
      // Library source imports only relative modules and the packages in its own `dependencies` or `peerDependencies` (read from its manifest), so nothing else is bundled; dynamic imports too.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '*',
                '!.',
                '!..',
                '!./**',
                '!../**',
                ...libraryPackages.flatMap((name) => [
                  ...(name.startsWith('@') ? [`!${name.split('/')[0]}`] : []),
                  `!${name}`,
                  `!${name}/**`,
                ]),
                '**/node_modules/**',
              ],
              caseSensitive: true,
            },
            {
              regex: restrictedTablerPattern,
              caseSensitive: true,
              allowTypeImports: true,
              message: widgetImportMessage,
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...htmlSinks,
        {
          selector:
            'CallExpression[callee.object.type="MetaProperty"][callee.property.name="glob"], CallExpression[callee.object.type="MetaProperty"][callee.property.value="glob"]',
          message: 'import.meta.glob is not allowed in library source: list imports explicitly.',
        },
        {
          selector:
            'ExportNamedDeclaration[source.value=/^@tabler\\/core/], ExportAllDeclaration[source.value=/^@tabler\\/core/]',
          message: 'Do not re-export @tabler/core from library source.',
        },
        {
          selector:
            'ImportDeclaration[source.value=/(^|\\/)node_modules(\\/|$)/i], ExportAllDeclaration[source.value=/(^|\\/)node_modules(\\/|$)/i], ExportNamedDeclaration[source.value=/(^|\\/)node_modules(\\/|$)/i]',
          message: 'Import only relative modules or declared library dependencies.',
        },
        {
          selector: 'CallExpression[callee.name="require"]',
          message: 'Use explicit imports instead of require in library source.',
        },
        {
          selector: `ImportExpression[source.value=/${restrictedTablerPattern.replaceAll('/', '\\/')}/]`,
          message: widgetImportMessage,
        },
        {
          selector: 'ImportExpression:not([source.type="Literal"][source.value=/^/])',
          message:
            'Dynamic imports in library source take a string literal, so the import rules can read them.',
        },
        {
          selector: 'ImportExpression[source.type="Literal"][source.value=/(^|\\/)node_modules(\\/|$)/i]',
          message: 'Import only relative modules or declared library dependencies.',
        },
        {
          selector: `ImportExpression[source.type="Literal"][source.value=/^/]:not([source.value=/^(\\.|(?:${libraryPackagePattern})(?:\\/|$))/])`,
          message: 'Import only relative modules or declared library dependencies.',
        },
      ],
    },
  },
  {
    files: ['packages/tabler-vue/src/components/{TButton,TBadge,TModal,TConfirm,TOffcanvas,TTable}.vue'],
    rules: {
      // Unset styling and focus props deliberately add no behavior; exact optional types reject undefined defaults.
      'vue/require-default-prop': 'off',
    },
  },
  {
    files: [
      'packages/tabler-vue/test/theme-inject.spec.ts',
      'packages/tabler-vue/test/theme.ssr.spec.ts',
      'packages/tabler-vue/test/components.ssr.spec.ts',
      'packages/tabler-vue/test/confirm.spec.ts',
      'packages/tabler-vue/test/toast.spec.ts',
      'packages/tabler-vue/test/modal-host.spec.ts',
    ],
    rules: {
      // Provider tests define independent component fixtures for each scope.
      'vue/one-component-per-file': 'off',
    },
  },
  {
    files: ['scripts/check-action-pins{,.test}.js', 'scripts/*.ts', 'vitest.config.js'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly' },
    },
  },
  {
    files: ['docs/demo/main.js'],
    languageOptions: {
      globals: {
        URLSearchParams: 'readonly',
        location: 'readonly',
        document: 'readonly',
        window: 'readonly',
        ResizeObserver: 'readonly',
      },
    },
  },
  {
    files: ['docs/.vitepress/theme/index.js'],
    rules: {
      'vue/multi-word-component-names': ['error', { ignores: ['Demo'] }],
    },
  },
  {
    files: ['docs/examples/**/*.vue'],
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
  prettier,
])
