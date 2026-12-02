import { join } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

// The CI matrix leg: `latest` tests against the lockfile's @tabler/core, `min` against the stylesheets of the
// installed 1.6.0 alias. Only `dist/` moves: the build bundles the widget source it was built with, so a consumer
// on 1.6.0 still runs that source and only brings their own stylesheet.
const tablerCore = process.env.TABLER_VUE_CORE ?? 'latest'
if (tablerCore !== 'latest' && tablerCore !== 'min') throw new Error('TABLER_VUE_CORE must be latest or min')
const define = { __TABLER_VUE_CORE__: JSON.stringify(tablerCore) }
const resolve = {
  alias:
    tablerCore === 'min' ? [{ find: /^@tabler\/core\/dist\//, replacement: 'tabler-core-min/dist/' }] : [],
}

// Advisory visual regression (plan gate 10): a project of its own, only when TABLER_VUE_VISUAL_WS names a Playwright
// server from the pinned image, so screenshots never come from another renderer. Run it with `bash scripts/visual.sh`.
const visualEndpoint = process.env.TABLER_VUE_VISUAL_WS ?? ''
const visualPort = visualEndpoint === '' ? 0 : Number(process.env.TABLER_VUE_VISUAL_PORT ?? '63415')
if (visualEndpoint !== '' && (!Number.isInteger(visualPort) || visualPort < 1 || visualPort > 65535)) {
  throw new Error('TABLER_VUE_VISUAL_PORT must be a port number')
}
// Vitest's own path rule names the Node host's platform; the browser is always the pinned image's, wherever Vitest runs.
const pinnedName = ({ arg, ext, browserName }) => `${arg}-${browserName}-pinned${ext}`
const visualProjects =
  visualEndpoint === ''
    ? []
    : [
        {
          plugins: [vue()],
          define,
          resolve,
          optimizeDeps: { include: ['vitest-browser-vue > vue'] },
          test: {
            name: 'visual',
            include: ['packages/tabler-vue/test/visual/**/*.visual.spec.ts'],
            setupFiles: ['packages/tabler-vue/test/setup.ts'],
            // Through the Playwright connection the remote browser reaches only this test server's port on this
            // machine. It can still write files through Vitest's API (screenshots need that), so it never runs
            // anything but the pinned image; running commands is off.
            api: { port: visualPort, strictPort: true, allowExec: false },
            browser: {
              enabled: true,
              provider: playwright({
                connectOptions: {
                  wsEndpoint: visualEndpoint,
                  exposeNetwork: `localhost:${String(visualPort)},127.0.0.1:${String(visualPort)}`,
                  timeout: 30_000,
                },
              }),
              // A failed wait would otherwise drop a PNG next to the committed baselines.
              screenshotFailures: false,
              instances: [{ browser: 'chromium', viewport: { width: 1024, height: 768 } }],
              headless: true,
              expect: {
                toMatchScreenshot: {
                  resolveScreenshotPath: (data) =>
                    join(
                      data.root,
                      data.testFileDirectory,
                      data.screenshotDirectory,
                      data.testFileName,
                      pinnedName(data),
                    ),
                  resolveDiffPath: (data) =>
                    join(
                      data.root,
                      data.attachmentsDir,
                      data.testFileDirectory,
                      data.testFileName,
                      pinnedName(data),
                    ),
                },
              },
            },
          },
        },
      ]

export default defineConfig({
  test: {
    maxWorkers: 2,
    coverage: {
      provider: 'v8',
      include: ['packages/tabler-vue/src/**'],
      thresholds: { lines: 90, branches: 90 },
    },
    projects: [
      {
        plugins: [vue()],
        define,
        resolve,
        // Pre-bundle the render helper's Vue dependency so specs and SFCs share one Vue runtime.
        optimizeDeps: { include: ['vitest-browser-vue > vue'] },
        test: {
          name: 'browser',
          include: ['packages/tabler-vue/test/**/*.spec.ts'],
          exclude: ['**/*.{ssr,node}.spec.ts', '**/*.visual.spec.ts'],
          setupFiles: ['packages/tabler-vue/test/setup.ts'],
          // Many polls wait for a CSS transition to end, and a page starved of frames under load can take
          // longer than the default second to finish one. A poll that passes still returns at once.
          expect: { poll: { timeout: 5000 } },
          browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
            headless: true,
          },
        },
      },
      {
        plugins: [vue()],
        define,
        resolve,
        test: {
          name: 'ssr',
          environment: 'node',
          include: ['packages/tabler-vue/test/**/*.{ssr,node}.spec.ts'],
        },
      },
      ...visualProjects,
    ],
  },
})
