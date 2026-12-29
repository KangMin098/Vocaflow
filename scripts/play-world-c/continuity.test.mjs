// scripts/play-world-c/continuity.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sha } from './audit.mjs'
import { liftAngles, runningPose, stridePhase } from './hinges.mjs'
import { skyWindow, windowLayer, throughWindow } from './paper-window.mjs'
import { fishTurn } from './r52-cover.mjs'

test('question and pre-answer mask cover tail, scales and dorsal crest before revealing the full fish', () => {
  const { timeline } = JSON.parse(readFileSync('scripts/play-world-c/animals.time.json'))
  for (const page of [5, 6]) {
    const scene = timeline[page - 1]
    const last = page === 5 ? scene.sceneEnd : scene.start + 1.06
    const rgb = Buffer.alloc(240 * 160 * 3)
    for (let i = 0; i < 240 * 160; i++) {
      const dx = (i % 240) * 2 - (page === 5 ? 296 : 363),
        dy = Math.floor(i / 240) * 2 - (page === 5 ? 127 : 146)
      rgb[i * 3 + (Math.hypot(dx, 1.49 * dy) < 56 ? 0 : 2)] = 255
    }
    for (let f = 0; scene.sceneStart + f / 30 <= last; f++) {
      const mask = windowLayer(page, scene.sceneStart + f / 30 - scene.start, 240, 160)
      const result = throughWindow(rgb, mask)
      assert.equal(result[(73 * 240 + 122) * 3], 255)
      for (let i = 0; i < result.length; i += 3) assert(result[i] >= result[i + 2])
    }
  }
  assert.equal(windowLayer(6, 1.62, 120, 80), null)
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

test('moon question and the lead-in to egg conceal the edge of the oval', () => {
  const raw = Buffer.alloc(480 * 320 * 3, 255)
  for (const [page, t] of [
    [7, 0],
    [7, 1.2],
    [8, 0],
    [8, 1.21],
  ]) {
    const frame = skyWindow(Buffer.from(raw), page, t, 480, 320)
    assert.equal(frame[(170 * 480 + 239) * 3], 255)
    for (let a = 0; a < 360; a += 3) {
      const x = Math.round(239 + 77 * Math.cos((a * Math.PI) / 180)),
        y = Math.round(170 + 102 * Math.sin((a * Math.PI) / 180))
      assert(frame[(y * 480 + x) * 3] < 206)
    }
  }
  assert.deepEqual(skyWindow(Buffer.from(raw), 8, 1.71, 480, 320), raw)
})
test('hand rises twice without the palm falling into the upper gill', () => {
  for (let frame = -24; frame <= 110; frame++) {
    const [a, b] = liftAngles(frame / 30)
    const jointY = 95 + 2 * Math.sin(a) - 10 * Math.cos(a)
    const palmY = jointY - 5 * Math.sin(b) - 61 * Math.cos(b)
    assert(palmY + 15 < 66)
  }
})
