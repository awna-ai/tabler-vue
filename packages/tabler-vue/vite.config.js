import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { isTablerWidgetSource } from './tabler-widgets.js'

const manifest = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const externalPackages = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies }).map(
  (name) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:/|$)`),
)

/** @param {string} id */
export function isExternal(id) {
  return !isTablerWidgetSource(id) && externalPackages.some((pattern) => pattern.test(id))
}

// Tabler's widget sources sit deep in the package store (`node_modules/.pnpm/...`); give them a stable path of our own.
const tablerWidgetSource = /[\\/]node_modules[\\/]@tabler[\\/]core[\\/]js[\\/]src[\\/](.+)\.ts$/

/** @param {{ name: string, facadeModuleId: string | null }} chunk */
export function outputFileName(chunk) {
  const id = chunk.facadeModuleId ?? ''
  const source = tablerWidgetSource.exec(id)
  if (source?.[1]) return `vendor/tabler-core/${source[1].replaceAll('\\', '/')}.js`
  return id.endsWith('.vue') ? '[name].vue.js' : '[name].js'
}

/** Drops the bundler's `// <source path>` comment lines that name `node_modules`, which vary with the install. */
export function stripStorePaths(code) {
  return code.replace(/^\/\/ [^\n]*node_modules\/[^\n]*\n/gm, '')
}

export default defineConfig({
  plugins: [
    vue(),
    { name: 'strip-store-paths', renderChunk: (code) => ({ code: stripStorePaths(code), map: null }) },
  ],
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'] },
    emptyOutDir: true,
    minify: false,
    rolldownOptions: {
      external: isExternal,
      output: {
        preserveModules: true,
        preserveModulesRoot: 'src',
        entryFileNames: outputFileName,
      },
    },
  },
})
