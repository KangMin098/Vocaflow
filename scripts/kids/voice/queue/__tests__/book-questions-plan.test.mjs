// scripts/kids/voice/queue/__tests__/book-questions-plan.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import { mergeConfig } from '../config.mjs'
import { segmentKey } from '../assemble.mjs'
import { booksCompletedBy, planBookQuestions, questionSources } from '../../book-questions-plan.mjs'

const cfg = { ...mergeConfig(null, null), sentences_per_request_max: 14 }
const cast = { revision: 'voice-g1', roles: { model: { voice: 'Sulafat', style: 'Warm narrator.' } } }
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const book = (n, o = {}) => ({ bookId: id(n), title: `Book ${n}`, stage: 1, stem: false, rights: { hold: false, code_rights_ok: true }, motto_questions: { count: 0, prompt_audio: 0 }, other_work: [], ...o })
const qs = (n) => [`Which picture shows the red ball ${n}?`, `Who is running in book ${n}?`, `Where is the cat in book ${n}?`]

function setup(count, extra = {}) {
  const items = Array.from({ length: count }, (_, i) => book(i + 1))
  const sources = new Map(items.map((b, i) => [b.bookId, { source: 's1a', questions: qs(i + 1) }]))
  return { readiness: { items }, sources, cast, cfg, ...extra }
}

test('질문 묶기: 요청당 14줄 상한 · 여러 책 섞기 · 목소리/말투 하나', () => {
  const res = planBookQuestions(setup(10))
  assert.equal(res.totals.lines, 30)
  assert.deepEqual(res.requests.map((r) => r.segments.length), [14, 14, 2])
  for (const r of res.requests) {
    assert.ok(r.segments.length <= 14)
    assert.deepEqual(r.voices, ['Sulafat'])
    assert.deepEqual(r.styles, ['Warm narrator.'])
    assert.equal(r.kind, 'guide_line')
    assert.equal(r.book_id, undefined)
  }
  const booksIn = new Set(res.requests[0].segments.map((s) => s.id.slice('book-questions/'.length, -3)))
  assert.ok(booksIn.size >= 4, '첫 요청에 여러 책')
  assert.equal(booksCompletedBy(res.books, 1), 4)
  assert.equal(booksCompletedBy(res.books, 3), 10)
  assert.match(res.scope_sha, /^[0-9a-f]{64}$/)
})

test('id·out 규칙: book-questions/<bookId>-qN, /kids/media/<revision>/book-questions/<bookId>-qN.wav', () => {
  const res = planBookQuestions(setup(2))
  const segs = res.requests.flatMap((r) => r.segments)
  assert.deepEqual(segs.map((s) => s.id), [1, 2, 3].map((q) => `book-questions/${id(1)}-q${q}`).concat([1, 2, 3].map((q) => `book-questions/${id(2)}-q${q}`)))
  for (const s of segs) {
    assert.equal(s.out, `/kids/media/voice-g1/${s.id}.wav`)
    assert.equal(s.lane, 'production'); assert.equal(s.lang, 'en'); assert.equal(s.group, 'guide'); assert.equal(s.priority, 0)
  }
})

test('같은 id 에 다른 글이 장부에 있으면 -v2 · 같은 글이면 다시 쓰기 · 대기열에 있는 줄은 뺀다', () => {
  const base = setup(2)
  const old = segmentKey({ text: 'An older question?', voice: 'Sulafat', style: 'Warm narrator.', model: cfg.model })
  const same = segmentKey({ text: qs(1)[1], voice: 'Sulafat', style: 'Warm narrator.', model: cfg.model })
  const ledger = { clips: { [old]: { id: `book-questions/${id(1)}-q1` }, [same]: { id: `book-questions/${id(1)}-q2` } } }
  const queue = { items: [{ state: 'queued', segments: [{ id: `book-questions/${id(2)}-q3`, key: segmentKey({ text: qs(2)[2], voice: 'Sulafat', style: 'Warm narrator.', model: cfg.model }) }] }] }
  const res = planBookQuestions({ ...base, ledger, queue })
  const ids = res.requests.flatMap((r) => r.segments.map((s) => s.id))
  assert.ok(ids.includes(`book-questions/${id(1)}-q1-v2`))
  assert.ok(!ids.includes(`book-questions/${id(1)}-q2`))
  assert.equal(res.reused[0].from, 'ledger')
  assert.deepEqual(res.already_queued, [`book-questions/${id(2)}-q3`])
  assert.equal(res.totals.lines, 4)
})

