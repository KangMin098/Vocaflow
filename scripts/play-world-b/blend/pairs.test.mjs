// scripts/play-world-b/blend/pairs.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSync } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { generate } from './audit.mjs'
import { lessons, history } from './scope.mjs'
const base = '../../../apps/web/src/components/kids/papercut/motion/blend-b/'
function load(name) {
  const entry = fileURLToPath(new URL(base + name, import.meta.url))
  const result = buildSync({
    entryPoints: [entry],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  })
  const mod = { exports: {} }
  new Function('module', result.outputFiles[0].text)(mod)
  return mod.exports
}
const { MeaningSession, receive, lessonPairs, spelling, courseClip } = load('session.ts')
const { ball, leaf, stirring } = load('kitchen-motion.ts')
const courses = generate()
test('only eight candidate days, no silent e pair', () => {
  assert.deepEqual(
    Object.keys(lessonPairs).sort(),
    lessons
      .filter((p) => p.pattern !== 'split')
      .map((p) => p.id)
      .sort()
  )
})
for (const plan of lessons.filter((p) => p.pattern !== 'split')) {
  test(plan.id + ' actual word-change, changed chunk, recovery and bounds', () => {
    const course = courses.find((c) => c.id === plan.id)
    const task = course.activities[plan.slot - 1]
    const [a, b] = [task.from, task.target]
    const pair = lessonPairs[plan.id]
    assert.deepEqual(pair, [a.word, b.word])
    for (const [i, w] of [a, b].entries()) {
      assert.equal(courseClip(w.word), w.audio)
      assert.deepEqual(spelling[w.word], plan.pair[i].spans)
    }
    assert.equal(spelling[b.word][plan.changed], task.answer)
    const reviewed = history(courses, plan, b.word).filter((o) => o.phase === 'earlier')
    assert.ok(reviewed.length > 0)
    const row = {
      course: plan.id,
      revision: course.revision,
      activity: task.id,
      audio: {
        [a.word]: { src: a.audio, sha256: '1'.repeat(64) },
        [b.word]: { src: b.audio, sha256: '2'.repeat(64) },
      },
    }
    const event = (goal, pick) => {
      const word = pair[goal],
        other = pair[1 - goal],
        picked = pair[pick],
        letter = (w) => spelling[w][plan.changed]
      return {
        course: plan.id,
        revision: course.revision,
        activity: task.id,
        selectedWord: picked,
        selectedClip: courseClip(picked),
        selectedClipEnded: true,
        completed: pick === goal,
        interrupted: false,
        demonstration: false,
        pendingAssessment: false,
        replays: 0,
        attempt: {
          ask: {
            say: word,
            goal: letter(word),
            contrast: letter(other),
            clip: courseClip(word),
            tests: [letter(word)],
          },
          picked: letter(picked),
          firstTry: true,
          hinted: false,
          heardFull: true,
        },
      }
    }
    for (const goal of [0, 1]) {
      const wrong = event(goal, 1 - goal)
      assert.equal(receive(plan.id, wrong, []), null)
      assert.equal(receive(plan.id, { ...wrong, revision: '2' }, [row]), null)
      assert.equal(receive(plan.id, { ...wrong, selectedClip: courseClip(pair[goal]) }, [row]), null)
      const game = new MeaningSession(receive(plan.id, wrong, [row]))
      game.ready()
      assert.equal(game.active, pair[1 - goal])
      assert.equal(game.settle(), 'retry-mill')
      assert.equal(game.begin(), null)
    }
    const invalid = event(1, 1)
    invalid.attempt.ask.goal = spelling[b.word][plan.changed === 1 ? 0 : 1]
    assert.equal(receive(plan.id, invalid, [row]), null)
    if (plan.id.startsWith('i3-l11-u4') || plan.id.startsWith('i3-l11-u6')) return
    let seed = 4100 + lessons.indexOf(plan),
      last = 0
    function rng() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const hits = Array(6).fill(0)
    for (let i = 0; i < 12000; i++) {
      const goal = rng() < 0.5 ? 0 : 1
      const game = new MeaningSession(receive(plan.id, event(goal, goal), [row]), rng)
      game.ready()
      game.settle()
      assert.equal(game.active, null)
      const cue = game.begin()
      assert.equal(game.pick(0), null)
      game.end(cue.ticket, true)
      const response = game.pick(0)
      assert.ok(response.firstTry && !response.hinted && response.practice)
      assert.equal(cue.file.src, courseClip(response.goal))
      const answer = game.choices.indexOf(response.goal)
      const guesses = [
        0,
        last,
        game.choices.indexOf(a.word),
        game.choices.indexOf(pair[goal]),
        i % 2,
        Math.floor(rng() * 2),
      ]
      guesses.forEach((slot, k) => (hits[k] += Number(slot === answer)))
      last = answer
    }
    console.log(plan.id, hits.join('/'))
    assert.ok(hits.every((n) => Math.abs(n - 6000) < 240))
  })
}
test('fixed page hinge, delayed bottom corner, spoon and hand share a grip throughout the stroke', () => {
  assert.equal(leaf(0).a, 381)
  assert.equal(leaf(1).a, 39)
  assert.ok(leaf(0.4).b > leaf(0.4).a)
  for (let i = 0; i <= 100; i++) {
    const { x, y, gripX, gripY } = stirring(i / 100)
    assert.ok(Math.abs(Math.hypot(gripX - x, gripY - y) - 119) < 1e-6)
    assert.ok(gripX > 239 && gripX < 391)
    assert.ok(x > 74 && x < 326)
  }
  assert.ok(stirring(1).y < 235)
})

test('launch, rim impact and landing stay in contact without crossing the basket', () => {
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000,
      b = ball(t)
    assert.ok(b.x <= 211 && b.y <= 321.001)
    if (t >= 0.57) assert.ok(b.x - 31.5 > 111, 'rebound must clear the launch base')
    if (t <= 0.14) assert.ok(Math.abs(b.cup - b.y - 30) < 0.001)
    assert.ok(Math.hypot(246 - b.x, 195 - b.y) >= 34.999)
  }
  assert.ok(Math.abs(ball(0.57).x - 211) < 1e-8)
  assert.ok(Math.abs(ball(0.57).y - 195) < 1e-8)
  assert.ok(Math.abs(ball(0.83).y - 321) < 1e-8)
  assert.ok(ball(0.9).y < 321)
})
