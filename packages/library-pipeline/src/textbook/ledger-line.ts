// packages/library-pipeline/src/textbook/ledger-line.ts
//
// **생산 줄이 원천 원장을 읽는 규칙 — 순수 함수만.** DB 를 읽고 쓰는 것은 scripts/textbook/bank-ledger-select.mjs · bank-item-sync.mjs 다.
// 규칙의 근거와 수치: vocaflow-csat-redesign-20261114/_f/LINE_LEDGER_RULE.md (S31)
//
// 요지:
//   - 글을 고르는 단위는 글의 상태(준비/대기)가 아니라 **원장의 구간**(source_ledger_span)이다. 지문 = 구간의 글자 그대로.
//   - 학년은 원장의 수준(H1 · H2 · H3)이 정한다. 낱말 범위는 구간의 낱말 평균(mean_v)으로 좁힌다 — 둘 다 맞는 구간만 쓴다.
//     (mean_v 는 은행의 낱말 범위를 정할 때 쓴 것과 같은 계산이다. DB 의 weighted_avg 는 대기 글에 없다.)
//   - K1 ① (원천 적격)을 원장으로 채우는 길: 판정 use · 판정한 본문 = 지금 본문 · 문항의 지문 = 판정한 구간.

import { createHash } from 'node:crypto'

export const LEDGER_RUBRIC = '1.1'
/** 원장 길이 읽는 판(S36) — 재분할 토막 '1.1-sub' 와 원판 '1.1'. 같은 글이면 토막을 먼저 본다(이 차례). */
export const LEDGER_RUBRICS: readonly string[] = ['1.1-sub', LEDGER_RUBRIC]

/** 지도의 기준 → 원장의 구간 수준. 'below' · 'above' 는 어느 기준에도 쓰지 않는다. */
export const LEDGER_LEVEL_FOR_BASIS: Record<'g1' | 'g2' | 'kice3', string> = { g1: 'H1', g2: 'H2', kice3: 'H3' }

/** 지문을 고치지 않고 싣는 유형 — 문항의 지문이 구간과 글자까지 같아야 한다. mood(S45 · 심경 19번 — R5 상황 · 의도의 길)도 지문을 그대로 싣는다.
 * long_reference(장문 지칭 · 수능 44번 · 학평 지칭)도 지문을 그대로 싣고 선택지만 지문의 구절이다. */
export const LEDGER_VERBATIM_TYPES: ReadonlySet<string> = new Set(['topic', 'main_point', 'title', 'claim', 'purpose', 'mood', 'implication', 'content_match', 'summary', 'long_reference', 'refer'])
/**
 * 지문을 고치지만 **정답으로 되돌리면 구간 글자가 되살아나는** 유형 — 원장 길이 받는다(되살린 글자 = 판정한 구간).
 * insert(S33): 주어진 문장을 정답 자리에 끼움 · blank(S38): 빈칸에 정답 선지를 넣음 ·
 * vocab_choice(S47 · 수능 30번 어휘): 밑줄 다섯 가운데 정답 자리의 낱말을 원래 낱말(answer_key.original)로 되돌림. 어법은 아직 받지 않는다.
 * irrelevant(수능 35번 무관한 문장): 집필 세션이 끼운 문장 하나(정답 자리)를 빼면 구간 글자가 되살아남.
 */
export const LEDGER_RESTORE_TYPES: ReadonlySet<string> = new Set(['insert', 'blank', 'vocab_choice', 'grammar_choice', 'irrelevant', 'order_choice'])
/** 되살린 글자를 문단 나눔을 편 구간 글자(insertNormalized)와 견주는 유형 — 대조할 때 지금 본문에서 구간을 다시 꺼낸다(spanText). */
export const LEDGER_SPAN_NORMALIZED_TYPES: ReadonlySet<string> = new Set(['insert', 'vocab_choice', 'grammar_choice', 'irrelevant', 'order_choice'])
/** 문항 유형 → 원장 구간 판정(item_types)의 열쇠. 어휘 문항(vocab_choice)은 원장에서 vocab 으로 판정한다. */
export const ledgerItemTypeKey = (type: string): string => (type === 'vocab_choice' ? 'vocab' : type === 'order_choice' ? 'order' : type)

export const sha256Hex = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex')

export interface LedgerParagraph {
  n: number
  text: string
}
export interface LedgerSentence {
  id: string
  start: number
  end: number
}

/** 원장이 본문을 문단으로 가른 방식 그대로(줄바꿈마다 · 앞뒤 공백 떼고 · 빈 줄 버림 · 1부터). */
export function ledgerParagraphs(content: string): LedgerParagraph[] {
  return String(content ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n|\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((text, i) => ({ n: i + 1, text }))
}

/** 원장이 문장에 번호를 매긴 방식 그대로(Intl.Segmenter · pN.sM). */
export function ledgerSentences(text: string, paragraph: number): LedgerSentence[] {
  const out: LedgerSentence[] = []
  for (const part of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)) {
    const leading = part.segment.length - part.segment.trimStart().length
    const value = part.segment.trim()
    if (value) out.push({ id: `p${paragraph}.s${out.length + 1}`, start: part.index + leading, end: part.index + leading + value.length })
  }
  return out
}

export interface LedgerSpanRange {
  para_from: number
  para_to: number
  sentence_from: string
  sentence_to: string
}

/**
 * 구간의 글자 — 문단마다 첫 문장의 시작부터 끝 문장의 끝까지, 문단 사이는 빈 줄 하나.
 * 원장의 span_content_sha256 과 맞아야 한다(맞지 않으면 본문이 판정 뒤에 바뀐 것이다). 못 만들면 null.
 */
export function ledgerSpanText(content: string, span: LedgerSpanRange): string | null {
  const ps = ledgerParagraphs(content).filter((p) => p.n >= span.para_from && p.n <= span.para_to)
  if (ps.length !== span.para_to - span.para_from + 1) return null
  const all = ps.flatMap((p) => ledgerSentences(p.text, p.n).map((s) => ({ ...s, paragraph: p.n })))
  const from = all.findIndex((s) => s.id === span.sentence_from)
  const to = all.findIndex((s) => s.id === span.sentence_to)
  if (from < 0 || to < from) return null
  const picked = new Set(all.slice(from, to + 1).map((s) => s.id))
  const parts: string[] = []
  for (const p of ps) {
    const ss = ledgerSentences(p.text, p.n).filter((s) => picked.has(s.id))
    const first = ss[0]
    const last = ss[ss.length - 1]
    if (first && last) parts.push(p.text.slice(first.start, last.end))
  }
  return parts.length ? parts.join('\n\n') : null
}

