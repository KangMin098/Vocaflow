// scripts/play-world-c/delivery.test.mjs
import { plan } from './storage-plan.mjs'
import { sha } from './audit.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { relief } from './relief.mjs'
import { stories } from './stories.mjs'
const json = (p) => JSON.parse(readFileSync(p))
const { stories: items } = json(
  'apps/web/src/components/kids/papercut/motion/story-theatre/server/intake.json'
)
const { films: earlier } = json('scripts/play-world-c/reviews-42.json')
const { films } = json('scripts/play-world-c/reviews-50b.json')
const { sources } = json('scripts/play-world-c/supply-lock.json')
test('all 15 judgments bind exact movie bytes and retain superseded decisions', () => {
  assert.equal(films.length, 15)
  for (const item of items) {
    const record = films.find((x) => x.storyId === item.storyId)
    const source = sources.find((x) => x.storyId === item.storyId)
    assert.equal(record.sha256, item.sha256)
    assert.equal(source.sha256, item.sha256)
    const prior = earlier.find((x) => x.storyId === item.storyId)
    const original = json('scripts/play-world-c/reviews-35.json').films.find(
      (x) => x.storyId === item.storyId
    )
    assert.equal(prior.priorSha, original.sha256)
    if (prior.sha256 !== original.sha256) assert.equal(original.sha256, source.previous.sha256)
    assert.equal(record.interim, source.board50Draft?.sha256)
    assert.equal(record.strideDraft, source.strideDraft?.sha256)
    assert.equal(record.priorSha, prior.sha256)
    assert.equal(record.intermediateSha, source.intermediate?.sha256 ?? null)
    const base = json('scripts/play-world-c/reviews-50.json').films.find(
      (x) => x.storyId === item.storyId
    )
    assert.equal(record.board50Sha, base.sha256)
    if (base.sha256 !== record.sha256) assert.equal(source.beforeReveal.sha256, base.sha256)
    if (prior.sha256 !== record.board50Sha) {
      assert.equal(prior.sha256, source.board42.sha256)
      assert.notEqual(item.object, source.board42.object)
    }
    for (const field of ['bookId', 'bundleId', 'revision', 'elementsSha256'])
      assert.equal(record.edition[field], item[field])
    assert.equal(record.object, item.object)
    assert.equal(record.release, false)
    if (prior.second === 'FAIL') assert.equal(record.second, 'FAIL')
    assert(record.evidence && record.first === 'HOLD' && ['HOLD', 'FAIL'].includes(record.second))
    assert.equal(item.object, 'v1/' + item.file)
    assert.equal(item.bytes, source.bytes)
  }
})
test('numbers paper silhouette retains at least 94 percent height on all frames', () => {
  const { timeline } = json('scripts/play-world-c/numbers.time.json')
  for (const s of timeline)
    for (const hinge of s.hinges) {
      let active = 0
      for (let frame = 0; frame < 900; frame++) {
        const t = frame / 30
        const { upper, lower, weight } = relief(t, hinge + 0.14)
        assert(Math.min(Math.cos(upper), Math.cos(lower)) > 0.94)
        if (weight) {
          active++
          assert(t >= s.sceneStart && t < s.sceneEnd)
        }
      }
      assert(active >= 22)
    }
})
test('dress-up keeps both shoe rigs and every page turn in silence', () => {
  const { timeline } = json('scripts/play-world-c/dress-up.time.json')
  const plans = stories['dress-up']
  assert.deepEqual(Object.keys(plans[3].bones), ['laceLeft', 'laceRight'])
  assert(plans[3].ground)
  for (const [i, line] of timeline.entries()) {
    assert(line.accent === line.start + plans[i].cue)
    assert(line.start - line.sceneStart > 10 / 30 && line.sceneEnd > line.end)
    assert.equal(line.sceneStart, timeline[i - 1]?.sceneEnd ?? 0)
  }
})

test('no §50 upload from samples, prior editions, one reviewer or missing rights', () => {
  assert.deepEqual(plan(items, films, []).objects, [])
  // No local production MP4 needed for a synthetic planning test.
  const source = 'scripts/play-world-c/delivery.test.mjs'
  const data = readFileSync(source)
  const sha256 = sha(data),
    bytes = data.length
  const file = 'numbers-r3-' + sha256.slice(0, 16) + '.mp4'
  const item = {
    ...items.find((s) => s.storyId === 'unit-fit-numbers'),
    file,
    object: 'v1/' + file,
    sha256,
    bytes,
    source,
  }
  const reviews = ['a', 'b'].map((model) => ({
    model,
    ref: 'test/' + model,
    sha256,
    watchedFull: true,
    heardFull: true,
    pass: true,
  }))
  const film = {
    edition: films.find((f) => f.storyId === item.storyId).edition,
    storyId: item.storyId,
    object: item.object,
    sha256,
    reviews,
    first: 'PASS',
    second: 'PASS',
    publicRights: true,
    rightsRef: 'fixture',
    release: true,
  }
  const ready = (patch, existing = []) => plan([item], [{ ...film, ...patch }], existing).objects
  assert.equal(ready({}).length, 1)
  for (const patch of [
    { edition: { ...film.edition, elementsSha256: 'stale' } },
    { rightsRef: '' },
    { publicRights: false },
    { sha256: 'stale' },
    { release: false },
    { reviews: [reviews[0]] },
    { reviews: [reviews[0], reviews[0]] },
    { reviews: [reviews[0], { ...reviews[1], heardFull: false }] },
    { second: 'FAIL' },
  ]) {
    assert.deepEqual(ready(patch), [])
  }
  assert.deepEqual(ready({}, [item]), [])
  assert.throws(() => ready({}, [{ ...item, sha256: 'different' }]), /conflicting/)
  assert.throws(() => plan([{ ...item, bytes: bytes + 1 }], [film], []))
  assert.deepEqual(plan([item, item], [film], []).objects, [])
})
