// scripts/kids/voice/__tests__/tts-checks.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { findSilences, pauseHits, pitchTrack, endingRise, std, speechLoudness, buildPlan, forbidden, estimate, LIMITS, stripMarks, audioTokens } from '../tts-checks.mjs'

const RATE = 16000
function tone(segs) { // [[hz|0, sec, amp]]
  const out = []
  let phase = 0
  for (const [hz, sec, amp = 0.5] of segs) for (let i = 0; i < Math.round(sec * RATE); i++) { phase += 2 * Math.PI * (hz || 0) / RATE; out.push(hz ? amp * Math.sin(phase) : 0) }
  return Float32Array.from(out)
}

test('안쪽 무음만 찾는다(앞뒤 끝 제외, 0.15초 미만 무시)', () => {
  const s = tone([[0, 0.3], [200, 0.5], [0, 0.3], [200, 0.4], [0, 0.1], [200, 0.4], [0, 0.3]])
  const g = findSilences(s, RATE)
  assert.equal(g.length, 1)
  assert.ok(Math.abs(g[0].start - 0.8) < 0.03 && Math.abs(g[0].end - 1.1) < 0.03)
})

test('쉼 표시 적중: 예상 시각 근처 무음만', () => {
  assert.deepEqual(pauseHits([5, 10], 15, [{ start: 0.9, end: 1.1 }], 3), [true, false])
})

test('음높이 추정과 끝 상승', () => {
  const flat = pitchTrack(tone([[200, 1]]), RATE)
  assert.ok(Math.abs(flat[5].hz - 200) < 8)
  const up = endingRise(pitchTrack(tone([[180, 0.8], [260, 0.3]]), RATE))
  assert.ok(up.rise > 3, `rise ${up.rise}`)
  const down = endingRise(pitchTrack(tone([[220, 0.8], [160, 0.3]]), RATE))
  assert.ok(down.rise < -3)
})

test('편차·크기', () => {
  assert.equal(std([2, 2, 2]), 0)
  assert.ok(Math.abs(std([1, 2, 3]) - 1) < 1e-9)
  const loud = speechLoudness(tone([[200, 0.5, 0.5]]), RATE), soft = speechLoudness(tone([[200, 0.5, 0.05]]), RATE)
  assert.ok(Math.abs(loud - soft - 20) < 0.5)
})

test('계획: 상한 안 · 한국어/낱소리/챈트 없음 · 쉼 표시는 받아 적기 대본에서 뺀다', () => {
  const plan = buildPlan()
  assert.ok(plan.length <= LIMITS.attempts)
  assert.ok(estimate(plan).dollars < LIMITS.dollars)
  assert.equal(plan.filter(forbidden).length, 0)
  assert.equal(forbidden({ text: '안녕', style: '' }), 'korean')
  assert.equal(forbidden({ text: 'a', style: 'Sing a song' }), 'phoneme/chant')
  assert.equal(stripMarks('a <short pause> b.'), 'a b.')
  assert.equal(new Set(plan.filter(c => c.speaker && c.speaker !== 'narrator').map(c => c.voice)).size, 3)
})

test('사용량 토큰 읽기', () => {
  assert.equal(audioTokens({ total_output_tokens: 80 }), 80)
  assert.equal(audioTokens(null), null)
})
