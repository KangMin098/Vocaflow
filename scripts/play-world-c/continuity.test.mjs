// scripts/play-world-c/continuity.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sha } from './audit.mjs'
import { runningPose, stridePhase } from './hinges.mjs'
import { windowLayer } from './paper-window.mjs'
import { fishTurn } from './r52-cover.mjs'

test('question and pre-answer mask cover tail, scales and dorsal crest before revealing the full fish', () => {
  const { timeline } = JSON.parse(readFileSync('scripts/play-world-c/animals.time.json'))
  for (const page of [5, 6]) {
    const scene = timeline[page - 1]
    const last = page === 5 ? scene.end : scene.start + 0.84
    const marks =
      page === 5
        ? [
            [62, 247],
            [120, 235],
            [178, 127],
            [200, 106],
            [205, 66],
            [240, 50],
          ]
        : [
            [65, 178],
            [202, 169],
            [259, 102],
            [279, 66],
          ]
    for (let f = 0; scene.sceneStart + f / 30 <= last; f++) {
      const layer = windowLayer(page, scene.sceneStart + f / 30 - scene.start, 120, 80)
      const alpha = (x, y) => layer[(Math.round(y / 4) * 120 + Math.round(x / 4)) * 4 + 3]
      for (const [x, y] of marks) assert.equal(alpha(x, y), 255)
      assert.equal(alpha(page === 5 ? 294 : 371, page === 5 ? 133 : 147), 0)
    }
  }
  assert.equal(windowLayer(6, 1.49, 120, 80), null)
})
test('R52 source bytes and ten frames never superimpose both faces or tails', () => {
  const source = readFileSync('scripts/play-world-c/r52-cover.mjs', 'utf8').replace(/\r\n/g, '\n')
  assert.equal(
    sha(source.slice(source.indexOf('// art-src/'))),
    '85697280deff850061ea12d7811472fe6ab737bccc317a2dbfb002f65af398a2'
  )
  const next = Buffer.alloc(480 * 320 * 3, 1),
    old = Buffer.alloc(next.length, 2)
  for (let frame = 0; frame < 10; frame++) {
    const img = fishTurn(next, old, frame / 10, 480, 320)
    const sample = (x, y) => img[3 * (y * 480 + x)]
    assert(!(sample(259, 133) === 2 && sample(401, 132) === 1))
    assert(!(sample(35, 221) === 2 && sample(112, 150) === 1))
  }
})
test('one foot bears weight during stance and both clear the grass during flight', () => {
  let support = [],
    flight = 0,
    lowest = 0,
    highest = Infinity
  for (let f = 0; f < 150; f++) {
    const t = f / 30
    const legs = [runningPose(t, 0), runningPose(t, 1)]
    const y = legs[0].hip[1]
    assert.equal(y, legs[1].hip[1])
    lowest = Math.max(lowest, y)
    highest = Math.min(highest, y)
    const planted = legs.map((l) => l.sole[1] >= 303.999)
    assert(legs.every((l) => l.sole[1] <= 304.001))
    if (stridePhase(t) % 0.5 < 0.31) {
      assert.equal(planted.filter(Boolean).length, 1)
      const i = planted.indexOf(true)
      const phase = stridePhase(t) % 0.5
      if (phase > 0.11 && phase < 0.17) assert(Math.abs(legs[0].ankle[0] - legs[1].ankle[0]) > 20)
      if (support.at(-1) !== i) support.push(i)
    } else if (!planted.some(Boolean)) flight++
  }
  assert.deepEqual(support, [0, 1, 0, 1, 0])
  assert(flight >= 8 && lowest - highest > 12)
})
