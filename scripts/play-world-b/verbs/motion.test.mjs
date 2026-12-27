// scripts/play-world-b/verbs/motion.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verifyVerbSources } from './course.mjs'
import { actions, draw, pose } from './motion.mjs'
test('pinned app word senses and direct activities before the unit 27 finish', () => {
  const sources = verifyVerbSources()
  console.table(sources)
  assert.deepEqual(
    sources.map((row) => row.word),
    actions
  )
})
test('positive contact, rolling without slip and full stop before the cargo', () => {
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000
    const p = pose('push', t),
      s = pose('stop', t),
      r = pose('turn', t)
    assert.ok(p.x + 76 <= p.box + 1e-6)
    if (t >= 0.42) assert.ok(Math.abs(p.x + 76 - p.box) < 1e-6)
    assert.ok(s.x + 76 <= s.box - 20)
    assert.ok(r.x + 76 < r.box)
    if (t >= 0.42) assert.equal(s.x, 106)
    for (const v of [p, s, r]) assert.ok(Math.abs(((v.angle * Math.PI) / 180) * 23 - v.x + 78) < 1e-6)
  }
  assert.equal(pose('turn', 1).face, -1)
  assert.equal(pose('stop', 1).brake, 1)
})
test('independent words, positions, repeated answers and retry shuffling', () => {
  let seed = 49267
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let last = 0,
    previous = 'stop'
  const hits = [0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 30000; i++) {
    const { choices, goal } = draw(rng)
    assert.deepEqual(new Set(choices), new Set(actions))
    const answer = choices.indexOf(goal)
    const strategy = [
      0,
      last,
      choices.indexOf(previous),
      choices.indexOf('push'),
      i % 3,
      Math.floor(rng() * 3),
    ]
    strategy.forEach((x, j) => (hits[j] += Number(x === answer)))
    last = answer
    previous = goal
    assert.equal(draw(rng, goal).goal, goal)
  }
  console.log('first draws', hits)
  assert.ok(hits.every((n) => Math.abs(n - 10000) < 360))
})
