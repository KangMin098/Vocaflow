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

/** 지도의 기준 → 원장의 구간 수준. 'below' · 'above' 는 어느 기준에도 쓰지 않는다. */
export const LEDGER_LEVEL_FOR_BASIS: Record<'g1' | 'g2' | 'kice3', string> = { g1: 'H1', g2: 'H2', kice3: 'H3' }

/** 지문을 고치지 않고 싣는 유형 — 문항의 지문이 구간과 글자까지 같아야 한다. 지문을 고치는 유형(빈칸 등)은 아직 원장 길에 없다. */
export const LEDGER_VERBATIM_TYPES: ReadonlySet<string> = new Set(['topic', 'main_point', 'title', 'claim', 'purpose', 'implication', 'content_match', 'summary'])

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
}

export interface LedgerSlot {
  basis: keyof typeof LEDGER_LEVEL_FOR_BASIS
  /** 낱말 평균의 범위 — (아래, 위] . 아래 끝은 넣지 않는다(자리 가: 3.12 초과 3.5 이하). */
  vlRange: readonly [number, number]
  /** 그 유형 · 학년의 지문 낱말 수 범위(형식 관문과 같은 자). */
  words: { min: number; max: number }
}

export type LedgerFit = { ok: true } | { ok: false; reason: string }

/** 이 구간이 그 자리 · 그 유형의 지문이 될 수 있는가. 이유는 닫힌 값 — 세어서 보고한다. */
export function ledgerSpanFit(span: LedgerSpanFacts, type: string, slot: LedgerSlot): LedgerFit {
  const no = (reason: string): LedgerFit => ({ ok: false, reason })
  if (span.rubric_version !== LEDGER_RUBRIC) return no('rubric')
  if (span.decision !== 'use') return no('decision_not_use')
  if (!span.passage) return no('not_passage')
  if (span.level !== LEDGER_LEVEL_FOR_BASIS[slot.basis]) return no('level')
  if (span.self_contained !== 'yes') return no('not_self_contained')
  if (span.edit_need !== 'none' && span.edit_need !== 'light') return no('edit_need')
  if (!LEDGER_VERBATIM_TYPES.has(type)) return no('type_edits_passage')
  if (span.item_types?.[type] !== 'yes') return no('type_not_fit')
  if (span.mean_v == null || !(span.mean_v > slot.vlRange[0] && span.mean_v <= slot.vlRange[1])) return no('vocab_range')
  if (span.word_count < slot.words.min || span.word_count > slot.words.max) return no('words')
  return { ok: true }
}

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
  }
  const out: Record<string, unknown> = {}
  for (const k of [...common, ...(byType[type] ?? [])]) if (deep[k] !== undefined && deep[k] !== null && deep[k] !== '') out[k] = deep[k]
  return Object.keys(out).length ? out : null
}

export interface LedgerSourceInput {
  type: string
  /** 문항의 지문(payload.passage). */
  passage: string
  /** 지금 글 본문. */
  articleContent: string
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
  if (input.ledger.rubric_version !== LEDGER_RUBRIC) return no('rubric')
  if (input.ledger.decision !== 'use') return no('decision_not_use')
  if (!input.span.passage) return no('not_passage')
  if (input.span.self_contained !== 'yes') return no('not_self_contained')
  if (input.span.edit_need !== 'none' && input.span.edit_need !== 'light') return no('edit_need')
  if (!LEDGER_VERBATIM_TYPES.has(input.type)) return no('type_edits_passage')
  if (sha256Hex(input.articleContent) !== input.ledger.content_sha256) return no('body_changed')
  if (sha256Hex(input.passage) !== input.span.span_content_sha256) return no('passage_not_span')
  return { ok: true }
}