export interface LedgerSpanFacts {
  decision: string
  rubric_version: string
  passage: boolean
  level: string
  mean_v: number | null
  word_count: number
  edit_need: string
  self_contained: string
  item_types: Record<string, unknown> | null
  /** 구간의 갈래(원장 genre) — 없으면 갈래 거름을 하지 않는다 */
  genre?: string | null
  /** 실제 시험 띠(source_ledger_span_band · S43) — 판정이 없으면 null. 자리의 bandRule 이 켜졌을 때만 읽는다 */
  band?: { exam_band: string; band_fit: string } | null
  /** 구간의 짜임(원장 structure) — 지칭은 item_types 열쇠가 없어 갈래 · 짜임으로 고른다 */
  structure?: string | null
}

/** 지도의 기준 → 실제 시험 띠(S43 · G3 잣대 exam-band-2.1). below · above 와 band_fit out 은 어느 기준에도 쓰지 않는다. */
export const LEDGER_BAND_FOR_BASIS: Record<'g1' | 'g2' | 'kice3', string> = { g1: 'hak1', g2: 'hak2', kice3: 'top' }

/**
 * 갈래 → 그 갈래로 만들지 않는 유형(S42). 편지 · 안내문은 글의 「목적 · 심경」 을 묻는 글이라 주제 · 요지 · 제목 · 요약을 붙이면
 * 정답이 「~을 요청한다」 같은 목적 꼴이 되어 발문과 어긋났다(S41 고1 요지 2bf8339c). 목적 · 심경 쪽으로만 쓴다.
 */
// S50(F 의 A-F3): 함축(21번)은 설명 · 논증문의 비유 표현을 묻는다 — 이야기 글의 밑줄은 인물의 행동 · 사실 묘사가 되어 「행동 이유 추론」 이 됐다(고1 함축 8편 중 6편이 서사).
export const LEDGER_GENRE_EXCLUDED_TYPES: Readonly<Record<string, readonly string[]>> = {
  letter_notice: ['topic', 'main_point', 'title', 'summary', 'implication'],
  narrative: ['implication'],
}

export interface LedgerSlot {
  basis: keyof typeof LEDGER_LEVEL_FOR_BASIS
  /** 낱말 평균의 범위 — (아래, 위] . 아래 끝은 넣지 않는다(자리 가: 3.12 초과 3.5 이하). */
  vlRange: readonly [number, number]
  /** 그 유형 · 학년의 지문 낱말 수 범위(형식 관문과 같은 자). */
  words: { min: number; max: number }
  /**
   * 띠 길: 켜면 학년 기준을 1.1 수준 대신 **실제 시험 띠**로 본다 — 그 기준의 띠와 정확히 같아야 한다(이웃 띠 · out 은 안 됨).
   * S48(사용자 결정 2026-11-18 21:57 · 생산 기준 = 실제 시험 띠): 띠 판정이 없는 구간은 뺀다(no_band — 예전에는 1.1 수준으로 봤다).
   * 생산 줄(bank-ledger-select)은 기본으로 켠다. 꺼 두면(값 없음) 예전 1.1 수준 규칙이다.
   */
  bandRule?: boolean
  /**
   * LONG_A 8 「기초」 자리: 띠 길에서 기준의 띠 대신 이 띠를 본다 — 지금은 'below'(기준보다 쉬운 글)만.
   * below 는 언제나 band_fit out 이므로 out 을 받는다. 그 밖 조건(유형 · 낱말 수 창 · 자족 등)은 그대로.
   */
  bandTarget?: 'below'
  /** 낱말 평균 범위 거름을 끈다(띠 길과 겹침을 재 보려고 · 기본 켜짐) */
  skipVocabRange?: boolean
}

export type LedgerFit = { ok: true } | { ok: false; reason: string }

/** 이 구간이 그 자리 · 그 유형의 지문이 될 수 있는가. 이유는 닫힌 값 — 세어서 보고한다. */
export function ledgerSpanFit(span: LedgerSpanFacts, type: string, slot: LedgerSlot): LedgerFit {
  const no = (reason: string): LedgerFit => ({ ok: false, reason })
  if (!LEDGER_RUBRICS.includes(span.rubric_version)) return no('rubric')
  if (span.decision !== 'use') return no('decision_not_use')
  if (!span.passage) return no('not_passage')
  if (slot.bandRule) {
    if (!span.band) return no('no_band')
    if (slot.bandTarget) {
      if (span.band.exam_band !== slot.bandTarget) return no('band')
    } else if (span.band.band_fit === 'out' || span.band.exam_band !== LEDGER_BAND_FOR_BASIS[slot.basis]) return no('band')
  } else if (span.level !== LEDGER_LEVEL_FOR_BASIS[slot.basis]) return no('level')
  if (span.self_contained !== 'yes') return no('not_self_contained')
  if (span.edit_need !== 'none' && span.edit_need !== 'light') return no('edit_need')
  if (!LEDGER_VERBATIM_TYPES.has(type) && !LEDGER_RESTORE_TYPES.has(type)) return no('type_edits_passage')
  if (span.genre && LEDGER_GENRE_EXCLUDED_TYPES[span.genre]?.includes(type)) return no('genre_type')
  if (type === 'long_reference' || type === 'refer') {
    // 원장 1.1 의 item_types 16칸에는 지칭 열쇠가 없다 — 이야기 글(갈래 narrative 또는 짜임 story_arc)만 받는다.
    if (!isReferenceStory(span)) return no('not_narrative')
  } else if (type === 'irrelevant') {
  // 무관한 문장: 원장의 irrelevant 판정은 yes 가 63구간뿐(「글 안에 무관 문장이 설 자리」) — 문장 사이 결속을 본 insert · order 의 yes 도 받는다(끼울 문장은 집필이 쓴다).
    if (!LEDGER_IRRELEVANT_FIT_KEYS.some((k) => span.item_types?.[k] === 'yes')) return no('type_not_fit')
  } else if (span.item_types?.[ledgerItemTypeKey(type)] !== 'yes') return no('type_not_fit')
  if (!slot.skipVocabRange && (span.mean_v == null || !(span.mean_v > slot.vlRange[0] && span.mean_v <= slot.vlRange[1]))) return no('vocab_range')
  if (span.word_count < slot.words.min || span.word_count > slot.words.max) return no('words')
  return { ok: true }
}

/** 지칭 문항을 만들 수 있는 이야기 구간인가(갈래 narrative 또는 짜임 story_arc). */
export const isReferenceStory = (span: { genre?: string | null; structure?: string | null }): boolean => span.genre === 'narrative' || span.structure === 'story_arc'

