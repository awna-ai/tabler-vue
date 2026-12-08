import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

type Step = {
  id?: string
  name?: string
  env?: Record<string, string>
  uses?: string
  run?: string
  with?: Record<string, unknown>
  'working-directory'?: string
  if?: string
}
type Job = {
  outputs?: Record<string, string>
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
await test('release jobs run guard, check, build and publish in order', () => {
  assert.equal(job('check').needs, 'guard')
  assert.deepEqual([job('build').needs].flat().sort(), ['check', 'guard'])
  assert.deepEqual([job('publish').needs].flat().sort(), ['build', 'check', 'guard'])
})
await test('build returns the uploaded artifact id', () => {
  assert.deepEqual(job('build').outputs, { 'artifact-id': '${{ steps.upload.outputs.artifact-id }}' })
  const uploads = job('build').steps.filter((step) => step.uses?.startsWith('actions/upload-artifact@'))
  assert.equal(uploads.length, 1)
  assert.equal(uploads[0]?.id, 'upload')
})
await test('release runs exactly the CI check job after the guard', () => {
  const { needs, ...check } = job('check')
  assert.equal(needs, 'guard')
  assert.ok(!Object.hasOwn(job('check', ci), 'needs'))
  assert.deepEqual(check, job('check', ci))
})
await test('guard runs only checkout, setup, ancestry, green and tag validation in order', () => {
  const steps = job('guard').steps
  assert.equal(steps.length, 5)
  const [checkout, setup, ancestry, green, tag] = steps
  assert.ok(checkout && setup && ancestry && green && tag)
  assert.ok(checkout.uses?.startsWith('actions/checkout@'))
  assert.deepEqual(checkout, {
    uses: checkout.uses,
    with: { 'fetch-depth': 0, 'persist-credentials': false },
  })
  assert.ok(setup.uses?.startsWith('actions/setup-node@'))
  assert.deepEqual(setup, {
    uses: setup.uses,
    with: { 'node-version-file': '.nvmrc', 'package-manager-cache': false },
  })
  assert.match(ancestry.run ?? '', /git merge-base --is-ancestor "\$GITHUB_SHA" origin\/main/)
  assert.deepEqual(ancestry, { name: ancestry.name, run: ancestry.run })
  assert.deepEqual(green, {
    name: 'Check the tag commit has passed the full check',
    run: 'node scripts/release-guard.ts green "$GITHUB_SHA"',
  })
  assert.deepEqual(tag, {
    name: tag.name,
    env: { TAG: '${{ github.ref_name }}' },
    run: 'node scripts/release-guard.ts tag "$TAG"',
  })
})
await test('publish runs only checkout, setup, artifact download, npm guard and publish in order', () => {
  const steps = job('publish').steps
  assert.equal(steps.length, 5)
  const [checkout, setup, download, guard, publish] = steps
  assert.ok(checkout && setup && download && guard && publish)
  assert.ok(checkout.uses?.startsWith('actions/checkout@'))
  assert.deepEqual(checkout, {
    uses: checkout.uses,
    with: { 'persist-credentials': false },
  })
  assert.ok(setup.uses?.startsWith('actions/setup-node@'))
  assert.deepEqual(setup, {
    uses: setup.uses,
    with: {
      'node-version-file': '.nvmrc',
      'check-latest': true,
      'registry-url': 'https://registry.npmjs.org',
      'package-manager-cache': false,
    },
  })
  assert.ok(download.uses?.startsWith('actions/download-artifact@'))
  assert.deepEqual(download, {
    uses: download.uses,
    with: {
      'artifact-ids': '${{ needs.build.outputs.artifact-id }}',
      path: 'packages/tabler-vue/dist',
      'digest-mismatch': 'error',
    },
  })
  assert.deepEqual(guard, { run: 'node scripts/release-guard.ts npm "$(npm --version)"' })
  assert.deepEqual(publish, {
    run: 'npm publish --ignore-scripts',
    'working-directory': 'packages/tabler-vue',
  })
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