test('대상·순서: 권리 보류·다른 작업·소리 있음·글 없음 제외, near-complete → 단계 → STEM → 문장 적은 순', () => {
  const items = [
    book(1, { stage: 2 }), book(2, { stage: 1 }), book(3, { stage: 1, stem: true }), book(4, { stage: 1, stem: true }),
    book(5, { stage: 3 }), book(6, { rights: { hold: true } }), book(7, { other_work: ['question_next'] }),
    book(8, { motto_questions: { count: 3, prompt_audio: 3 } }), book(9),
  ]
  const sources = new Map(items.filter((b) => b.bookId !== id(9)).map((b, i) => [b.bookId, { source: 's2a', questions: qs(i + 1) }]))
  const res = planBookQuestions({ readiness: { items }, sources, cast, cfg, nearComplete: { books: [{ bookId: id(5) }] }, sentences: new Map([[id(3), 20], [id(4), 9]]), held: new Map([[id(9), 's4: content_flag']]) })
  assert.deepEqual(res.books.map((b) => b.bookId), [id(5), id(4), id(3), id(2), id(1)])
  assert.deepEqual(res.excluded.map((e) => e.reason), ['rights_hold', 'other_work:question_next', 'no_question_text:s4: content_flag'])
  assert.deepEqual(res.requests[0].segments.slice(0, 3).map((s) => s.id), [1, 2, 3].map((q) => `book-questions/${id(5)}-q${q}`))
})

test('질문 출처: 교체 후보·건너뜀 제외, s7 은 검수 pass 만, 보충 재검수가 앞서고 보류는 뺀다', () => {
  const q = (t) => ({ text: t })
  const slices = {
    s1a: { items: [
      { bookId: 'a', questions: [q('A1?'), q('A2?'), q('A3?')] },
      { bookId: 'b', replace_candidate: { why: 'x' }, questions: [q('B1?'), q('B2?'), q('B3?')] },
      { bookId: 'c', skipped_reason: 'next_four' },
      { bookId: 'd', questions: [q('D1?'), q('D2?'), q('D3?')] },
    ] },
    s7: { items: [{ bookId: 'e', questions: [q('E1?'), q('E2?'), q('E3?')] }, { bookId: 'f', questions: [q('F1?'), q('F2?'), q('F3?')] }] },
  }
  const reviewS7 = { items: [{ bookId: 'e', route: 's7', verdict: 'pass' }, { bookId: 'f', route: 's7', verdict: 'fix' }] }
  const supplement = { items: [
    { bookId: 'b', hold: null, independent_review: { verdict: 'pass' }, questions: [{ prompt: 'B1 new?' }, { prompt: 'B2 new?' }, { prompt: 'B3 new?' }] },
    { bookId: 'd', hold: 'age_review', independent_review: { verdict: 'hold' }, questions: [{ prompt: 'x?' }, { prompt: 'y?' }, { prompt: 'z?' }] },
  ] }
  const { chosen, held } = questionSources({ slices, reviewS7, supplement })
  assert.deepEqual([...chosen.keys()].sort(), ['a', 'b', 'e'])
  assert.equal(chosen.get('b').source, 's7-supplement')
  assert.deepEqual(chosen.get('b').questions, ['B1 new?', 'B2 new?', 'B3 new?'])
  assert.match(held.get('c'), /next_four/)
  assert.match(held.get('d'), /hold age_review/)
  assert.match(held.get('f'), /verdict fix/)
})