/**
 * 문항 쓰는 쪽에 주는 구간의 깊은 값 — **재료이지 통과 근거가 아니다.** 유형에 쓸모 있는 것만 고른다.
 * 가림 풀이(출제자 1걸음)에는 가지 않는다 — 검수 내보내기는 문항만 읽는다.
 */
export function makerDeep(type: string, deep: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!deep) return null
  const common = ['thesis_en', 'thesis_ko', 'topic_sentence', 'conclusion_sentence', 'summary_ko', 'key_vocab', 'hard_words', 'reference_chains', 'inference_load', 'background_needed_ko']
  const byType: Record<string, string[]> = {
    topic: ['title_candidates_en', 'summary_pair'],
    main_point: ['title_candidates_en', 'summary_pair'],
    title: ['title_candidates_en'],
    claim: ['summary_pair'],
    summary: ['summary_pair'],
    implication: ['implication_candidates'],
    blank: ['blank_candidates'],
    insert: ['insert_candidates', 'order_fit'],
    order: ['order_fit'],
    irrelevant: ['order_fit'],
    order_choice: ['order_fit', 'reference_chains'],
  }
  const out: Record<string, unknown> = {}
  for (const k of [...common, ...(byType[type] ?? [])]) if (deep[k] !== undefined && deep[k] !== null && deep[k] !== '') out[k] = deep[k]
  return Object.keys(out).length ? out : null
}

export interface LedgerSourceInput {
  type: string
  /** 문항의 지문(payload.passage). 문장 넣기 · 빈칸은 정답으로 되살린 글자(ledgerRestoredPassage). */
  passage: string
  /** 지금 글 본문. */
  articleContent: string
  /** 문장 넣기에서만: 지금 본문에서 다시 꺼낸 구간의 글자(ledgerSpanText). */
  spanText?: string | null
  ledger: { decision: string; rubric_version: string; content_sha256: string } | null
  span: { passage: boolean; span_content_sha256: string; self_contained: string; edit_need: string } | null
}

/**
 * K1 ① 을 원장으로 채우는 길 — 판정 use · 판정한 본문이 지금 본문과 같음 · 문항의 지문이 판정한 구간과 글자까지 같음.
 * 본문이 바뀌면(해시 불일치) 저절로 풀린다 — 원장에 새 판정이 들어와야 다시 선다.
 */
export function ledgerSourceEligible(input: LedgerSourceInput): LedgerFit {
  const no = (reason: string): LedgerFit => ({ ok: false, reason })
  if (!input.ledger || !input.span) return no('no_ledger_row')
  if (!LEDGER_RUBRICS.includes(input.ledger.rubric_version)) return no('rubric')
  if (input.ledger.decision !== 'use') return no('decision_not_use')
  if (!input.span.passage) return no('not_passage')
  if (input.span.self_contained !== 'yes') return no('not_self_contained')
  if (input.span.edit_need !== 'none' && input.span.edit_need !== 'light') return no('edit_need')
  if (!LEDGER_VERBATIM_TYPES.has(input.type) && !LEDGER_RESTORE_TYPES.has(input.type)) return no('type_edits_passage')
  if (sha256Hex(input.articleContent) !== input.ledger.content_sha256) return no('body_changed')
  if (LEDGER_SPAN_NORMALIZED_TYPES.has(input.type)) {
    // 문장 넣기 · 어휘(S47): 지금 본문에서 구간을 다시 꺼내(원장 해시와 맞는지 보고) 문단 나눔만 편 글자와 견준다.
    if (typeof input.spanText !== 'string' || sha256Hex(input.spanText) !== input.span.span_content_sha256) return no('span_not_reproduced')
    if (insertNormalized(input.spanText) !== input.passage) return no('passage_not_span')
    return { ok: true }
  }
  if (sha256Hex(input.passage) !== input.span.span_content_sha256) return no('passage_not_span')
  return { ok: true }
}

// ── 문장 넣기(insert · S33) ─────────────────────────────────────────────────
// 구간에서 문장 하나를 빼 「주어진 문장」 으로 삼고, 남은 문장 사이의 자리 가운데 하나가 정답이다(기존 DCP insert 의 꼴 그대로:
// payload { remaining, insert_sentence, gap_count } · answer_key { position }). position p = 주어진 문장이 remaining[p] 앞에 들어간다.
// 은행의 가림 답 칸이 1~5 라서 정답 자리는 1~5 로 한정한다(0 = 맨 앞은 쓰지 않는다 — 첫 문장은 빼지 않는다).

export const LEDGER_INSERT_SENTENCES = { min: 5, max: 10 } as const
export const LEDGER_INSERT_MIN_WORDS = 6
/** 원장 길의 문장 넣기 문항이 쓰는 문단 번호 — 옛 결정론 문항(문단 번호 0…)과 유일 키가 겹치지 않게. 문단이 아니라 구간 전체라는 표시다. */
export const LEDGER_INSERT_PARAGRAPH_IDX = 900

const wordsOf = (s: string) => s.split(/\s+/).filter(Boolean).length

/** 문장 넣기가 견주는 글자 — 구간의 글자에서 문단 나눔 · 줄바꿈을 빈칸 하나로 바꾼 것(문항은 문장 목록이라 문단 나눔을 싣지 못한다). */
export const insertNormalized = (spanText: string): string => spanText.split(/\s+/).filter(Boolean).join(' ')

/** 구간의 글자를 문장으로 가른다(문단마다 갈라 차례로 잇는다) — 문장을 빈칸 하나로 이으면 구간과 낱말까지 같을 때만. 아니면 null. */
export function insertSentences(spanText: string): string[] | null {
  const ss = ledgerParagraphs(spanText).flatMap((p) => ledgerSentences(p.text, p.n).map((s) => p.text.slice(s.start, s.end)))
  if (ss.join(' ') !== insertNormalized(spanText)) return null
  if (ss.length < LEDGER_INSERT_SENTENCES.min || ss.length > LEDGER_INSERT_SENTENCES.max) return null
  if (ss.some((s) => wordsOf(s) < LEDGER_INSERT_MIN_WORDS)) return null
  return ss
}

export interface InsertPayload {
  remaining: string[]
  insert_sentence: string
  gap_count: number
}

/** 문장 목록과 뺄 문장의 번호(0부터)로 문항의 재료를 만든다. 정답 자리 = 그 번호. */
export function buildInsertPayload(sentences: readonly string[], index: number): InsertPayload {
  return { remaining: sentences.filter((_, i) => i !== index), insert_sentence: sentences[index] ?? '', gap_count: sentences.length }
}

