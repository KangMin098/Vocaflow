// scripts/play-world-c/delivery.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { relief } from './relief.mjs'
import { stories } from './stories.mjs'
const json = (p) => JSON.parse(readFileSync(p))
const { stories: items } = json(
  'apps/web/src/components/kids/papercut/motion/story-theatre/server/intake.json'
)
const { films } = json('scripts/play-world-c/reviews-35.json')
const { sources } = json('scripts/play-world-c/supply-lock.json')
test('all 15 judgments bind exact movie bytes and retain superseded decisions', () => {
  assert.equal(films.length, 15)
  for (const item of items) {
    const record = films.find((x) => x.storyId === item.storyId)
    const source = sources.find((x) => x.storyId === item.storyId)
    assert.equal(record.sha256, item.sha256)
    assert.equal(source.sha256, item.sha256)
    assert.equal(record.previous?.sha256, source.previous?.sha256)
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
