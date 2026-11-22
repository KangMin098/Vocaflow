// scripts/source-genre/__tests__/seed-rewrite.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { chunkItem, draftProblem, holdingRow, htmlToText, sourceIdOf, specRules } from '../_seed-rewrite.mjs'

const spec = { demand_source: 'learning_map', band: 'top', item_type: 'blank', length_window: { min: 20, max: 60 }, structure_req: ['general_statement_slot'] }
const card = { id: '11111111-1111-1111-1111-111111111111', origin_ref: '22222222-2222-2222-2222-222222222222', rights_bundle: 'B', topic: 't', key_terms: ['a'], thesis_skeleton: [{ role: 'claim', kind: 'x' }], mode: null, register: null, field: 'social' }
const body = 'Rules shape how groups act. People follow them without thinking. Yet rules change when needs change. A rule that once helped may later block. Groups that notice this adjust early and keep working well together.'

test('specRules — 길이 창 없으면 null', () => {
  assert.equal(specRules({ ...spec, length_window: null }), null)
  assert.deepEqual(specRules(spec).words, [20, 60])
})

test('chunkItem — 원천 주소 · 원문 칸 없음', () => {
  const it = chunkItem({ ...card, source_url: 'https://x.org' }, spec)
  assert.equal('source_url' in it, false)
  assert.equal(it.source_id, sourceIdOf(card.id, spec))
})

test('draftProblem — 꼴 검사', () => {
  const rules = specRules(spec)
  const ids = new Set([card.id])
  assert.equal(draftProblem({ card_id: card.id, title: 'T', content: body }, rules, ids), null)
  assert.equal(draftProblem({ card_id: 'x', title: 'T', content: body }, rules, ids), 'unknown_card')
  assert.equal(draftProblem({ card_id: card.id, title: 'T', content: 'Too short. Really.' }, rules, ids), 'words_out_of_window')
  assert.equal(draftProblem({ card_id: card.id, title: '', content: body }, rules, ids), 'bad_title')
})

test('htmlToText — 스크립트 · 태그 제거', () => {
  assert.equal(htmlToText('<p>Hi <b>there</b></p><script>x()</script>&amp; you'), 'Hi there & you')
})

test('holdingRow — original · seed_card_id · 원문 없음', () => {
  const sim = { verdict: 'pass', reasons: [], longestRun: 0, covered: 0, newWords: 40, structure: { share: 0 } }
  const row = holdingRow({ draft: { card_id: card.id, title: 'T', content: body }, card, spec, rules: specRules(spec), sim, batchId: 'b', run: 'r', checkedAt: 'now' })
  assert.equal(row.source, 'original')
  assert.equal(row.composed_spec.seed_card_id, card.id)
  assert.equal(row.composed_spec.route, 'P4R')
  assert.equal(row.source_url, '')
  assert.equal(row.content_hash.length, 64)
})

test('specRules — 띠 맞춤 지시(hak2 는 쉽게 쓰기 지시 · top 은 범위만)', async () => {
  const { bandGuidance, setWritingTable, writingTable } = await import('../_seed-rewrite.mjs')
  const saved = writingTable()
  setWritingTable(null)
  const r = specRules({ ...spec, band: 'hak2' })
  assert.equal(r.band_fit.band, 'hak2')
  assert.ok(r.band_fit.instructions.length >= 4)
  assert.equal(r.band_fit.targets['clauses per sentence'], '0.33–0.57')
  assert.equal(bandGuidance('top').instructions.length, 0)
  assert.equal(bandGuidance('below'), null)
  setWritingTable(saved)
})

test('bandFit — 축별 in/edge/out · 글은 가장 나쁜 축', async () => {
  const { bandFit } = await import('../_seed-rewrite.mjs')
  const prose = { sent_mean: [12, 16, 20, 23, 29], abstract_ratio: [0.06, 0.17, 0.26, 0.35, 0.52] }
  assert.equal(bandFit({ sent_mean: 18, abstract_ratio: 0.2 }, prose, ['sent_mean', 'abstract_ratio']).band_fit, 'in')
  const e = bandFit({ sent_mean: 25, abstract_ratio: 0.2 }, prose, ['sent_mean', 'abstract_ratio'])
  assert.equal(e.band_fit, 'edge')
  assert.deepEqual(e.off_axes.map((o) => [o.axis, o.dir]), [['sent_mean', 'high']])
  assert.equal(bandFit({ sent_mean: 25, abstract_ratio: 0.6 }, prose, ['sent_mean', 'abstract_ratio']).band_fit, 'out')
  assert.equal(bandFit({ sent_mean: 10 }, prose, ['sent_mean']).off_axes[0].dir, 'low')
})

test('bandGuidance — 유형 칸이 있으면 표에서(목표 범위 · 올릴/내릴 축 줄 · 갈래 줄)', async () => {
  const { bandGuidance, setWritingTable, writingTable } = await import('../_seed-rewrite.mjs')
  const saved = writingTable()
  setWritingTable({ table: { mood: { hak2: { n: 19, hit_rate: 0, exam_src: '기출 심경 35편', group: 'narrative', targets: { vl_avg: [2.5, 3.1], sent_mean: [14, 18] }, raise: ['vl_avg', 'judge_inference'], lower: ['sent_mean'] } } } })
  const g = bandGuidance('hak2', 'mood')
  assert.equal(g.type, 'mood')
  assert.equal(g.targets['mean word level (V-Level)'], '2.5–3.1')
  assert.equal(g.instructions.length, 4)
  assert.match(g.instructions[0], /narrative/)
  assert.match(g.instructions[1], /Vocabulary up/)
  assert.equal(bandGuidance('hak2', 'topic').source, 'band-wide targets (BAND_TARGETS)')
  setWritingTable(saved)
})
