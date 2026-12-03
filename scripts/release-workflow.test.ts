import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

type Step = {
  uses?: string
  run?: string
  with?: Record<string, unknown>
  'working-directory'?: string
  if?: string
}
type Job = {
  steps: Step[]
  permissions: Record<string, string>
  needs?: string | string[]
  'runs-on': string
  'timeout-minutes': number
}
type Workflow = { on: unknown; permissions: unknown; concurrency: unknown; jobs: Record<string, Job> }
const ciText = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
const ci = parse(ciText) as Workflow
const releaseText = readFileSync(new URL('../.github/workflows/release.yml', import.meta.url), 'utf8')
const release = parse(releaseText) as Workflow
const setupNode = (current: Job) => {
  const step = current.steps.find((step) => step.uses?.startsWith('actions/setup-node@'))
  assert.ok(step)
  return step
}
const job = (name: string, workflow = release) => {
  const current = workflow.jobs[name]
  assert.ok(current)
  return current
}

await test('release runs only on pushed version tags', () => {
  assert.deepEqual(release.on, { push: { tags: ['v*'] } })
})
await test('release denies default permissions and serializes publishing', () => {
  assert.deepEqual(release.permissions, {})
  assert.deepEqual(release.concurrency, { group: 'release', 'cancel-in-progress': false })
})
await test('release has four bounded GitHub-hosted jobs', () => {
  assert.deepEqual(Object.keys(release.jobs), ['guard', 'check', 'build', 'publish'])
  for (const current of Object.values(release.jobs)) {
    assert.equal(current['runs-on'], 'ubuntu-latest')
    assert.ok(current['timeout-minutes'] > 0)
  }
})
await test('only publish holds the OIDC permission', () => {
  for (const [name, current] of Object.entries(release.jobs)) {
    assert.deepEqual(
      current.permissions,
      name === 'publish' ? { contents: 'read', 'id-token': 'write' } : { contents: 'read' },
    )
  }
})
await test('publishing waits for every gate and building waits for the guard', () => {
  assert.deepEqual([job('publish').needs].flat().sort(), ['build', 'check', 'guard'])
  assert.ok([job('build').needs].flat().includes('guard'))
})
await test('release runs exactly the CI check job', () => {
  assert.deepEqual(job('check'), job('check', ci))
})
await test('publish installs no dependencies and publishes once with scripts ignored', () => {
  const steps = job('publish').steps
  for (const step of steps) {
    assert.ok(!step.uses?.startsWith('pnpm/action-setup@'))
    assert.doesNotMatch(step.run ?? '', /pnpm|npm install|npm ci|npx/)
  }
  const publishes = steps.filter((step) => step.run === 'npm publish --ignore-scripts')
  assert.equal(publishes.length, 1)
  assert.ok(publishes[0])
  assert.equal(publishes[0]['working-directory'], 'packages/tabler-vue')
  assert.equal(setupNode(job('publish')).with?.['registry-url'], 'https://registry.npmjs.org')
  assert.equal(setupNode(job('publish')).with?.['package-manager-cache'], false)
  assert.ok(!Object.hasOwn(setupNode(job('publish')).with ?? {}, 'cache'))
})
await test('build disables the package manager cache', () => {
  assert.equal(setupNode(job('build')).with?.['package-manager-cache'], false)
  assert.ok(!Object.hasOwn(setupNode(job('build')).with ?? {}, 'cache'))
})
await test('release references no npm token or secrets', () => {
  assert.doesNotMatch(releaseText, /secrets\.|NODE_AUTH_TOKEN/)
})
await test('every checkout in CI and release discards credentials', () => {
  for (const workflow of [ci, release]) {
    for (const current of Object.values(workflow.jobs)) {
      for (const step of current.steps.filter((step) => step.uses?.startsWith('actions/checkout@'))) {
        assert.equal(step.with?.['persist-credentials'], false)
      }
    }
  }
})
await test('CI inspects the tarball after the full gate on the latest leg', () => {
  const steps = job('check', ci).steps
  const index = steps.findIndex((step) => step.run === 'bash scripts/ci-local.sh')
  const pack = steps[index + 1]
  assert.ok(pack)
  assert.equal(pack.run, 'npm pack --dry-run --ignore-scripts')
  assert.equal(pack['working-directory'], 'packages/tabler-vue')
  assert.equal(pack.if, "matrix.tabler-core == 'latest'")
})
