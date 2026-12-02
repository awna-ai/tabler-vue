import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [vue()],
  resolve: {
    alias: [
      {
        find: /^tabler-vue$/,
        replacement: fileURLToPath(new URL('../../packages/tabler-vue/src/index.ts', import.meta.url)),
      },
    ],
    dedupe: ['vue'],
  },
  build: {
    outDir: fileURLToPath(new URL('../public/demo', import.meta.url)),
    emptyOutDir: true,
  },
})
