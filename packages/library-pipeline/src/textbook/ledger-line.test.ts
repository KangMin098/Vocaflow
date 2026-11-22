// packages/library-pipeline/src/textbook/ledger-line.test.ts
import { describe, expect, it } from 'vitest'

import * as L from './ledger-line'
import { implicationUnderlineProblem, blankRestored, buildInsertPayload, checkLedgerInsertItem, insertNormalized, insertPassage, insertSentences, ledgerParagraphs, ledgerSentences, ledgerRestoredPassage, ledgerSourceEligible, ledgerSpanFit, ledgerSpanText, makerDeep, sha256Hex, type LedgerSpanFacts } from './ledger-line'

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
      [{ rubric_version: '1.2-sub' }, 'topic', 'rubric'],
      [{ passage: false }, 'topic', 'not_passage'],
      [{ level: 'H2' }, 'topic', 'level'],
      [{ level: 'above' }, 'topic', 'level'],
      [{ self_contained: 'needs_trim' }, 'topic', 'not_self_contained'],
      [{ edit_need: 'adapt' }, 'topic', 'edit_need'],
      [{}, 'order', 'type_edits_passage'],
      [{}, 'vocab', 'type_edits_passage'],
      [{ item_types: { blank: 'no' } }, 'blank', 'type_not_fit'],
      [{ item_types: { insert: 'no' } }, 'insert', 'type_not_fit'],
      [{ genre: 'letter_notice' }, 'topic', 'genre_type'],
      [{ genre: 'letter_notice' }, 'main_point', 'genre_type'],
      [{ genre: 'narrative', item_types: { implication: 'yes' } }, 'implication', 'genre_type'],
      [{ genre: 'letter_notice', item_types: { implication: 'yes' } }, 'implication', 'genre_type'],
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
  it('띠 길(S43 · S48 생산 기본) — 켜면 띠로만 고르고 띠 판정이 없는 구간은 뺀다', () => {
    const top = { exam_band: 'top', band_fit: 'edge' }
    // 꺼짐: 띠가 있어도 1.1 수준으로만
    expect(ledgerSpanFit(span({ level: 'H2', band: top }), 'topic', GA)).toEqual({ ok: false, reason: 'level' })
    const ON = { ...GA, bandRule: true }
    // 켜짐: 1.1 은 H2 지만 띠가 top 이면 고3(kice3) 자리에 든다
    expect(ledgerSpanFit(span({ level: 'H2', band: top }), 'topic', ON)).toEqual({ ok: true })
    // 1.1 은 H3 이지만 띠가 hak2 면 고3 자리에서 빠진다
    expect(ledgerSpanFit(span({ band: { exam_band: 'hak2', band_fit: 'in' } }), 'topic', ON)).toEqual({ ok: false, reason: 'band' })
    // 띠 밖(out)은 쓰지 않는다
    expect(ledgerSpanFit(span({ band: { exam_band: 'above', band_fit: 'out' } }), 'topic', ON)).toEqual({ ok: false, reason: 'band' })
    // 띠 판정이 없으면 뺀다(S48)
    expect(ledgerSpanFit(span({ band: null }), 'topic', ON)).toEqual({ ok: false, reason: 'no_band' })
    expect(ledgerSpanFit(span({ level: 'H2', band: null }), 'topic', ON)).toEqual({ ok: false, reason: 'no_band' })
    // 이웃 띠 · 띠 밖 쉬움도 안 된다(정확한 띠만)
    expect(ledgerSpanFit(span({ band: { exam_band: 'below', band_fit: 'out' } }), 'topic', { ...ON, basis: 'g1' })).toEqual({ ok: false, reason: 'band' })
    expect(ledgerSpanFit(span({ level: 'H3', band: { exam_band: 'hak1', band_fit: 'edge' } }), 'topic', { ...ON, basis: 'g1' })).toEqual({ ok: true })
    // LONG_A 8 「기초」: bandTarget below 면 below(out) 만 받고 기준 띠는 뺀다
    const BASIC = { ...ON, basis: 'g1' as const, bandTarget: 'below' as const }
    expect(ledgerSpanFit(span({ band: { exam_band: 'below', band_fit: 'out' } }), 'topic', BASIC)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ band: { exam_band: 'hak1', band_fit: 'in' } }), 'topic', BASIC)).toEqual({ ok: false, reason: 'band' })
    expect(ledgerSpanFit(span({ band: null }), 'topic', BASIC)).toEqual({ ok: false, reason: 'no_band' })
    // 낱말 범위 거름을 끌 수 있다(겹침 재기용)
    expect(ledgerSpanFit(span({ mean_v: 2.0 }), 'topic', GA)).toEqual({ ok: false, reason: 'vocab_range' })
    expect(ledgerSpanFit(span({ mean_v: 2.0 }), 'topic', { ...GA, skipVocabRange: true })).toEqual({ ok: true })
  })
    // 설명문의 함축은 그대로 된다(S50)
    expect(ledgerSpanFit(span({ genre: 'expository', item_types: { implication: 'yes' } }), 'implication', GA)).toEqual({ ok: true })
  it('편지 · 안내문 갈래는 목적 쪽으로만 — 주제 · 요지 · 제목 · 요약은 거르고 목적은 받는다(S42)', () => {
    expect(ledgerSpanFit(span({ genre: 'letter_notice', item_types: { purpose: 'yes' } }), 'purpose', GA)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ genre: 'expository' }), 'topic', GA)).toEqual({ ok: true })
  })
  it('빈칸은 원장 길이 받는다(S38 — 정답으로 되살리는 유형)', () => expect(ledgerSpanFit(span(), 'blank', GA)).toEqual({ ok: true }))
  it('심경은 원장 길이 지문 그대로 받는다(S45) · 판정이 맞지 않으면 거른다', () => {
    expect(ledgerSpanFit(span({ genre: 'narrative', item_types: { mood: 'yes' } }), 'mood', GA)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ item_types: { mood: 'no' } }), 'mood', GA)).toEqual({ ok: false, reason: 'type_not_fit' })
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
    expect(ledgerSourceEligible({ ...ok, type: 'grammar' })).toEqual({ ok: false, reason: 'type_edits_passage' })
  })
})

