// packages/library-pipeline/src/textbook/ledger-line.test.ts
import { describe, expect, it } from 'vitest'

import { ledgerParagraphs, ledgerSentences, ledgerSourceEligible, ledgerSpanFit, ledgerSpanText, makerDeep, sha256Hex, type LedgerSpanFacts } from './ledger-line'

const BODY = 'First point stands here. Second point follows it! Does a third one ask?\n\n  Another paragraph begins. It ends "quietly." \r\nLast line alone.'

describe('ledgerParagraphs · ledgerSentences — 원장이 가른 방식 그대로', () => {
  it('줄바꿈마다 문단 · 앞뒤 공백 뗌 · 빈 줄 버림 · 1부터', () => {
    expect(ledgerParagraphs(BODY)).toEqual([
      { n: 1, text: 'First point stands here. Second point follows it! Does a third one ask?' },
      { n: 2, text: 'Another paragraph begins. It ends "quietly."' },
      { n: 3, text: 'Last line alone.' },
    ])
    expect(ledgerParagraphs('')).toEqual([])
  })
  it('문장 번호 pN.sM · 글자 위치는 문단 안', () => {
    const p = ledgerParagraphs(BODY)[0]!
    const ss = ledgerSentences(p.text, p.n)
    expect(ss.map((s) => s.id)).toEqual(['p1.s1', 'p1.s2', 'p1.s3'])
    expect(p.text.slice(ss[1]!.start, ss[1]!.end)).toBe('Second point follows it!')
  })
})

describe('ledgerSpanText — 구간의 글자 그대로', () => {
  it('한 문단의 문장 범위', () => {
    expect(ledgerSpanText(BODY, { para_from: 1, para_to: 1, sentence_from: 'p1.s2', sentence_to: 'p1.s3' })).toBe('Second point follows it! Does a third one ask?')
  })
  it('여러 문단 — 문단 사이는 빈 줄 하나 · 끝 문단은 끝 문장까지만', () => {
    expect(ledgerSpanText(BODY, { para_from: 1, para_to: 2, sentence_from: 'p1.s3', sentence_to: 'p2.s1' })).toBe('Does a third one ask?\n\nAnother paragraph begins.')
  })
  it('없는 문단 · 없는 문장 · 거꾸로 된 범위는 null', () => {
    expect(ledgerSpanText(BODY, { para_from: 3, para_to: 4, sentence_from: 'p3.s1', sentence_to: 'p4.s1' })).toBeNull()
    expect(ledgerSpanText(BODY, { para_from: 1, para_to: 1, sentence_from: 'p1.s9', sentence_to: 'p1.s9' })).toBeNull()
    expect(ledgerSpanText(BODY, { para_from: 1, para_to: 1, sentence_from: 'p1.s3', sentence_to: 'p1.s1' })).toBeNull()
  })
})

const span = (over: Partial<LedgerSpanFacts> = {}): LedgerSpanFacts => ({
  decision: 'use',
  rubric_version: '1.1',
  passage: true,
  level: 'H3',
  mean_v: 3.3,
  word_count: 150,
  edit_need: 'light',
  self_contained: 'yes',
  item_types: { topic: 'yes', main_point: 'yes', mood: 'no', blank: 'yes' },
  ...over,
})
const GA = { basis: 'kice3' as const, vlRange: [3.12, 3.5] as const, words: { min: 90, max: 200 } }

