// scripts/kids/voice/queue/__tests__/plan-enqueue.test.mjs
// 27차 enqueue-plan — 계획 조각을 생산 길로 넣고, 막힌 종류·key 불일치·모델 불일치는 통째 거절, 장부·대기 열쇠는 빼고, 새 요청만 승인.
import test from 'node:test'
import assert from 'node:assert/strict'

import { FALLBACK } from '../config.mjs'
import { segmentKey } from '../assemble.mjs'
import { emptyQueue } from '../queue.mjs'
import { enqueuePlan, planSegments } from '../plan-enqueue.mjs'

const cfg = { ...FALLBACK, model: 'm', budget: { ...FALLBACK.budget } }
const STYLE = 'Say this single English word once.'
const seg = (w, i, extra = {}) => {
  const s = { group: 'word', kind: 'word', lane: 'production', priority: 2, lang: 'en', voice: 'Sulafat', style: STYLE, model: 'm', id: `phonics-island-words-${w}`, out: `/kids/media/phonics-island/words/${w}.wav`, text: w, order: i, ...extra }
  return { ...s, key: segmentKey(s) }
}
const plan = (segs) => ({ kind: 'test-plan', segments: segs })
const words = ['cash', 'climb', 'in']

test('planSegments: 생산 길 · key 다시 셈 일치', () => {
  const out = planSegments(plan(words.map(seg)), cfg)
  assert.equal(out.length, 3)
  assert.ok(out.every((s) => s.lane === 'production' && s.priority === 2 && s.key === segmentKey(s)))
})

test('planSegments: 막힌 종류·한국어·시험 길·key·모델 불일치는 통째 거절', () => {
  for (const kind of ['phoneme', 'letter_phoneme', 'chant', 'song', 'phoneme_probe']) assert.throws(() => planSegments(plan([seg('a', 0), seg('b', 1, { kind })]), cfg), /거절/)
  assert.throws(() => planSegments(plan([seg('가', 0)]), cfg), /korean_voice_blocked/)
  assert.throws(() => planSegments(plan([seg('a', 0, { lane: 'test' })]), cfg), /생산 길만/)
  assert.throws(() => planSegments(plan([{ ...seg('a', 0), key: 'x' }]), cfg), /key/)
  assert.throws(() => planSegments(plan([seg('a', 0, { model: 'other' })]), { ...cfg }), /모델|key/)
  assert.throws(() => planSegments(plan([seg('a', 0), seg('a', 1)]), cfg), /id 중복/)
  assert.throws(() => planSegments({ segments: [] }, cfg), /segments/)
})

test('enqueuePlan: 한 요청 · 새 요청만 승인 · 다른 대기 항목은 그대로 · 재실행 안전', () => {
  const q = emptyQueue()
  q.items.push({ id: 'other', lane: 'production', priority: 1, group: 'narration', state: 'queued', segments: [{ key: 'k-other' }], history: [] })
  const r = enqueuePlan(q, plan(words.map(seg)), {}, cfg, 't0', '조율 승인 4')
  assert.equal(r.added, 1)
  assert.equal(r.ids.length, 1)
  const it = q.items.find((i) => i.id === r.ids[0])
  assert.equal(it.lane, 'production')
  assert.equal(it.priority, 2)
  assert.equal(it.group, 'word')
  assert.equal(it.segments.length, 3)
  assert.equal(it.approved, true)
  assert.equal(it.approved_by, '조율 승인 4')
  assert.equal(q.items.find((i) => i.id === 'other').approved, undefined)
  const again = enqueuePlan(q, plan(words.map(seg)), {}, cfg, 't1', '조율 승인 4')
  assert.equal(again.added, 0)
  assert.equal(q.items.length, 2)
  assert.throws(() => enqueuePlan(emptyQueue(), plan(words.map(seg)), {}, cfg, 't', ''))
})

test('enqueuePlan: 장부에 있는 열쇠·다른 항목에 대기 중인 열쇠는 뺀다', () => {
  const segs = words.map(seg)
  const q = emptyQueue()
  q.items.push({ id: 'live', lane: 'fix', priority: 1, group: 'word', state: 'queued', segments: [{ key: segs[1].key }], history: [] })
  const r = enqueuePlan(q, plan(segs), { [segs[0].key]: { file: 'x' } }, cfg, 't0', 'by')
  assert.equal(r.reused, 1)
  assert.equal(r.added, 1)
  const it = q.items.find((i) => i.id === r.ids[0])
  assert.deepEqual(it.segments.map((s) => s.text), ['in'])
  // 모두 장부에 있으면 아무것도 넣지 않는다
  const all = Object.fromEntries(segs.map((s) => [s.key, {}]))
  const q2 = emptyQueue()
  assert.equal(enqueuePlan(q2, plan(segs), all, cfg, 't0', 'by').added, 0)
  assert.equal(q2.items.length, 0)
})