describe('문장 넣기(insert) — 구간에서 한 문장을 뺀다', () => {
  const S = ['The first sentence opens the whole topic here.', 'However, this second one turns against that view.', 'A third sentence then gives one clear example.', 'That example shows why the turn matters so much.', 'The fifth sentence closes the short argument well.', 'Finally a sixth one adds a brief closing remark.']
  const SPAN = `${S.slice(0, 3).join(' ')}

${S.slice(3).join(' ')}`
  const RATIONALE = '주어진 문장의 "That example" 은 바로 앞 문장의 예시를 받으므로 셋째 문장 뒤에만 들어간다. 다른 자리에서는 가리키는 예시가 아직 나오지 않았다.'

  it('문단이 나뉜 구간도 문장으로 편다 — 이은 글자가 구간의 낱말과 같다', () => {
    expect(insertSentences(SPAN)).toEqual(S)
    expect(insertNormalized(SPAN)).toBe(S.join(' '))
  })
  it('문장이 5~10개가 아니거나 6낱말보다 짧은 문장이 있으면 못 쓴다', () => {
    expect(insertSentences(S.slice(0, 4).join(' '))).toBeNull()
    expect(insertSentences([...S.slice(0, 5), 'Too short here.'].join(' '))).toBeNull()
  })
  it('뺀 문장을 정답 자리에 끼우면 구간이 되살아난다', () => {
    const payload = buildInsertPayload(S, 3)
    expect(payload).toEqual({ remaining: [S[0], S[1], S[2], S[4], S[5]], insert_sentence: S[3], gap_count: 6 })
    expect(insertPassage(payload, 3)).toBe(S.join(' '))
    expect(insertPassage(payload, 2)).not.toBe(S.join(' '))
    expect(insertPassage(payload, 9)).toBeNull()
  })
  it('형식 관문: 정답 자리 1~5 · 해설에 한글과 인용', () => {
    expect(checkLedgerInsertItem({ payload: buildInsertPayload(S, 3), position: 3, rationale_ko: RATIONALE })).toEqual([])
    expect(checkLedgerInsertItem({ payload: buildInsertPayload(S, 0), position: 0, rationale_ko: RATIONALE })).toContain('정답 자리가 1~5(그리고 문장 수 안)가 아니다')
    expect(checkLedgerInsertItem({ payload: buildInsertPayload(S, 3), position: 3, rationale_ko: '짧다' })).toContain('해설이 비었거나 너무 짧다')
    expect(checkLedgerInsertItem({ payload: buildInsertPayload(S, 3), position: 3, rationale_ko: 'x'.repeat(50) })).toContain('해설에 한글이 없다')
    expect(checkLedgerInsertItem({ payload: null, position: 1, rationale_ko: RATIONALE })).toEqual(['문항의 재료(remaining · insert_sentence)가 없다'])
  })
  it('K1 ① — 지금 본문에서 다시 꺼낸 구간과 견준다: 문장을 고치거나 자리를 틀리게 적으면 풀린다', () => {
    const body = `Intro line stands alone here.
${SPAN}`
    const spanText = ledgerSpanText(body, { para_from: 2, para_to: 3, sentence_from: 'p2.s1', sentence_to: 'p3.s3' })!
    expect(spanText).toBe(SPAN)
    const payload = buildInsertPayload(S, 3)
    const base = { type: 'insert', articleContent: body, ledger: { decision: 'use', rubric_version: '1.1', content_sha256: sha256Hex(body) }, span: { passage: true, span_content_sha256: sha256Hex(SPAN), self_contained: 'yes', edit_need: 'none' }, spanText }
    expect(ledgerSourceEligible({ ...base, passage: insertPassage(payload, 3)! })).toEqual({ ok: true })
    expect(ledgerSourceEligible({ ...base, passage: insertPassage(payload, 2)! })).toEqual({ ok: false, reason: 'passage_not_span' })
    expect(ledgerSourceEligible({ ...base, passage: insertPassage({ ...payload, insert_sentence: 'That example shows why it matters.' }, 3)! })).toEqual({ ok: false, reason: 'passage_not_span' })
    expect(ledgerSourceEligible({ ...base, spanText: null, passage: insertPassage(payload, 3)! })).toEqual({ ok: false, reason: 'span_not_reproduced' })
  })
})

