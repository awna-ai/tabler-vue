import assert from 'node:assert/strict'
import { test } from 'node:test'
import { peerFloorProblems, rangeFloor } from './check-peer-floors.ts'
import type { PeerManifest } from './check-peer-floors.ts'

const floors: [string, string | undefined][] = [
  ['^3.5.0', '3.5.0'],
  ['^3.5.22', '3.5.22'],
  ['~1.15.0', '1.15.0'],
  ['>=3.3.0', '3.3.0'],
  ['>= 3.5.22', '3.5.22'],
  ['>=1.6.0 <2', '1.6.0'],
  ['3.x', '3.0.0'],
  ['3', '3.0.0'],
  ['3.5.x', '3.5.0'],
  ['3.5.1', '3.5.1'],
  ['^2.7.0 || ^3.0.0', '2.7.0'],
  ['^3.0.0 || ^2.7.0', '2.7.0'],
  ['^10.0.0 || ^9.0.0', '9.0.0'],
  ['*', '0.0.0'],
  ['', '0.0.0'],
  ['<2', '0.0.0'],
  ['^3.6.0-rc.15', undefined],
  ['1.0.0 - 2.0.0', undefined],
  ['>3.0.0', undefined],
  ['workspace:*', undefined],
  ['npm:vue@3', undefined],
  ['3.5.0+build.1', undefined],
  ['>=3.0.0 >=3.5.0', undefined],
  ['^3.0.0 || >2.0.0', undefined],
]

for (const [range, floor] of floors) {
  await test(`reads the floor of ${JSON.stringify(range)}`, () => {
    assert.equal(rangeFloor(range), floor)
  })
}

const own = (vue: string): PeerManifest => ({ peerDependencies: { vue } })
const reka: PeerManifest = {
  name: 'reka-ui',
  version: '2.12.0',
  peerDependencies: { vue: '>= 3.5.22' },
}

await test('reports the exact problem when a runtime dependency needs a newer peer', () => {
  assert.deepEqual(peerFloorProblems(own('^3.5.0'), [reka]), [
    'package.json: peer vue "^3.5.0" admits 3.5.0, below reka-ui@2.12.0\'s floor 3.5.22; raise it to ^3.5.22',
  ])
})

for (const range of ['^3.5.22', '^3.5.47']) {
  await test(`allows an own floor of ${range}`, () => {
    assert.deepEqual(peerFloorProblems(own(range), [reka]), [])
  })
}

await test('allows a runtime dependency with a lower floor', () => {
  assert.deepEqual(
    peerFloorProblems(own('^3.5.0'), [
      { name: '@floating-ui/vue', version: '2.0.1', peerDependencies: { vue: '>=3.3.0' } },
    ]),
    [],
  )
})

await test('ignores peers declared on only one side and dependencies without peers', () => {
  assert.deepEqual(peerFloorProblems(own('^3.5.0'), [{ peerDependencies: { react: '>18.0.0' } }, {}]), [])
  assert.deepEqual(peerFloorProblems({}, [reka]), [])
})

await test('reports an unreadable own range', () => {
  assert.deepEqual(peerFloorProblems(own('^3.6.0-rc.1'), [reka]), [
    'package.json: cannot read the floor of vue "^3.6.0-rc.1" (tabler-vue)',
  ])
})

await test('reports an unreadable dependency range', () => {
  assert.deepEqual(peerFloorProblems(own('^3.5.0'), [{ ...reka, peerDependencies: { vue: '>3.0.0' } }]), [
    'package.json: cannot read the floor of vue ">3.0.0" (reka-ui@2.12.0)',
  ])
})

await test('compares version parts numerically', () => {
  assert.deepEqual(peerFloorProblems(own('^3.10.0'), [{ ...reka, peerDependencies: { vue: '>=3.9.0' } }]), [])
  assert.deepEqual(peerFloorProblems(own('^3.9.0'), [{ ...reka, peerDependencies: { vue: '>=3.10.0' } }]), [
    'package.json: peer vue "^3.9.0" admits 3.9.0, below reka-ui@2.12.0\'s floor 3.10.0; raise it to ^3.10.0',
  ])
})