/** 문항의 재료를 정답 자리에 다시 끼워 지문을 되살린다(원장 구간과 견주는 글자). */
export function insertPassage(payload: Partial<InsertPayload> | null | undefined, position: number): string | null {
  const remaining = payload?.remaining
  const sentence = payload?.insert_sentence
  if (!Array.isArray(remaining) || typeof sentence !== 'string' || !Number.isInteger(position)) return null
  if (position < 0 || position > remaining.length) return null
  return [...remaining.slice(0, position), sentence, ...remaining.slice(position)].join(' ')
}

/** 문장 넣기의 형식 관문(K1 ③) — 빈 배열이면 통과. */
export function checkLedgerInsertItem(row: { payload: Partial<InsertPayload> | null; position: unknown; rationale_ko: unknown }): string[] {
  const why: string[] = []
  const p = row.payload
  const position = Number(row.position)
  if (!p || !Array.isArray(p.remaining) || typeof p.insert_sentence !== 'string') return ['문항의 재료(remaining · insert_sentence)가 없다']
  const n = p.remaining.length + 1
  if (n < LEDGER_INSERT_SENTENCES.min || n > LEDGER_INSERT_SENTENCES.max) why.push(`문장이 ${n}개 — ${LEDGER_INSERT_SENTENCES.min}~${LEDGER_INSERT_SENTENCES.max}개여야 한다`)
  if (p.gap_count !== n) why.push('gap_count 가 문장 수와 다르다')
  if ([...p.remaining, p.insert_sentence].some((s) => typeof s !== 'string' || wordsOf(s) < LEDGER_INSERT_MIN_WORDS)) why.push(`${LEDGER_INSERT_MIN_WORDS}낱말보다 짧은 문장이 있다`)
  if (!Number.isInteger(position) || position < 1 || position > 5 || position > p.remaining.length) why.push('정답 자리가 1~5(그리고 문장 수 안)가 아니다')
  const rationale = String(row.rationale_ko ?? '').trim()
  if (rationale.length < 40) why.push('해설이 비었거나 너무 짧다')
  else {
    if (![...rationale].some((c) => c >= '가' && c <= '힣')) why.push('해설에 한글이 없다')
    if (!rationale.includes('"') && !rationale.includes('“') && !rationale.includes("'")) why.push('해설에 지문의 영어를 인용하지 않았다')
  }
  return why
}

// ── 어휘(vocab_choice · S47 · 수능 30번) ─────────────────────────────────────
// 기존 DCP vocab_choice 의 꼴 그대로: payload { sentences[], underlines[{ word, label, sentenceIdx }] } · answer_key { position, original }.
// 구간의 문장 다섯 자리에 밑줄을 긋고, 그 가운데 하나(정답 자리)의 낱말을 문맥에 어색한 낱말로 바꾼다. 나머지 넷은 원래 낱말 그대로다.
// 정답 자리의 낱말을 original 로 되돌리고 문장을 빈칸 하나로 이으면 구간의 글자(문단 나눔만 편 것)가 되살아나야 한다 — 원장 길의 K1 ①.

export const LEDGER_VOCAB_PARAGRAPH_IDX = 901
const LABELS = ['①', '②', '③', '④', '⑤'] as const