describe('빈칸(blank · S38) — 정답 선지로 되살린 글자 = 판정한 구간', () => {
  const SPAN = ['Builders once judged a hall by its decoration.', 'They learned that acoustics shape whatever the ear receives, and a fine hall is judged by how it shapes sound.'].join(String.fromCharCode(10, 10))
  const body = ['Intro line stands alone here.', SPAN].join(String.fromCharCode(10))
  const blanked = SPAN.replace('by how it shapes sound', '____')
  const choices = ['by the size of its seats', 'by how it shapes sound', 'by the gold on its walls', 'by how loudly it echoes', 'by who designed its roof']
  const base = { type: 'blank', articleContent: body, ledger: { decision: 'use', rubric_version: '1.1-sub', content_sha256: sha256Hex(body) }, span: { passage: true, span_content_sha256: sha256Hex(SPAN), self_contained: 'yes', edit_need: 'none' } }
  it('빈칸에 정답 선지를 넣으면 구간이 되살아난다 — 문단 나눔도 그대로', () => {
    expect(blankRestored(blanked, choices[1])).toBe(SPAN)
    expect(ledgerRestoredPassage('blank', { passage: blanked, choices }, { answer: 2 })).toBe(SPAN)
    expect(ledgerSourceEligible({ ...base, passage: ledgerRestoredPassage('blank', { passage: blanked, choices }, { answer: 2 })! })).toEqual({ ok: true })
  })
  it('정답이 틀리면(다른 선지를 넣으면) 구간과 달라 풀린다', () => {
    expect(ledgerSourceEligible({ ...base, passage: ledgerRestoredPassage('blank', { passage: blanked, choices }, { answer: 3 })! })).toEqual({ ok: false, reason: 'passage_not_span' })
  })
  it('정답 선지가 지운 말과 한 글자라도 다르면(바꿔 쓴 말) 풀린다', () => {
    const para = choices.map((c, i) => (i === 1 ? 'by how it shapes the sound' : c))
    expect(ledgerSourceEligible({ ...base, passage: ledgerRestoredPassage('blank', { passage: blanked, choices: para }, { answer: 2 })! })).toEqual({ ok: false, reason: 'passage_not_span' })
  })
  it('빈칸이 없거나 둘이거나 · 밑줄 개수가 다르거나 · 넣을 말이 비면 되살리지 않는다', () => {
    expect(blankRestored(SPAN, 'x')).toBeNull()
    expect(blankRestored(blanked.replace('decoration', '____'), choices[1])).toBeNull()
    expect(blankRestored(SPAN.replace('by how it shapes sound', '_____'), choices[1])).toBeNull()
    expect(blankRestored(SPAN.replace('by how it shapes sound', '___'), choices[1])).toBeNull()
    expect(blankRestored(blanked, '  ')).toBeNull()
    expect(blankRestored(blanked, 'a ____ b')).toBeNull()
  })
  it('정답 번호가 선지 밖이면 되살리지 않는다 · 지문 밖 고침도 잡는다', () => {
    expect(ledgerRestoredPassage('blank', { passage: blanked, choices }, { answer: 6 })).toBeNull()
    expect(ledgerRestoredPassage('blank', { passage: blanked, choices }, { answer: 0 })).toBeNull()
    expect(ledgerRestoredPassage('blank', { passage: blanked, choices: null }, { answer: 2 })).toBeNull()
    const touched = blanked.replace('Builders once', 'Builders long ago')
    expect(ledgerSourceEligible({ ...base, passage: ledgerRestoredPassage('blank', { passage: touched, choices }, { answer: 2 })! })).toEqual({ ok: false, reason: 'passage_not_span' })
  })
  it('유형별 되살리기: 그대로 싣는 유형은 지문 그대로 · 넣기는 정답 자리 · 받지 않는 유형은 null', () => {
    expect(ledgerRestoredPassage('topic', { passage: SPAN }, { answer: 1 })).toBe(SPAN)
    expect(ledgerRestoredPassage('insert', buildInsertPayload(['A b c d e f.', 'G h i j k l.', 'M n o p q r.'], 1) as unknown as Record<string, unknown>, { position: 1 })).toBe('A b c d e f. G h i j k l. M n o p q r.')
    expect(ledgerRestoredPassage('vocab', { passage: SPAN }, { answer: 1 })).toBeNull()
    expect(ledgerRestoredPassage('grammar', { passage: SPAN }, { answer: 1 })).toBeNull()
  })
})

