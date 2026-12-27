// scripts/play-world-c/stories.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { evidence, requests, verify } from './audit.mjs'
import { offer, leave } from './reading.mjs'
import { stories } from './stories.mjs'
import { prepare, render, turn, width, height } from './stage.mjs'

const day = {
  beforeReading: true,
  optIn: true,
  independent: false,
  alreadyShown: false,
  learningSeconds: 120,
  presentationSeconds: 0,
}
// Dev bundle questions, 2026-12-27. One-based answer pages. Never sent to the child.
const overlap = {
  animals: [1, 6, 7],
  'body-friends': [4, 6, 3],
  breakfast: [3, 2, 4],
  colors: [5, 6, 2],
  'feet-go': [5, 6, 4],
  'hands-help': [4, 2, 5],
  'my-room': [1, 3, 5],
  numbers: [4, 3, 2],
  'sky-things': [5, 6, 8],
}
for (const unit of Object.keys(requests))
  test(unit + ' binds each clip and image to the reviewed edition', () => {
    const e = evidence(unit)
    verify(e)
    const movie = JSON.parse(readFileSync(new URL('./' + unit + '.time.json', import.meta.url)))
    const lines = movie.timeline
    assert.equal(lines.length, e.pages.length)
    for (const [i, line] of lines.entries()) {
      const s = e.t.sentences[i]
      assert.equal(line.sceneStart, i === 0 ? 0 : lines[i - 1].sceneEnd)
      assert.deepEqual(
        [line.page, line.id, line.text, line.art, line.sha256],
        [i + 1, s.id, s.text, e.pages[i].webp_sha256, s.clear.sha256]
      )
      assert(line.start - line.sceneStart > 10 / 30 && line.sceneEnd - line.end > 0.25)
      assert(Math.abs(line.end - line.start - s.clear.seconds) < 0.005)
      if (stories[unit]) {
        assert.equal(line.accent, line.start + stories[unit][i].cue)
        assert(line.accent >= line.start && line.accent < line.end)
      }
      for (const field of ['sha256', 'art', 'start', 'end', 'text', 'sceneEnd']) {
        const bad = structuredClone(movie)
        bad.timeline[i][field] = null
        assert.equal(offer(bad, e.t, day), 'book')
      }
    }
    assert.equal(lines.at(-1).sceneEnd, 30)
    assert(overlap[unit].every((p) => lines[p - 1].page === p))
    assert.equal(offer(movie, e.t, day), 'movie')
    assert.equal(offer(movie, e.t, { ...day, reduced: true }), 'still-pages')
    for (const change of [
      { independent: true },
      { alreadyShown: true },
      { beforeReading: false },
      { optIn: false },
      { presentationSeconds: 0.001 },
    ])
      assert.equal(offer(movie, e.t, { ...day, ...change }), 'book')
    for (const dest of ['home', 'book'])
      assert.deepEqual(leave(movie, 1, dest, e.t), {
        destination: dest,
        book_id: e.t.book_id,
        listened: 0,
        watchedFull: false,
        presentationSeconds: 1,
        practiceOnly: true,
      })
  })

test('animals: grounded feet, unaltered reduced page, motion and no next page during the question', async () => {
  const { pages } = evidence('animals')
  let question
  for (const [i, plan] of stories.animals.entries()) {
    const l = await prepare(pages[i], plan)
    assert.equal(render(l, plan.cue, true), l.plate)
    const active = render(l, plan.cue)
    assert(!active.equals(l.plate))
    if (plan.ground) {
      const fixed = Math.ceil((plan.ground * height) / 320 + 6) * width * 3
      assert(active.subarray(fixed).equals(l.plate.subarray(fixed)))
    }
    if (i === 4) question = active
    if (i === 5) {
      assert(turn(active, question, 0).equals(question))
      assert(turn(active, question, 1).equals(active))
    }
  }
})