describe('ledgerSpanFit — 자리 · 유형에 맞는 구간', () => {
  it('맞는 구간은 통과', () => expect(ledgerSpanFit(span(), 'topic', GA)).toEqual({ ok: true }))
  it('글의 상태는 조건이 아니다 — 판정 · 수준 · 유형 · 낱말 범위 · 낱말 수로만 가른다', () => {
    const cases: [Partial<LedgerSpanFacts>, string, string][] = [
      [{ decision: 'adapt' }, 'topic', 'decision_not_use'],
      [{ rubric_version: '1' }, 'topic', 'rubric'],
      [{ passage: false }, 'topic', 'not_passage'],
      [{ level: 'H2' }, 'topic', 'level'],
      [{ level: 'above' }, 'topic', 'level'],
      [{ self_contained: 'needs_trim' }, 'topic', 'not_self_contained'],
      [{ edit_need: 'adapt' }, 'topic', 'edit_need'],
      [{}, 'mood', 'type_edits_passage'],
      [{}, 'blank', 'type_edits_passage'],
      [{ item_types: { topic: 'no' } }, 'topic', 'type_not_fit'],
      [{ item_types: null }, 'topic', 'type_not_fit'],
      [{ mean_v: 3.12 }, 'topic', 'vocab_range'],
      [{ mean_v: 3.51 }, 'topic', 'vocab_range'],
      [{ mean_v: null }, 'topic', 'vocab_range'],
      [{ word_count: 89 }, 'topic', 'words'],
      [{ word_count: 201 }, 'topic', 'words'],
    ]
    for (const [over, type, reason] of cases) expect(ledgerSpanFit(span(over), type, GA)).toEqual({ ok: false, reason })
  })
  it('범위의 위 끝은 들어간다 · 기준이 바뀌면 수준도 바뀐다', () => {
    expect(ledgerSpanFit(span({ mean_v: 3.5 }), 'topic', GA).ok).toBe(true)
    expect(ledgerSpanFit(span({ level: 'H1', mean_v: 2.8 }), 'topic', { basis: 'g1', vlRange: [2.38, 3.12], words: GA.words }).ok).toBe(true)
  })
})

describe('makerDeep — 재료만 고른다', () => {
  const deep = { thesis_en: 'T', thesis_ko: '논지', title_candidates_en: ['A'], blank_candidates: [{ phrase: 'x' }], order_fit: { verdict: 'mostly' }, adapt_notes_ko: '고칠 곳', syntax_points: [1], background_needed_ko: '' }
  it('유형에 쓸모 있는 값만 · 빈 값은 뺀다 · 없으면 null', () => {
    expect(makerDeep('topic', deep)).toEqual({ thesis_en: 'T', thesis_ko: '논지', title_candidates_en: ['A'] })
    expect(makerDeep('blank', deep)).toEqual({ thesis_en: 'T', thesis_ko: '논지', blank_candidates: [{ phrase: 'x' }] })
    expect(makerDeep('topic', null)).toBeNull()
    expect(makerDeep('topic', { syntax_points: [1] })).toBeNull()
  })
})

describe('ledgerSourceEligible — K1 ① 을 원장으로', () => {
  const passage = ledgerSpanText(BODY, { para_from: 1, para_to: 1, sentence_from: 'p1.s1', sentence_to: 'p1.s3' })!
  const ok = {
    type: 'topic',
    passage,
    articleContent: BODY,
    ledger: { decision: 'use', rubric_version: '1.1', content_sha256: sha256Hex(BODY) },
    span: { passage: true, span_content_sha256: sha256Hex(passage), self_contained: 'yes', edit_need: 'none' },
  }
  it('판정 use · 본문 그대로 · 지문 = 구간이면 적격', () => expect(ledgerSourceEligible(ok)).toEqual({ ok: true }))
  it('본문이 판정 뒤에 바뀌면 풀린다', () => expect(ledgerSourceEligible({ ...ok, articleContent: BODY + ' ' })).toEqual({ ok: false, reason: 'body_changed' }))
  it('문항의 지문이 구간과 한 글자라도 다르면 안 된다', () => expect(ledgerSourceEligible({ ...ok, passage: passage.replace('First', 'first') })).toEqual({ ok: false, reason: 'passage_not_span' }))
  it('원장 행이 없거나 · use 가 아니거나 · 지문 구간이 아니거나 · 지문을 고치는 유형이면 안 된다', () => {
    expect(ledgerSourceEligible({ ...ok, ledger: null }).ok).toBe(false)
    expect(ledgerSourceEligible({ ...ok, ledger: { ...ok.ledger, decision: 'adapt' } })).toEqual({ ok: false, reason: 'decision_not_use' })
    expect(ledgerSourceEligible({ ...ok, ledger: { ...ok.ledger, rubric_version: '1' } })).toEqual({ ok: false, reason: 'rubric' })
    expect(ledgerSourceEligible({ ...ok, span: { ...ok.span, passage: false } })).toEqual({ ok: false, reason: 'not_passage' })
    expect(ledgerSourceEligible({ ...ok, span: { ...ok.span, edit_need: 'adapt' } })).toEqual({ ok: false, reason: 'edit_need' })
    expect(ledgerSourceEligible({ ...ok, type: 'blank' })).toEqual({ ok: false, reason: 'type_edits_passage' })
  })
})