describe('함축(implication · S41) — 밑줄 구절 형식', () => {
  const P = 'Old maps left blank spaces where nobody had been. A blank space was an invitation to go and look. Modern maps fill every corner, and the invitation quietly disappears.'
  it('지문에 한 번 · 2~15낱말 · 문장 안의 표현이면 통과', () => {
    expect(implicationUnderlineProblem(P, 'the invitation quietly disappears')).toBeNull()
    expect(implicationUnderlineProblem(P, 'an invitation to go and look')).toBeNull()
  })
  it('없거나 · 두 번 있거나 · 한 낱말이거나 · 문장 전체거나 · 앞뒤 빈칸 · 빈 값이면 이유를 낸다', () => {
    expect(implicationUnderlineProblem(P, 'a promise to stay home')).toBe('밑줄 구절이 지문에 그대로 있지 않다')
    expect(implicationUnderlineProblem(P, 'blank space')).toMatch(/두 번 이상/)
    expect(implicationUnderlineProblem(P, 'Modern')).toMatch(/1낱말/)
    expect(implicationUnderlineProblem(P, 'A blank space was an invitation to go and look.')).toMatch(/문장 전체/)
    expect(implicationUnderlineProblem(P, 'A blank space was an invitation to go and look')).toMatch(/문장 전체/)
    expect(implicationUnderlineProblem(P, ' quietly disappears')).toMatch(/앞뒤에 빈칸/)
    expect(implicationUnderlineProblem(P, '')).toBe('밑줄 구절이 비었다')
    expect(implicationUnderlineProblem(P, null)).toBe('밑줄 구절이 비었다')
  })
})

