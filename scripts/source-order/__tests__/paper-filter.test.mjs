// scripts/source-order/__tests__/paper-filter.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CITE_ANY } from '../../csat/lib-plos.mjs'
import { paperCandidates, screenParagraph, summarize, WINDOW } from '../_paper-filter.mjs'

const w = (n, word = 'word') => Array.from({ length: n }, () => word).join(' ') + '.'

test('문단 거름 — 지시어 시작 · 인용 많음 · 잘린 절 제목 · 인용 지운 뒤 길이', () => {
  assert.equal(screenParagraph('This finding suggests ' + w(160), CITE_ANY).why, 'deixis_start')
  assert.equal(screenParagraph('“Such effects are common ' + w(160), CITE_ANY).why, 'deixis_start')
  assert.equal(screenParagraph('Thistles grow ' + w(160), CITE_ANY).keep, true)
  assert.equal(screenParagraph('Prior work [1] found [2,3] and (Smith, 2020) and [4] ' + w(150), CITE_ANY).why, 'cite_heavy')
  assert.equal(screenParagraph('Data availability statement', CITE_ANY).why, 'cut_heading')
  assert.equal(screenParagraph('4. Materials and methods', CITE_ANY).why, 'cut_heading')
  const s = screenParagraph('Memory fades [12] over time (Smith et al., 2019) ' + w(10), CITE_ANY)
  assert.equal(s.keep, true)
  assert.equal(s.cites, 2)
  assert.equal(s.words, 14)
  assert.doesNotMatch(s.text, /\[|\(Smith/)
})

test('길이 창 150~182 — 한 문단 · 이어지는 두 문단(둘째는 지시어여도) · 잘린 절 뒤는 버림', () => {
  const ps = [
    { n: 1, text: w(160) },
    { n: 2, text: w(100) },
    { n: 3, text: 'These ' + w(60) },
    { n: 4, text: w(300) },
    { n: 5, text: w(20) },
    { n: 6, text: 'Ethics statement' },
    { n: 7, text: w(170) },
  ]
  const r = paperCandidates(ps, CITE_ANY)
  assert.deepEqual(r.candidates, [{ from: 1, to: 1, words: 160 }, { from: 2, to: 3, words: 161 }])
  assert.deepEqual(r.drops, { cut_heading: 1, deixis_start: 1, too_long: 1, too_short: 1 })
  assert.ok(WINDOW.min === 150 && WINDOW.max === 182)
})

test('원천별 요약 · 묶음은 후보 있는 글만 id 차례로 count 편 · 글 내용 없음', () => {
  const res = [
    { id: 'b', source: 'plos', source_id: 'x', sectionsFound: true, candidates: [{ from: 1, to: 1, words: 160 }], drops: { too_long: 2 } },
    { id: 'a', source: 'plos', source_id: 'y', sectionsFound: true, candidates: [{ from: 2, to: 3, words: 170 }], drops: {} },
    { id: 'c', source: 'elife', source_id: 'z', sectionsFound: false, candidates: [], drops: { deixis_start: 1 } },
  ]
  const s = summarize(res, { count: 1 })
  assert.deepEqual(s.bySource.plos, { scanned: 2, no_sections: 0, with_candidates: 2, candidates: 2, drops: { too_long: 2 } })
  assert.equal(s.bySource.elife.no_sections, 1)
  assert.deepEqual(s.picked, [{ id: 'a', source: 'plos', source_id: 'y', candidates: [[2, 3, 170]] }])
})