export interface VocabUnderline {
  word: string
  label: string
  sentenceIdx: number
}
export interface VocabPayload {
  sentences: string[]
  underlines: VocabUnderline[]
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** 문장 안에서 낱말(앞뒤가 글자가 아닌 자리)이 몇 번 나오는가 */
export function wordCount(sentence: string, word: string): number {
  if (!word.trim()) return 0
  return (sentence.match(new RegExp(`(?<![A-Za-z])${escapeRe(word)}(?![A-Za-z])`, 'g')) ?? []).length
}
const replaceWordOnce = (sentence: string, from: string, to: string) => sentence.replace(new RegExp(`(?<![A-Za-z])${escapeRe(from)}(?![A-Za-z])`), () => to)

/**
 * 구간의 문장 목록 · 밑줄 다섯(원래 낱말과 그 문장 번호) · 정답 자리(1~5) · 바꿔 넣을 낱말로 문항의 재료를 만든다.
 * 밑줄은 문장 차례대로 ① ~ ⑤. 정답 자리의 문장만 그 낱말을 바꾼다.
 */
export function buildVocabPayload(sentences: readonly string[], marks: readonly { sentenceIdx: number; word: string }[], position: number, replaced: string): VocabPayload {
  const out = [...sentences]
  const key = marks[position - 1]
  if (key && typeof out[key.sentenceIdx] === 'string') out[key.sentenceIdx] = replaceWordOnce(out[key.sentenceIdx]!, key.word, replaced)
  return { sentences: out, underlines: marks.map((m, i) => ({ word: i === position - 1 ? replaced : m.word, label: LABELS[i] ?? '', sentenceIdx: m.sentenceIdx })) }
}

/** 정답 자리의 낱말을 원래 낱말로 되돌려 지문을 되살린다(원장 구간과 견주는 글자 — 문장을 빈칸 하나로 잇는다). */
export function vocabRestored(payload: Partial<VocabPayload> | null | undefined, answerKey: Record<string, unknown> | null | undefined): string | null {
  const ss = payload?.sentences
  const us = payload?.underlines
  const position = Number(answerKey?.position)
  const original = answerKey?.original
  if (!Array.isArray(ss) || !Array.isArray(us) || typeof original !== 'string' || !Number.isInteger(position) || position < 1 || position > us.length) return null
  const u = us[position - 1]
  const s = u ? ss[u.sentenceIdx] : undefined
  if (!u || typeof s !== 'string' || wordCount(s, u.word) !== 1) return null
  const out = [...ss]
  out[u.sentenceIdx] = replaceWordOnce(s, u.word, original)
  return out.join(' ')
}

/** 어휘의 형식 관문(K1 ③) — 빈 배열이면 통과. */
export function checkLedgerVocabItem(row: { payload: Partial<VocabPayload> | null; position: unknown; original: unknown; rationale_ko: unknown }): string[] {
  const why: string[] = []
  const p = row.payload
  if (!p || !Array.isArray(p.sentences) || !Array.isArray(p.underlines)) return ['문항의 재료(sentences · underlines)가 없다']
  if (p.underlines.length !== 5) why.push(`밑줄이 ${p.underlines.length}개 — 다섯이어야 한다`)
  p.underlines.forEach((u, i) => {
    if (u?.label !== LABELS[i]) why.push(`밑줄 ${i + 1} 의 표지가 ${String(u?.label)} — ${LABELS[i]} 여야 한다`)
    const s = p.sentences![u?.sentenceIdx]
    if (typeof s !== 'string') why.push(`밑줄 ${LABELS[i]} 의 문장 번호가 없다`)
    else if (wordCount(s, String(u.word ?? '')) !== 1) why.push(`밑줄 ${LABELS[i]} 의 낱말 "${String(u.word)}" 이 그 문장에 한 번만 있지 않다`)
    if (i > 0 && Number(u?.sentenceIdx) < Number(p.underlines![i - 1]?.sentenceIdx)) why.push('밑줄이 지문 차례대로가 아니다')
  })
  const position = Number(row.position)
  if (!Number.isInteger(position) || position < 1 || position > 5) why.push('정답 자리가 1~5 가 아니다')
  const original = String(row.original ?? '').trim()
  const keyWord = String(p.underlines[position - 1]?.word ?? '').trim()
  if (!original) why.push('원래 낱말(original)이 없다')
  else if (original.toLowerCase() === keyWord.toLowerCase()) why.push('바꾼 낱말이 원래 낱말과 같다')
  const rationale = String(row.rationale_ko ?? '').trim()
  if (rationale.length < 40) why.push('해설이 비었거나 너무 짧다')
  else {
    if (![...rationale].some((c) => c >= '가' && c <= '힣')) why.push('해설에 한글이 없다')
    if (!rationale.includes('"') && !rationale.includes('“') && !rationale.includes("'")) why.push('해설에 지문의 영어를 인용하지 않았다')
  }
  return why
}

// ── 장문 지칭(long_reference · 수능 44번 · 학평 지칭) ─────────────────────────
// 기존 DCP long_reference 의 꼴 그대로(개발 DB 실측 2026-11-20): payload { passage, choices[5], stem_ko } · answer_key { answer, rationale_ko }.
// 선택지 = 지문에서 글자 그대로 따온 구절(가리키는 말을 품은 짧은 구절). 지문은 구간 글자 그대로라 원장 대조는 지문 해시 그대로다.
// 원장 길은 payload.referents[{ label, expression }] 와 answer_key.referents(가리키는 사람 다섯)를 더 싣는다 — 지금 화면 · 채점은 읽지 않는다.
// 다섯 가운데 넷이 같은 사람, 하나만 다른 사람 — 그 자리가 정답(answer 1~5).

/** 원장 길 지칭 문항의 문단 번호 — 옛 문항(문단 번호 0)과 유일 키가 겹치지 않게(넣기 900 · 어휘 901). */
export const LEDGER_REFERENCE_PARAGRAPH_IDX = 902
export const LEDGER_REFERENCE_LABELS =['(a)', '(b)', '(c)', '(d)', '(e)'] as const
export const LEDGER_REFERENCE_PHRASE_WORDS = { min: 2, max: 12 } as const
export const LEDGER_REFERENCE_STEM = '밑줄 친 (a)~(e) 중에서 가리키는 대상이 나머지 넷과 다른 것은?'

export interface ReferenceMark {
  /** 지문에서 글자 그대로 따온 구절 — 지문에 정확히 한 번 */
  phrase: string
  /** 구절 안의 가리키는 말(대명사 · 명사구) — 구절 안에 낱말 경계로 정확히 한 번 */
  expression: string
  /** 가리키는 사람(지문의 이름 그대로) */
  referent: string
}
export interface ReferencePayload {
  passage: string
  choices: string[]
  stem_ko: string
  referents: { label: string; expression: string }[]
}

/** 구간 글자 · 표시 다섯으로 문항의 재료를 만든다. 지문은 손대지 않는다. */
export function buildReferencePayload(passage: string, marks: readonly ReferenceMark[]): ReferencePayload {
  return {
    passage,
    choices: marks.map((m) => m.phrase),
    stem_ko: LEDGER_REFERENCE_STEM,
    referents: marks.map((m, i) => ({ label: LEDGER_REFERENCE_LABELS[i] ?? '', expression: m.expression })),
  }
}

/** 표시 다섯의 가리키는 사람에서 정답 자리(1~5)를 낸다 — 넷이 같고 하나만 다를 때만. 아니면 null. */
export function referenceOddPosition(referents: readonly string[]): number | null {
  if (referents.length !== 5) return null
  const norm = referents.map((r) => String(r ?? '').trim().toLowerCase())
  if (norm.some((r) => !r)) return null
  const counts = new Map<string, number>()
  for (const r of norm) counts.set(r, (counts.get(r) ?? 0) + 1)
  if (counts.size !== 2 || ![...counts.values()].includes(4)) return null
  return norm.findIndex((r) => counts.get(r) === 1) + 1
}

/** 지칭의 형식 관문(K1 ③) — 빈 배열이면 통과. 지문이 구간 글자 그대로인지는 ledgerSourceEligible · 적재기가 본다. */
export function checkLedgerReferenceItem(row: { passage: unknown; marks: unknown; answer: unknown; rationale_ko: unknown }): string[] {
  const why: string[] = []
  if (typeof row.passage !== 'string' || !row.passage.trim()) return ['지문이 없다']
  const passage = row.passage
  if (!Array.isArray(row.marks)) return ['표시(marks)가 없다']
  const marks = row.marks as Partial<ReferenceMark>[]
  if (marks.length !== 5) why.push(`표시가 ${marks.length}개 — 다섯이어야 한다`)
  let prev = -1
  marks.forEach((m, i) => {
    const label = LEDGER_REFERENCE_LABELS[i] ?? String(i + 1)
    const phrase = typeof m?.phrase === 'string' ? m.phrase : ''
    const expression = typeof m?.expression === 'string' ? m.expression.trim() : ''
    if (!phrase.trim()) {
      why.push(`${label} 의 구절이 비었다`)
      return
    }
    if (phrase !== phrase.trim() || /[\r\n]/.test(phrase)) why.push(`${label} 의 구절 앞뒤에 빈칸이나 줄바꿈이 있다`)
    const at = passage.indexOf(phrase)
    if (at < 0) why.push(`${label} 의 구절이 지문에 그대로 있지 않다`)
    else {
      if (passage.indexOf(phrase, at + 1) >= 0) why.push(`${label} 의 구절이 지문에 두 번 이상 있다`)
      if (at <= prev) why.push('표시가 지문 차례대로가 아니다')
      prev = at
    }
    const n = wordsOf(phrase)
    if (n < LEDGER_REFERENCE_PHRASE_WORDS.min || n > LEDGER_REFERENCE_PHRASE_WORDS.max) why.push(`${label} 의 구절이 ${n}낱말 — ${LEDGER_REFERENCE_PHRASE_WORDS.min}~${LEDGER_REFERENCE_PHRASE_WORDS.max}낱말이어야 한다`)
    if (!expression) why.push(`${label} 의 가리키는 말이 비었다`)
    else if (wordCount(phrase, expression) !== 1) why.push(`${label} 의 가리키는 말 "${expression}" 이 구절에 한 번만 있지 않다`)
    if (typeof m?.referent !== 'string' || !m.referent.trim()) why.push(`${label} 의 가리키는 사람이 비었다`)
  })
  const odd = referenceOddPosition(marks.map((m) => String(m?.referent ?? '')))
  if (odd === null) why.push('가리키는 사람이 「넷 같음 · 하나 다름」 이 아니다')
  const answer = Number(row.answer)
  if (!Number.isInteger(answer) || answer < 1 || answer > 5) why.push('정답 자리가 1~5 가 아니다')
  else if (odd !== null && odd !== answer) why.push(`정답 자리 ${answer} 가 다른 사람을 가리키는 자리 ${odd} 와 다르다`)
  const rationale = String(row.rationale_ko ?? '').trim()
  if (rationale.length < 40) why.push('해설이 비었거나 너무 짧다')
  else {
    if (![...rationale].some((c) => c >= '가' && c <= '힣')) why.push('해설에 한글이 없다')
    if (!rationale.includes('"') && !rationale.includes('“') && !rationale.includes("'")) why.push('해설에 지문의 영어를 인용하지 않았다')
  }
  return why
}

// ── 함축(implication · S41) ─────────────────────────────────────────────────
// 지문은 구간 글자 그대로(그대로 싣는 유형) · 밑줄은 지문의 구절 하나. 화면(DcpChoiceItem PassageBody)은 지문에서 **처음 나오는 자리**에
// 밑줄을 친다 — 같은 구절이 두 번 있으면 다른 자리에 밑줄이 갈 수 있어 정확히 한 번만 받는다.

export const LEDGER_IMPLICATION_WORDS = { min: 2, max: 15 } as const

/** 함축 문항의 밑줄 형식(K1 ③ 원장 길) — 문제가 없으면 null, 있으면 이유 하나. */
export function implicationUnderlineProblem(passage: unknown, underline: unknown): string | null {
  if (typeof passage !== 'string' || typeof underline !== 'string' || !underline.trim()) return '밑줄 구절이 비었다'
  if (underline !== underline.trim()) return '밑줄 구절 앞뒤에 빈칸이 있다'
  if (/[\r\n]/.test(underline)) return '밑줄 구절에 줄바꿈이 있다'
  const first = passage.indexOf(underline)
  if (first < 0) return '밑줄 구절이 지문에 그대로 있지 않다'
  if (passage.indexOf(underline, first + 1) >= 0) return '밑줄 구절이 지문에 두 번 이상 있다 — 화면이 다른 자리에 밑줄을 칠 수 있다'
  const n = wordsOf(underline)
  if (n < LEDGER_IMPLICATION_WORDS.min || n > LEDGER_IMPLICATION_WORDS.max) return `밑줄 구절이 ${n}낱말 — ${LEDGER_IMPLICATION_WORDS.min}~${LEDGER_IMPLICATION_WORDS.max}낱말이어야 한다`
  const sentence = ledgerParagraphs(passage)
    .flatMap((p) => ledgerSentences(p.text, p.n).map((s) => p.text.slice(s.start, s.end)))
    .find((s) => s.includes(underline))
  if (sentence && sentence.replace(/[.!?…"'”’)\s]+$/, '') === underline.replace(/[.!?…"'”’)\s]+$/, '')) return '밑줄이 문장 전체다 — 함축은 문장 안의 표현에 친다'
  return null
}

// ── 빈칸(blank · S38) ───────────────────────────────────────────────────────
// 구간에서 낱말(구) 하나를 `____` 로 지우고, 지운 말 그대로를 정답 선지로 둔다(기존 DCP blank 꼴 그대로: payload { passage, choices } ·
// answer_key { answer }). 원장 대조 = 빈칸에 정답 선지를 넣어 되살린 글자가 판정한 구간과 글자까지 같은가(넣기 대조와 같은 자리).

/** 빈칸 표시 — 은행 blank 은 밑줄 4개. 밑줄이 3개 이상 이어진 것은 모두 빈칸 표시 후보로 센다(표시가 둘이면 거절하려고). */
export const LEDGER_BLANK_MARK = '____'
const BLANK_RUN = /_{3,}/g

/** 빈칸 표시가 정확히 하나(그리고 밑줄 4개)일 때만 그 자리에 말을 넣어 글을 되살린다. 표시가 없거나 둘 이상이거나 넣을 말이 비면 null. */
export function blankRestored(passage: unknown, fill: unknown): string | null {
  if (typeof passage !== 'string' || typeof fill !== 'string' || !fill.trim() || fill.includes('_')) return null
  const runs = passage.match(BLANK_RUN) ?? []
  if (runs.length !== 1 || runs[0] !== LEDGER_BLANK_MARK) return null
  return passage.replace(LEDGER_BLANK_MARK, fill)
}

/**
 * 원장 길이 문항에서 판정한 구간의 글자를 되살리는 법(K1 ①) — 유형마다 하나.
 * 지문을 고치지 않는 유형은 지문 그대로 · 넣기는 정답 자리에 문장을 끼움(문단 나눔은 펴진 글자) · 빈칸은 정답 선지를 넣음.
 * 되살릴 수 없으면 null(원장 길로 받지 않는다). 어휘 · 어법도 같은 자리에 더할 수 있다(지금은 받지 않음).
 */
export function ledgerRestoredPassage(type: string, payload: Record<string, unknown> | null | undefined, answerKey: Record<string, unknown> | null | undefined): string | null {
  if (type === 'insert') return insertPassage(payload as Partial<InsertPayload> | null, Number(answerKey?.position))
  if (type === 'irrelevant') return irrelevantRestored(payload as Partial<IrrelevantPayload> | null, answerKey)
  if (type === 'order_choice') return orderRestored(payload as Partial<OrderPayload> | null, answerKey)
  if (type === 'vocab_choice' || type === 'grammar_choice') return vocabRestored(payload as Partial<VocabPayload> | null, answerKey)
  if (type === 'blank') {
    const choices = payload?.choices
    const answer = Number(answerKey?.answer)
    if (!Array.isArray(choices) || !Number.isInteger(answer) || answer < 1 || answer > choices.length) return null
    return blankRestored(payload?.passage, choices[answer - 1])
  }
  if (LEDGER_VERBATIM_TYPES.has(type)) return typeof payload?.passage === 'string' ? payload.passage : null
  return null
}

// ── 무관한 문장(irrelevant · 수능 35번) ─────────────────────────────────────
// 기존 DCP irrelevant 의 꼴 그대로: payload { intro, sentences[5] } · answer_key { position, rationale_ko }(옛 결정론 문항은 foreign_ref · overlap_gap).
// 구간의 앞 문장들 = intro(번호 없음), 마지막 네 문장 + 집필 세션이 쓴 문장 하나 = ① ~ ⑤. 끼운 문장의 자리가 정답(1~5).
// 끼운 문장을 빼고 intro 와 나머지 넷을 빈칸 하나로 이으면 구간의 글자(문단 나눔만 편 것)가 되살아나야 한다 — 원장 길의 K1 ①.

/** 무관한 문장 자리로 받는 원장 판정 열쇠 — 하나라도 yes 면 맞음. */
export const LEDGER_IRRELEVANT_FIT_KEYS: readonly string[] = ['irrelevant', 'insert', 'order']
/** 원장 길의 무관한 문장 문항이 쓰는 문단 번호 — 옛 결정론 문항(문단 번호 0…)과 유일 키가 겹치지 않게. */
export const LEDGER_IRRELEVANT_PARAGRAPH_IDX = 902
/** 구간의 문장 수 — intro 1~4문장 + 번호 붙는 넷. */
export const LEDGER_IRRELEVANT_SENTENCES = { min: 5, max: 8 } as const
export const LEDGER_IRRELEVANT_ADDED_WORDS = { min: 8, max: 40 } as const

export interface IrrelevantPayload {
  intro: string
  sentences: string[]
}

/** 구간 글자 → 문장 목록(문장 넣기와 같은 가름 · 문장마다 6낱말 이상). 5~8문장이 아니거나 이어 붙인 글자가 구간과 다르면 null. */
export function irrelevantSentences(spanText: string): string[] | null {
  const ss = ledgerParagraphs(spanText).flatMap((p) => ledgerSentences(p.text, p.n).map((s) => p.text.slice(s.start, s.end)))
  if (ss.join(' ') !== insertNormalized(spanText)) return null
  if (ss.length < LEDGER_IRRELEVANT_SENTENCES.min || ss.length > LEDGER_IRRELEVANT_SENTENCES.max) return null
  if (ss.some((s) => wordsOf(s) < LEDGER_INSERT_MIN_WORDS)) return null
  return ss
}

/** 구간 문장 목록 · 정답 자리(1~5) · 끼울 문장으로 문항의 재료를 만든다. 끼운 문장이 ①~⑤ 의 position 번째가 된다. */
export function buildIrrelevantPayload(sentences: readonly string[], position: number, added: string): IrrelevantPayload {
  const cut = Math.max(0, sentences.length - 4)
  const body = sentences.slice(cut)
  const at = Math.min(Math.max(position - 1, 0), body.length)
  return { intro: sentences.slice(0, cut).join(' '), sentences: [...body.slice(0, at), added.trim(), ...body.slice(at)] }
}

/** 끼운 문장(정답 자리)을 빼고 지문을 되살린다(원장 구간과 견주는 글자 — 빈칸 하나로 잇는다). */
export function irrelevantRestored(payload: Partial<IrrelevantPayload> | null | undefined, answerKey: Record<string, unknown> | null | undefined): string | null {
  const intro = payload?.intro
  const ss = payload?.sentences
  const position = Number(answerKey?.position)
  if (typeof intro !== 'string' || !intro.trim() || !Array.isArray(ss) || !Number.isInteger(position) || position < 1 || position > ss.length) return null
  return [intro, ...ss.filter((_, i) => i !== position - 1)].join(' ')
}

/** 무관한 문장의 형식 관문(K1 ③) — 빈 배열이면 통과. */
export function checkLedgerIrrelevantItem(row: { payload: Partial<IrrelevantPayload> | null; position: unknown; rationale_ko: unknown }): string[] {
  const why: string[] = []
  const p = row.payload
  if (!p || typeof p.intro !== 'string' || !Array.isArray(p.sentences)) return ['문항의 재료(intro · sentences)가 없다']
  if (!p.intro.trim()) why.push('도입(intro)이 비었다')
  if (p.sentences.length !== 5) why.push(`번호 문장이 ${p.sentences.length}개 — 다섯이어야 한다`)
  if (p.sentences.some((s) => typeof s !== 'string' || wordsOf(s) < LEDGER_INSERT_MIN_WORDS)) why.push(`${LEDGER_INSERT_MIN_WORDS}낱말보다 짧은 문장이 있다`)
  const position = Number(row.position)
  if (!Number.isInteger(position) || position < 1 || position > 5) why.push('정답 자리가 1~5 가 아니다')
  else {
    const added = String(p.sentences[position - 1] ?? '')
    const n = wordsOf(added)
    if (n < LEDGER_IRRELEVANT_ADDED_WORDS.min || n > LEDGER_IRRELEVANT_ADDED_WORDS.max) why.push(`끼운 문장이 ${n}낱말 — ${LEDGER_IRRELEVANT_ADDED_WORDS.min}~${LEDGER_IRRELEVANT_ADDED_WORDS.max}낱말이어야 한다`)
    if (/[\r\n]/.test(added)) why.push('끼운 문장에 줄바꿈이 있다')
    if (!/[.!?]["'”’)]?$/.test(added.trim())) why.push('끼운 문장이 문장부호로 끝나지 않는다')
    if (p.sentences.some((s, i) => i !== position - 1 && String(s).trim() === added.trim()) || (added.trim() && p.intro.includes(added.trim()))) why.push('끼운 문장이 지문의 문장과 같다')
  }
  const rationale = String(row.rationale_ko ?? '').trim()
  if (rationale.length < 40) why.push('해설이 비었거나 너무 짧다')
  else {
    if (![...rationale].some((c) => c >= '가' && c <= '힣')) why.push('해설에 한글이 없다')
    if (!rationale.includes('"') && !rationale.includes('“') && !rationale.includes("'")) why.push('해설에 지문의 영어를 인용하지 않았다')
  }
  return why
}

// ── 글의 순서 다섯 선지형(order_choice · 수능 36 · 37번) ─────────────────────
// 시험지 꼴 그대로: 주어진 글(intro) + (A)(B)(C) 세 덩이 + 고정 선지 다섯(① (A)-(C)-(B) … ⑤ (C)-(B)-(A) · (A)-(B)-(C) 는 시험에 없다).
// payload { passage, intro, parts{A,B,C}, choices[5], stem_ko } · answer_key { answer(1~5), rationale_ko }.
// passage = 「intro\n\n(A) …\n\n(B) …\n\n(C) …」 — 선지형 화면(passage + choices)이 고치지 않고 그대로 보여 준다.
// 원장 대조(K1 ①): 정답 선지의 차례로 intro + 덩이를 빈칸 하나로 이으면 구간 글자(문단 나눔을 편 것)와 같아야 한다.
// 집필 쪽이 정하는 것: 문장 목록에서 자를 자리 셋(cuts) · 정답 번호(answer) — 라벨(A·B·C)은 정답 번호에서 저절로 정해진다.

export const LEDGER_ORDER_PARAGRAPH_IDX = 902
export const ORDER_LETTERS = ['A', 'B', 'C'] as const
export type OrderLetter = (typeof ORDER_LETTERS)[number]
/** 고정 선지 — 수능 · 학평 36 · 37번과 같은 차례. */
export const ORDER_CHOICES = ['(A) - (C) - (B)', '(B) - (A) - (C)', '(B) - (C) - (A)', '(C) - (A) - (B)', '(C) - (B) - (A)'] as const
const ORDER_SEQ: readonly (readonly OrderLetter[])[] = [
  ['A', 'C', 'B'],
  ['B', 'A', 'C'],
  ['B', 'C', 'A'],
  ['C', 'A', 'B'],
  ['C', 'B', 'A'],
]
export const ORDER_STEM_KO = '주어진 글 다음에 이어질 글의 순서로 가장 적절한 것은?'
export const LEDGER_ORDER_SENTENCES = { min: 6, max: 14 } as const
/** 주어진 글 · 덩이 하나가 갖는 문장 수 */
export const LEDGER_ORDER_INTRO_SENTENCES = { min: 1, max: 3 } as const
export const LEDGER_ORDER_PART_SENTENCES = { min: 1, max: 5 } as const

export interface OrderPayload {
  passage: string
  intro: string
  parts: Record<OrderLetter, string>
  choices: string[]
  stem_ko: string
}

/** 순서 문항이 쓸 문장 목록 — 문장을 빈칸 하나로 이으면 구간(문단 나눔을 편 것)과 같을 때만. 못 쓰면 null. */
export function orderSentences(spanText: string): string[] | null {
  const ss = ledgerParagraphs(spanText).flatMap((p) => ledgerSentences(p.text, p.n).map((s) => p.text.slice(s.start, s.end)))
  if (ss.join(' ') !== insertNormalized(spanText)) return null
  if (ss.length < LEDGER_ORDER_SENTENCES.min || ss.length > LEDGER_ORDER_SENTENCES.max) return null
  return ss
}

export const orderPassage = (intro: string, parts: Record<OrderLetter, string>): string => [intro, ...ORDER_LETTERS.map((k) => `(${k}) ${parts[k]}`)].join('\n\n')

/**
 * 문장 목록 · 자를 자리 셋(cuts = [첫 덩이의 첫 문장, 둘째 덩이의 첫 문장, 셋째 덩이의 첫 문장] — 0부터) · 정답 번호(1~5)로 재료를 만든다.
 * 글의 차례로 n번째 덩이에 정답 선지의 n번째 라벨을 붙인다. 자리가 틀리면 null.
 */
export function buildOrderPayload(sentences: readonly string[], cuts: readonly number[], answer: number): OrderPayload | null {
  const seq = ORDER_SEQ[answer - 1]
  if (!seq || cuts.length !== 3 || !cuts.every(Number.isInteger)) return null
  const [a, b, c] = cuts as [number, number, number]
  if (!(a >= 1 && b > a && c > b && c < sentences.length)) return null
  const chunks = [sentences.slice(0, a), sentences.slice(a, b), sentences.slice(b, c), sentences.slice(c)].map((x) => x.join(' '))
  const parts = { A: '', B: '', C: '' } as Record<OrderLetter, string>
  seq.forEach((k, i) => (parts[k] = chunks[i + 1]!))
  return { passage: orderPassage(chunks[0]!, parts), intro: chunks[0]!, parts, choices: [...ORDER_CHOICES], stem_ko: ORDER_STEM_KO }
}

/** 정답 선지의 차례로 덩이를 이어 지문을 되살린다(원장 구간과 견주는 글자 — 빈칸 하나로 잇는다). */
export function orderRestored(payload: Partial<OrderPayload> | null | undefined, answerKey: Record<string, unknown> | null | undefined): string | null {
  const seq = ORDER_SEQ[Number(answerKey?.answer) - 1]
  const intro = payload?.intro
  const parts = payload?.parts
  if (!seq || typeof intro !== 'string' || !parts || ORDER_LETTERS.some((k) => typeof parts[k] !== 'string' || !parts[k].trim())) return null
  return [intro, ...seq.map((k) => parts[k])].join(' ')
}

const sentenceCount = (text: string) => ledgerSentences(text, 1).length

/** 순서의 형식 관문(K1 ③) — 빈 배열이면 통과. */
export function checkLedgerOrderItem(row: { payload: Partial<OrderPayload> | null; answer: unknown; rationale_ko: unknown }): string[] {
  const why: string[] = []
  const p = row.payload
  if (!p || typeof p.intro !== 'string' || !p.parts || typeof p.passage !== 'string') return ['문항의 재료(intro · parts · passage)가 없다']
  const n = sentenceCount(p.intro)
  if (n < LEDGER_ORDER_INTRO_SENTENCES.min || n > LEDGER_ORDER_INTRO_SENTENCES.max) why.push(`주어진 글이 ${n}문장 — ${LEDGER_ORDER_INTRO_SENTENCES.min}~${LEDGER_ORDER_INTRO_SENTENCES.max}문장이어야 한다`)
  for (const k of ORDER_LETTERS) {
    const t = p.parts[k]
    if (typeof t !== 'string' || !t.trim()) {
      why.push(`(${k}) 가 비었다`)
      continue
    }
    const m = sentenceCount(t)
    if (m < LEDGER_ORDER_PART_SENTENCES.min || m > LEDGER_ORDER_PART_SENTENCES.max) why.push(`(${k}) 가 ${m}문장 — ${LEDGER_ORDER_PART_SENTENCES.min}~${LEDGER_ORDER_PART_SENTENCES.max}문장이어야 한다`)
  }
  if (!why.length && p.passage !== orderPassage(p.intro, p.parts as Record<OrderLetter, string>)) why.push('passage 가 주어진 글 + (A)(B)(C) 꼴과 다르다')
  if (!Array.isArray(p.choices) || p.choices.length !== 5 || p.choices.some((c, i) => c !== ORDER_CHOICES[i])) why.push('선지가 고정 다섯 차례가 아니다')
  const answer = Number(row.answer)
  if (!Number.isInteger(answer) || answer < 1 || answer > 5) why.push('정답이 1~5 가 아니다')
  const rationale = String(row.rationale_ko ?? '').trim()
  if (rationale.length < 40) why.push('해설이 비었거나 너무 짧다')
  else {
    if (![...rationale].some((c) => c >= '가' && c <= '힣')) why.push('해설에 한글이 없다')
    if (!rationale.includes('"') && !rationale.includes('“') && !rationale.includes("'")) why.push('해설에 지문의 영어를 인용하지 않았다')
  }
  return why
}