describe('어휘(vocab_choice · S47) — 원장 되살림 길', () => {
  const S = ['People often assume that memory works like a recording.', 'In fact, each recall rebuilds the event from pieces.', 'This is why vivid memories can still be wrong.', 'Confidence does not guarantee accuracy.', 'Careful witnesses therefore check their stories against records.']
  const marks = [
    { sentenceIdx: 0, word: 'assume' },
    { sentenceIdx: 1, word: 'rebuilds' },
    { sentenceIdx: 2, word: 'vivid' },
    { sentenceIdx: 3, word: 'guarantee' },
    { sentenceIdx: 4, word: 'check' },
  ]
  const R = '「' + 'x'.repeat(10) + '」 "rebuilds" 는 앞의 "recording" 과 맞서야 하므로 ② 의 낱말이 어색하다. 나머지는 문맥에 맞는다.'
  it('정답 자리의 낱말만 바꾸고 · 되돌리면 구간 글자가 된다', () => {
    const p = L.buildVocabPayload(S, marks, 2, 'copies')
    expect(p.sentences[1]).toBe('In fact, each recall copies the event from pieces.')
    expect(p.underlines.map((u) => u.label)).toEqual(['①', '②', '③', '④', '⑤'])
    expect(p.underlines[1]!.word).toBe('copies')
    expect(L.vocabRestored(p, { position: 2, original: 'rebuilds' })).toBe(S.join(' '))
    expect(L.ledgerRestoredPassage('vocab_choice', p as never, { position: 2, original: 'rebuilds' })).toBe(S.join(' '))
    expect(L.checkLedgerVocabItem({ payload: p, position: 2, original: 'rebuilds', rationale_ko: R })).toEqual([])
  })
  it('형식 관문 — 밑줄 낱말이 문장에 한 번 · 차례 · 원래 낱말과 다름', () => {
    const p = L.buildVocabPayload(S, marks, 2, 'copies')
    expect(L.checkLedgerVocabItem({ payload: p, position: 2, original: 'copies', rationale_ko: R }).join()).toMatch(/같다/)
    const twice = L.buildVocabPayload(['the the cat sat here now.', ...S.slice(1)], [{ sentenceIdx: 0, word: 'the' }, ...marks.slice(1)], 3, 'dull')
    expect(L.checkLedgerVocabItem({ payload: twice, position: 3, original: 'vivid', rationale_ko: R }).join()).toMatch(/한 번만/)
    const order = L.buildVocabPayload(S, [marks[1]!, marks[0]!, ...marks.slice(2)], 3, 'dull')
    expect(L.checkLedgerVocabItem({ payload: order, position: 3, original: 'vivid', rationale_ko: R }).join()).toMatch(/차례/)
  })
  it('원장 구간 적합은 vocab 판정을 본다', () => {
    expect(ledgerSpanFit(span({ item_types: { vocab: 'yes' } }), 'vocab_choice', GA)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ item_types: { vocab: 'no' } }), 'vocab_choice', GA)).toEqual({ ok: false, reason: 'type_not_fit' })
  })
})

