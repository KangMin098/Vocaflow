// scripts/kids/voice/queue/__tests__/phoneme-probe.test.mjs
// 26차-3 낱소리 가능성 시험(phoneme_probe) — 시험 길·checks/ 출력에서만 들어가고, 생산 낱소리는 그대로 막히며, 다시 보내기가 생기지 않는다.
import test from 'node:test'
import assert from 'node:assert/strict'

import { FALLBACK } from '../config.mjs'
import { blockedReason, PROBE_KIND } from '../targets.mjs'
import { emptyQueue, enqueue, enqueueFixes, pickToday } from '../queue.mjs'
import { assemble } from '../assemble.mjs'
import { enqueueProbe, finishProbe, probeSegments } from '../probe.mjs'
import { floatToPcm } from '../split.mjs'

const cfg = { ...FALLBACK, budget: { ...FALLBACK.budget } }
const spec = {
  common: { group: 'check', kind: PROBE_KIND, lane: 'test', priority: 3, lang: 'en', voice: 'Sulafat', model: 'm' },
  requests: [
    { variant: 'R1', style: 'style one', segments: [{ id: 'p/r1/s', out: 'scripts/kids/voice/checks/queue/r1-s.wav', text: '/s/', order: 1 }, { id: 'p/r1/t', out: 'scripts/kids/voice/checks/queue/r1-t.wav', text: '/t/', order: 2 }] },
    { variant: 'R2', style: 'style two', segments: [{ id: 'p/r2/s', out: 'scripts/kids/voice/checks/queue/r2-s.wav', text: 'sssss', order: 1 }] },
  ],
}

test('blockedReason: probe 는 시험 길 + checks/ 출력만, phoneme·letter_phoneme 은 늘 막힘', () => {
  const ok = { kind: PROBE_KIND, lane: 'test', lang: 'en', out: 'scripts/kids/voice/checks/queue/a.wav', text: 'sss' }
  assert.equal(blockedReason(ok), null)
  assert.equal(blockedReason({ ...ok, lane: 'production' }), 'phoneme_probe_test_lane_only')
  assert.equal(blockedReason({ ...ok, lane: 'fix' }), 'phoneme_probe_test_lane_only')
  assert.equal(blockedReason({ ...ok, out: '/kids/media/phonics/sound-s.wav' }), 'phoneme_probe_checks_out_only')
  assert.equal(blockedReason({ ...ok, out: 'scripts/kids/voice/checks/../../../apps/web/public/x.wav' }), 'phoneme_probe_checks_out_only')
  for (const kind of ['phoneme', 'letter_phoneme']) for (const lane of ['production', 'test']) assert.equal(blockedReason({ ...ok, kind, lane }), 'letter_phoneme_blocked')
})

test('probeSegments: 요청마다 style 하나 → assemble 이 요청 둘로', () => {
  const segs = probeSegments(spec)
  assert.equal(segs.length, 3)
  const reqs = assemble(segs, cfg)
  assert.equal(reqs.length, 2)
  assert.ok(reqs.every((r) => r.lane === 'test' && r.kind === PROBE_KIND))
  assert.throws(() => probeSegments({ ...spec, common: { ...spec.common, lane: 'production' } }))
})

test('enqueueProbe: 새 시험 요청만 승인 · 다른 대기 항목은 건드리지 않음 · 재실행 안전', () => {
  const q = emptyQueue()
  q.items.push({ id: 'other', lane: 'production', priority: 1, group: 'narration', kind: 'narration_clear', state: 'queued', segments: [], history: [] })
  const r = enqueueProbe(q, spec, cfg, 't0', '26차-3')
  assert.equal(r.added, 2)
  assert.equal(r.ids.length, 2)
  assert.equal(q.items.find((i) => i.id === 'other').approved, undefined)
  assert.ok(q.items.filter((i) => i.kind === PROBE_KIND).every((i) => i.approved === true && i.approved_by === '26차-3' && i.no_retry))
  const again = enqueueProbe(q, spec, cfg, 't1', '26차-3')
  assert.equal(again.added, 0)
  assert.throws(() => enqueueProbe(emptyQueue(), spec, cfg, 't', ''))
})

test('생산 길로 바꾼 probe 는 대기열에서 막힘(blocked)', () => {
  const q = emptyQueue()
  const reqs = [{ id: 'x', lane: 'production', priority: 3, group: 'check', kind: PROBE_KIND, seconds: 1, segments: [{ n: 1, id: 's', kind: PROBE_KIND, lane: 'production', lang: 'en', out: 'scripts/kids/voice/checks/queue/x.wav', text: 'sss', voice: 'v' }] }]
  assert.equal(enqueue(q, reqs, 't').blocked, 1)
  assert.equal(q.items[0].state, 'blocked')
})

test('enqueueFixes: probe 조각은 다시 넣지 않는다(-tN 없음)', () => {
  const q = emptyQueue()
  enqueueProbe(q, spec, cfg, 't0', '26차-3')
  const n = q.items.length
  const failed = q.items[0].segments
  assert.deepEqual(enqueueFixes(q, failed, cfg, 't1'), { added: 0 })
  assert.equal(q.items.length, n)
})

test('pickToday: 생산·고침 몫이 다 쓰인 날에도 probe 는 시험 몫으로만 나간다', () => {
  const q = emptyQueue()
  enqueueProbe(q, spec, cfg, 't0', '26차-3')
  q.items.push({ id: 'prod', lane: 'production', priority: 1, group: 'narration', state: 'queued', approved: true, segments: [], history: [], added: 't' })
  q.days.D = { tts_calls: { production: cfg.budget.production, fix: cfg.budget.fix, test: 2 }, listen_calls: 0, stopped: null, made_seconds: 0, passed: 0, failed: 0, group_calls: {} }
  const out = pickToday(q, 'D', cfg, null, { share: true })
  assert.deepEqual(out.map((i) => i.lane), ['test', 'test'])
})

test('finishProbe: 무음으로 잘리면 조각마다, 늘 통째 한 파일 · 장부·고침 없이 done', () => {
  const rate = 24000, tone = (sec) => Float32Array.from({ length: Math.round(sec * rate) }, (_, i) => 0.3 * Math.sin(i / 5)), gap = (sec) => new Float32Array(Math.round(sec * rate))
  const samples = Float32Array.from([...gap(0.2), ...tone(0.8), ...gap(1.0), ...tone(0.4), ...gap(0.2)])
  const pcm = floatToPcm(samples)
  const q = emptyQueue()
  enqueueProbe(q, spec, cfg, 't0', '26차-3')
  const item = q.items.find((i) => i.segments.length === 2)
  const written = []
  const probe = finishProbe(item, { pcm, rate }, { at: 't2', root: '/R', write: (f) => written.push(f.replace(/\\/g, '/')) })
  assert.equal(item.state, 'done')
  assert.equal(item.judged_by, 'probe')
  assert.notEqual(probe.cut, 'failed')
  assert.deepEqual(probe.files, item.segments.map((s) => s.out))
  assert.equal(written.length, 3)
  assert.ok(written.every((f) => f.startsWith('/R/scripts/kids/voice/checks/')))
})
