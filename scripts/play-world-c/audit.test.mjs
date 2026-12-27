// scripts/play-world-c/audit.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { evidence, verify, requests } from './audit.mjs'
import { offer, leave } from './reading.mjs'

const base = evidence('numbers')
test('board 4: all nine editions and nineteen references', () => {
  assert.equal(Object.values(requests).flatMap(Object.values).length, 19)
  for (const unit of Object.keys(requests)) verify(evidence(unit))
})
for (const [name, change] of Object.entries({
  missing: (e) => e.t.sentences.pop(),
  titleCollision: (e) => (e.t.book_id = 'b642c367'),
  revision: (e) => e.t.revision++,
  content: (e) => e.swap.bundle.elements.words.pop(),
  clip: (e) => (e.t.sentences[2].clear.sha256 = '0'.repeat(64)),
  art: (e) => (e.pages[1].webp_sha256 = '0'.repeat(64)),
  time: (e) => e.t.sentences[1].seq_clear.start++,
  partial: (e) => e.audit.heard--,
  model: (e) => (e.audit.served_models = [e.audit.runner_model]),
  meaning: (e) => e.audit.meaning_changes.push('three'),
}))
  test('reject ' + name, () => {
    const copy = structuredClone(base)
    change(copy)
    assert.throws(() => verify(copy))
  })

const movie = JSON.parse(readFileSync(new URL('./numbers.time.json', import.meta.url)))
const day = {
  optIn: true,
  beforeReading: true,
  learningSeconds: 160,
  presentationSeconds: 10,
  alreadyShown: false,
  independent: false,
}
test('full clip boundaries and one hinge per counted object', () => {
  let at = 0
  assert.equal(movie.timeline.length, 6)
  for (const [i, line] of movie.timeline.entries()) {
    const s = base.t.sentences[i]
    assert.deepEqual(
      [line.page, line.id, line.text, line.sha256, line.art],
      [s.page, s.id, s.text, s.clear.sha256, base.pages[i].webp_sha256]
    )
    assert.equal(line.sceneStart, at)
    assert(
      line.start > at &&
        line.end < line.sceneEnd &&
        Math.abs(line.end - line.start - s.clear.seconds) < 0.005
    )
    assert.equal(line.hinges.length, [1, 2, 3, 2, 1, 2][i])
    assert(line.hinges.every((h) => h >= line.start && h + 0.76 <= line.end))
    at = line.sceneEnd
  }
  assert.equal(at, 30)
})
test('optional before reading, reduced, M5 inclusive, no repeat or independent question priming', () => {
  assert.equal(offer(movie, base.t, day), 'movie')
  assert.equal(offer(movie, base.t, { ...day, reduced: true }), 'still-pages')
  for (const patch of [
    { optIn: false },
    { presentationSeconds: 10.01 },
    { alreadyShown: true },
    { independent: true },
    { beforeReading: false },
  ])
    assert.equal(offer(movie, base.t, { ...day, ...patch }), 'book')
  assert.equal(offer(movie, { ...base.t, revision: 4 }, day), 'book')
})
test('skip and finish carry only listening time and prior exposure', () => {
  for (const dest of ['home', 'book'])
    for (const s of [0, 2, 31])
      assert.deepEqual(leave(movie, s, dest), {
        destination: dest,
        book_id: base.t.book_id,
        listened: s === 31 ? 17 : s === 2 ? 1 : 0,
        watchedFull: s === 31,
        presentationSeconds: Math.min(s, 30),
        practiceOnly: s > 0,
      })
})

for (const [label, mutate] of Object.entries({
  'absent movie': () => null,
  'absent timeline': (m) => ({ ...m, timeline: undefined }),
  'last page only': (m) => ({ ...m, timeline: m.timeline.slice(-1) }),
  'changed clip': (m) => {
    m.timeline[1].sha256 = '0'.repeat(64)
    return m
  },
  'changed art': (m) => {
    m.timeline[3].art = m.timeline[1].art
    return m
  },
  id: (m) => {
    m.timeline[0].id = 'p02s1'
    return m
  },
  reordered: (m) => {
    m.timeline.reverse()
    return m
  },
  'missing slot': (m) => {
    delete m.timeline[2]
    return m
  },
  shifted: (m) => {
    m.timeline[0].start += 0.02
    return m
  },
  nonfinite: (m) => {
    m.timeline[0].end = Infinity
    return m
  },
  'fabricated matching edition': (m) => ({ ...m, revision: 99 }),
})) {
  test('board 25: ' + label, () => {
    const bad = mutate(structuredClone(movie))
    for (const reduced of [true, false])
      assert.equal(offer(bad, base.t, { ...day, reduced }), 'book')
    assert.equal(offer(bad, bad, day), 'book')
    for (const destination of ['book', 'home']) {
      assert.equal(leave(bad, NaN, destination).destination, destination)
      assert.deepEqual(leave(bad, 2, destination, base.t), {
        destination,
        book_id: base.t.book_id,
        listened: 0,
        watchedFull: false,
        presentationSeconds: 2,
        practiceOnly: true,
      })
    }
  })
}
test('missing book or policy, stale book clip and malformed exit', () => {
  assert.equal(offer(movie, null, day), 'book')
  assert.equal(offer(movie, base.t, null), 'book')
  const current = structuredClone(base.t)
  current.sentences[1].clear.sha256 = '0'.repeat(64)
  assert.equal(offer(movie, current, day), 'book')
  assert.equal(leave(null, undefined, 'unknown').destination, 'book')
})

test('board 29: 60 total, 54 after numbers, reuse requests counted independently', () => {
  const counts = Object.keys(requests).map(
    (u) =>
      JSON.parse(readFileSync(new URL('./' + u + '.time.json', import.meta.url))).timeline.length
  )
  assert.deepEqual(counts.sort(), [6, 6, 6, 6, 7, 7, 7, 7, 8])
  assert.equal(counts.reduce((n, x) => n + x, 0) - movie.timeline.length, 54)
  assert.equal(Object.values(requests).flatMap(Object.values).length, 19)
})
test('board 29: skip silence and repeated ranges independently of wall time', () => {
  const playedMs = [
    [23000, 24500],
    [0, 2000],
    [0, 2000],
    [0, 2000],
  ]
  const result = leave(movie, { playedMs, displayedMs: 7500, reachedEnd: false }, 'home')
  assert.equal(result.listened, 1)
  assert.equal(result.presentationSeconds, 7.5)
  assert.equal(result.watchedFull, false)
  assert.equal(result.destination, 'home')
  assert.equal(leave(movie, { playedMs: [], displayedMs: 5000, audioFailed: true }).listened, 0)
  assert.equal(leave(movie, 0.5).listened, 0)
  assert.equal(leave(movie, 30).listened, 17)
})