describe('무관한 문장(irrelevant) — 원장 길', () => {
  const SIX = [
    'Cities have long relied on trees to cool their streets in summer.',
    'A single mature tree can shade a whole sidewalk for hours each day.',
    'This shade lowers the temperature that pedestrians actually feel.',
    'Trees also release water vapor, which further cools the surrounding air.',
    'As a result, neighborhoods with more trees use less energy for air conditioning.',
    'Planners therefore treat urban forests as part of the cooling system itself.',
  ]
  const spanText = `${SIX.slice(0, 3).join(' ')}\n\n${SIX.slice(3).join(' ')}`
  const ADDED = 'Some tree species are prized mainly for the beautiful color of their autumn leaves.'
  const RAT = '끼운 문장 "autumn leaves" 는 나무를 말하지만 단풍의 아름다움으로 화제를 돌려, 나무가 도시를 식힌다는 흐름에서 벗어난다. 빼면 그늘과 수증기의 냉각 효과가 그대로 이어진다.'

  it('문장 가름 — 5~8문장 · 문단 나눔은 편다', () => {
    expect(L.irrelevantSentences(spanText)).toEqual(SIX)
    expect(L.irrelevantSentences(SIX.slice(0, 4).join(' '))).toBeNull()
    expect(L.irrelevantSentences([...SIX, ...SIX.slice(0, 3)].join(' '))).toBeNull()
  })
  it('intro = 앞 문장들 · ①~⑤ = 마지막 넷 + 끼운 문장 · 빼면 구간이 되살아난다', () => {
    const p = L.buildIrrelevantPayload(SIX, 3, ADDED)
    expect(p.intro).toBe(SIX.slice(0, 2).join(' '))
    expect(p.sentences).toEqual([SIX[2], SIX[3], ADDED, SIX[4], SIX[5]])
    expect(L.irrelevantRestored(p, { position: 3 })).toBe(insertNormalized(spanText))
    expect(ledgerRestoredPassage('irrelevant', p as never, { position: 3 })).toBe(insertNormalized(spanText))
    expect(L.irrelevantRestored(p, { position: 2 })).not.toBe(insertNormalized(spanText))
    expect(L.irrelevantRestored(p, { position: 6 })).toBeNull()
    expect(L.irrelevantRestored({ intro: '', sentences: p.sentences }, { position: 3 })).toBeNull()
  })
  it('형식 관문', () => {
    const p = L.buildIrrelevantPayload(SIX, 5, ADDED)
    expect(L.checkLedgerIrrelevantItem({ payload: p, position: 5, rationale_ko: RAT })).toEqual([])
    expect(L.checkLedgerIrrelevantItem({ payload: p, position: 0, rationale_ko: RAT })).toContain('정답 자리가 1~5 가 아니다')
    expect(L.checkLedgerIrrelevantItem({ payload: L.buildIrrelevantPayload(SIX, 1, 'Autumn leaves fall slowly here.'), position: 1, rationale_ko: RAT }).join()).toMatch(/끼운 문장이 5낱말/)
    expect(L.checkLedgerIrrelevantItem({ payload: L.buildIrrelevantPayload(SIX, 2, SIX[4]!), position: 2, rationale_ko: RAT })).toContain('끼운 문장이 지문의 문장과 같다')
    expect(L.checkLedgerIrrelevantItem({ payload: p, position: 5, rationale_ko: '짧다' })).toContain('해설이 비었거나 너무 짧다')
    expect(L.checkLedgerIrrelevantItem({ payload: { intro: 'x', sentences: SIX.slice(0, 4) }, position: 1, rationale_ko: RAT }).join()).toMatch(/다섯이어야/)
    expect(L.checkLedgerIrrelevantItem({ payload: null, position: 1, rationale_ko: RAT })).toHaveLength(1)
  })
  it('자리 맞춤 — irrelevant · insert · order 가운데 하나가 yes 면 맞음', () => {
    expect(ledgerSpanFit(span({ item_types: { insert: 'yes' } }), 'irrelevant', GA)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ item_types: { order: 'yes', irrelevant: 'no' } }), 'irrelevant', GA)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ item_types: { topic: 'yes' } }), 'irrelevant', GA)).toEqual({ ok: false, reason: 'type_not_fit' })
  })
  it('K1 ① — 구간을 다시 꺼내 펴서 되살린 글자와 견준다', () => {
    const content = `Title line here.\n${spanText}`
    const passage = L.irrelevantRestored(L.buildIrrelevantPayload(SIX, 4, ADDED), { position: 4 })!
    const base = { type: 'irrelevant', articleContent: content, spanText, ledger: { decision: 'use', rubric_version: '1.1', content_sha256: sha256Hex(content) }, span: { passage: true, span_content_sha256: sha256Hex(spanText), self_contained: 'yes', edit_need: 'none' } }
    expect(ledgerSourceEligible({ ...base, passage })).toEqual({ ok: true })
    expect(ledgerSourceEligible({ ...base, passage: passage + ' x' })).toEqual({ ok: false, reason: 'passage_not_span' })
    expect(ledgerSourceEligible({ ...base, passage, spanText: 'other' })).toEqual({ ok: false, reason: 'span_not_reproduced' })
  })
})

