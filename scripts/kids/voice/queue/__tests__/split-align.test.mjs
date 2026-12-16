// scripts/kids/voice/queue/__tests__/split-align.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import { cutAligned, cutForTexts, cutOnSilence, textWeight } from '../split.mjs'
import { drift } from '../verify.mjs'

const RATE = 8000
/** 문장마다 글자 수 비례 소리(사인파) + 문장 사이 gap 초 무음. inner = { 문장번호: 문장 안 쉼 초 }. 반환 { samples, bounds }. */
function synth(texts, gap, inner = {}) {
  const parts = [], bounds = []
  let t = 0
  const tone = (sec) => { const a = new Float32Array(Math.round(sec * RATE)); for (let i = 0; i < a.length; i++) a[i] = 0.5 * Math.sin((2 * Math.PI * 180 * i) / RATE); parts.push(a); t += sec }
  const quiet = (sec) => { parts.push(new Float32Array(Math.round(sec * RATE))); t += sec }
  texts.forEach((x, i) => {
    if (i) { quiet(gap); bounds.push(t - gap / 2) }
    const speak = textWeight(x) * 0.06
    if (inner[i]) { tone(speak / 2); quiet(inner[i]); tone(speak / 2) } else tone(speak)
  })
  const out = new Float32Array(parts.reduce((a, p) => a + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return { samples: out, bounds }
}

const texts = ['"The crow must have been very hungry," said Appa.', 'And Akku drew her teacher… "This is my teacher, Amala Miss," said Akku.', 'She helped me up when I fell down.', 'She is kind.', 'Akku smiled at her drawing and showed it to Amma.', 'They all laughed.']

test('말줄임 안 긴 쉼: 가장 긴 무음 방식은 밀리고, 문장 맞춤은 경계를 모두 맞힌다', () => {
  const { samples, bounds } = synth(texts, 0.65, { 1: 0.9 })
  const old = cutOnSilence(samples, RATE, texts.length, 0.6)
  const oldCuts = old.ranges.slice(1).map((r) => r.start)
  assert.ok(oldCuts.some((c, i) => Math.abs(c - bounds[i]) > 0.3), '옛 방식이 어긋나야 재현')
  const cut = cutForTexts(samples, RATE, texts, [0.6, 0.5, 0.8])
  assert.equal(cut.ok, true)
  assert.equal(cut.how, 'aligned')
  cut.ranges.slice(1).forEach((r, i) => assert.ok(Math.abs(r.start - bounds[i]) < 0.1, `경계 ${i + 1}: ${r.start} vs ${bounds[i]}`))
})

test('문장 사이 무음이 하나 짧아도(0.6 미만) 0.3 후보로 맞춘다 — 뒤 조각이 밀리지 않는다', () => {
  const { samples, bounds } = synth(texts, 0.7)
  // 경계 3 의 무음을 0.4 초로 줄인다
  const s = Array.from(samples)
  const b = bounds[2]
  for (let i = Math.round((b - 0.35) * RATE); i < Math.round((b - 0.2) * RATE); i++) s[i] = 0.5 * Math.sin(i)
  const cut = cutForTexts(Float32Array.from(s), RATE, texts, [0.6, 0.5, 0.8])
  assert.equal(cut.ok, true)
  cut.ranges.slice(1).forEach((r, i) => assert.ok(Math.abs(r.start - bounds[i]) < 0.2, `경계 ${i + 1}: ${r.start} vs ${bounds[i]}`))
})

test('무음 수가 꼭 맞으면 그대로(exact)', () => {
  const { samples } = synth(texts, 0.7)
  assert.equal(cutForTexts(samples, RATE, texts, [0.6]).how, 'exact')
  assert.equal(cutAligned(samples, RATE, ['a'], 0.3).ranges.length, 1)
})

test('흔들림: 다른 검사에 실패한 조각은 기준에서 빠지고 흔들림도 보지 않는다', () => {
  const cfg = { drift_db: 3, drift_semitones: 3, drift_pace_ratio: 1.35 }
  const m = (perWord) => ({ loudness: -20, pitch: 200, perWord })
  const list = [m(0.4), m(0.1), m(1.4), m(0.4), m(0.42)]
  const ok = [true, false, false, true, true]
  const d = drift(list, cfg, ok)
  assert.deepEqual(d, [[], [], [], [], []])
  assert.ok(drift(list, cfg)[2].some((r) => r.startsWith('drift_pace')), '옛 방식(앞 조각 전부)은 흔들림으로 잡던 것')
})
