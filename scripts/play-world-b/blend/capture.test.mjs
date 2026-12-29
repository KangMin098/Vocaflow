// scripts/play-world-b/blend/capture.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { captureWindow } from './capture.mjs'
import { compareWindow } from './measure.mjs'
const clip = { src: '/fixture/ring.wav', sha256: '1'.repeat(64) }
const lesson = { course: 'fixture', activity: 'test', revision: '1', audio: { ring: clip } }
function fixture(kind = 'meaning', registry = [lesson]) {
  let t = 123
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    defaultView: Object.assign(new EventTarget(), { performance: { now: () => t } }),
  })
  const recorder = captureWindow(doc, registry, lesson, kind, {
    device: 'test',
    material: 'fixture',
    responseMs: 850,
  })
  const play = (start, end, extra = {}) => {
    t = 123 + end
    recorder.onPlayback({
      ...clip,
      word: 'ring',
      start: 123 + start,
      end: t,
      replay: false,
      outcome: 'ended',
      ...extra,
    })
  }
  return {
    doc,
    recorder,
    play,
    finish() {
      t = Math.max(t, 300123)
      return recorder.finish()
    },
  }
}
test('fixture clock only: pairs full foreground windows and trims crossing playback', () => {
  const a = fixture(),
    b = fixture('listen-pick')
  for (const f of [a, b]) f.play(150, 1100)
  a.play(1300, 2250, { replay: true })
  a.recorder.onPresentation({ start: 1223, end: 1423 })
  a.play(299800, 300750)
  const result = compareWindow(lesson, a.finish(), b.finish())
  assert.deepEqual(result.game, {
    initialWaitMs: 150,
    animationMs: 200,
    spokenMs: 2100,
    silentMs: 297900,
    words: 2,
    replays: 1,
    interrupted: 1,
  })
  assert.equal(a.finish(), null)
})
test('empty registry, wrong revision, duplicate lesson, hidden tab, early exit and changed WAV cannot measure', () => {
  for (const registry of [[], [{ ...lesson, revision: '2' }], [lesson, lesson]])
    assert.equal(fixture('meaning', registry).recorder, null)
  assert.equal(fixture().recorder.finish(), null)
  for (const change of [
    (f) => f.doc.dispatchEvent(new Event('visibilitychange')),
    (f) => f.doc.defaultView.dispatchEvent(new Event('pagehide')),
    (f) => f.recorder.cancel(),
    (f) => f.play(1111, 1300, { sha256: '2'.repeat(64) }),
  ]) {
    const f = fixture()
    f.play(50, 850)
    change(f)
    assert.equal(f.finish(), null)
  }
})

test('unaccepted course cannot be promoted by local traces', async () => {
  const { verifyWindow } = await import('./verify-window.mjs')
  const denied = () => assert.fail('trace read before approval')
  const record = { accepted: [], rows: [{ id: lesson.course, reasons: ['no-audio'] }] }
  assert.deepEqual(verifyWindow(record, lesson.course, denied, denied), {
    status: 'unmeasured',
    reasons: ['no-audio'],
  })
  assert.equal(verifyWindow({ ...record, accepted: [lesson] }, lesson.course).status, 'unmeasured')
})