describe('장문 지칭(long_reference) — 지문 그대로 · 넷 같음 하나 다름', () => {
  const P =
    'Tomas emptied a tin of seed onto the bench. Ivo had saved it from a plant that died. He warned Tomas that the seed was too old.\n\n' +
    'Tomas pressed each one into the soil, and he covered the tray with cloth. Later he wrote the date beside the mark. ' +
    'Tomas leaned over it, so eager that he knocked the cloth onto the floor. In the end he agreed to leave the weak ones.'
  const marks = [
    { phrase: 'He warned Tomas', expression: 'He', referent: 'Ivo' },
    { phrase: 'he covered the tray', expression: 'he', referent: 'Tomas' },
    { phrase: 'he wrote the date', expression: 'he', referent: 'Tomas' },
    { phrase: 'he knocked the cloth', expression: 'he', referent: 'Tomas' },
    { phrase: 'he agreed to leave', expression: 'he', referent: 'Tomas' },
  ]
  const R = '(a)의 He 는 Ivo 다. 앞 문장 "Ivo had saved it" 에서 씨앗을 준 사람이 경고한다. 나머지 넷은 모두 Tomas 를 받는다.'
  it('지칭은 그대로 싣는 유형 · 이야기 구간만(item_types 열쇠 없음)', () => {
    expect(L.LEDGER_VERBATIM_TYPES.has('long_reference')).toBe(true)
    expect(ledgerSpanFit(span({ genre: 'narrative', item_types: {} }), 'long_reference', GA)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ genre: 'expository', structure: 'story_arc', item_types: {} }), 'long_reference', GA)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ genre: 'expository', structure: 'problem_solution' }), 'long_reference', GA)).toEqual({ ok: false, reason: 'not_narrative' })
    // 짧은 지칭(refer · R1-D1)도 같은 길 — 빠지면 적재 뒤 sync 가 전부 type_edits_passage 로 거부했다(2026-11-22).
    expect(L.LEDGER_VERBATIM_TYPES.has('refer')).toBe(true)
    expect(ledgerSpanFit(span({ genre: 'narrative', item_types: {} }), 'refer', GA)).toEqual({ ok: true })
    expect(ledgerSpanFit(span({ genre: 'expository', structure: 'problem_solution' }), 'refer', GA)).toEqual({ ok: false, reason: 'not_narrative' })
  })
  it('정답 자리 = 하나만 다른 사람', () => {
    expect(L.referenceOddPosition(marks.map((m) => m.referent))).toBe(1)
    expect(L.referenceOddPosition(['A', 'A', 'B', 'B', 'A'])).toBeNull()
    expect(L.referenceOddPosition(['A', 'A', 'A', 'A', 'A'])).toBeNull()
  })
  it('형식 관문 통과 · 재료는 기존 long_reference 꼴 · 지문 그대로', () => {
    expect(L.checkLedgerReferenceItem({ passage: P, marks, answer: 1, rationale_ko: R })).toEqual([])
    const p = L.buildReferencePayload(P, marks)
    expect(p.passage).toBe(P)
    expect(p.choices).toEqual(marks.map((m) => m.phrase))
    expect(p.referents.map((r) => r.label)).toEqual(['(a)', '(b)', '(c)', '(d)', '(e)'])
    expect(ledgerRestoredPassage('long_reference', p as unknown as Record<string, unknown>, { answer: 1 })).toBe(P)
  })
  it('형식 관문이 거르는 것', () => {
    const bad = (over: Partial<Parameters<typeof L.checkLedgerReferenceItem>[0]>) => L.checkLedgerReferenceItem({ passage: P, marks, answer: 1, rationale_ko: R, ...over })
    expect(bad({ answer: 2 }).join()).toContain('다른 사람을 가리키는 자리 1')
    expect(bad({ marks: [marks[1], marks[0], ...marks.slice(2)] }).join()).toContain('차례대로')
    expect(bad({ marks: [{ ...marks[0]!, phrase: 'He warned Tomás' }, ...marks.slice(1)] }).join()).toContain('그대로 있지 않다')
    expect(bad({ marks: [{ ...marks[0]!, phrase: 'Tomas' }, ...marks.slice(1)] }).join()).toContain('두 번 이상')
    expect(bad({ marks: [{ ...marks[0]!, expression: 'she' }, ...marks.slice(1)] }).join()).toContain('한 번만')
    expect(bad({ marks: marks.map((m) => ({ ...m, referent: 'Tomas' })) }).join()).toContain('넷 같음')
    expect(bad({ marks: marks.slice(0, 4) }).join()).toContain('다섯')
    expect(bad({ rationale_ko: '짧다' }).join()).toContain('해설')
  })
})
