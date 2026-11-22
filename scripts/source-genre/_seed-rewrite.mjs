// scripts/source-genre/_seed-rewrite.mjs
//
// 재작업 길(P4R · 주문 종류 seed_rewrite)의 순수 함수 — 씨앗 카드 + 자리 규격 → 집필 조각 · 집필 결과 꼴 검사 · 보유 행.
// 원문은 다루지 않는다: 원문을 읽는 것은 seed-rewrite-import.mjs 의 유사도 검사 순간뿐(메모리 · 저장 · 로그 없음).
//   보유 = library_articles(source='original' · 기존 집필 적재 길 write-drain-import 와 같은 꼴) — source_id 가 유일키라 재실행 안전.

import crypto from 'node:crypto'

export const ROUTE = 'P4R'
export const WRITTEN_BY = 'claude_code_seed_rewrite'
export const MIN_SENTENCES = 5
export const TITLE_MAX = 120

export const sha256 = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex')
export const wordCount = (t) => (String(t).match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g) ?? []).length
export const sentenceCount = (t) => String(t).split(/(?<=[.!?]["')\]]?)\s+/).filter((s) => s.trim().length > 1).length

/** 자리 키 — 카드 하나 · 자리 하나에 글 하나. */
export const slotKey = (spec) => `${spec.demand_source}.${spec.band}.${spec.item_type}`
/** 보유 행 유일키 — 같은 카드 · 같은 자리는 한 번만 들어간다. */
export const sourceIdOf = (cardId, spec) => `original:seed-${cardId}-${spec.band}-${spec.item_type}`

/** 자리 규격 → 집필 규칙(사람이 읽는 꼴). length_window 가 없으면 null(쓰지 않는다). */
export function specRules(spec) {
  const lw = spec?.length_window
  if (!lw || !Number.isInteger(Number(lw.min)) || !Number.isInteger(Number(lw.max))) return null
  return {
    slot: slotKey(spec),
    words: [Number(lw.min), Number(lw.max)],
    min_sentences: MIN_SENTENCES,
    structure_req: spec.structure_req ?? [],
    genre_mix: spec.genre_mix ?? null,
    edit_rules_ref: spec.edit_rules_ref ?? null,
  }
}

export const WRITE_RULES = [
  '원문은 청크에 없다 — 카드(주제 · 핵심 개념어 · 논지 뼈대의 「종류」)만 보고 새 글을 쓴다. 원천 주소를 열어 읽지 않는다(표현이 끌려온다).',
  '카드 한 장에 글 한 편. 낱말 수는 words 창 안 · 문장 MIN 이상 · structure_req 의 구조 요건을 글 안에 세운다(어느 문장인지 structure_notes 에).',
  '고유한 사례 · 비유 · 수치 배열 · 인용을 지어내거나 옮기지 않는다 — 뼈대의 「종류」에 맞는 자기 예를 쓴다. 실존 인물 이름 · 지어낸 연구 · 수치는 쓰지 않는다.',
  '적재 전 검사: 원문과 8낱말 이상 같은 줄 · 겹친 낱말 5% 이상 · 원문 문장 틀을 따른 문장 20% 이상이면 들어가지 않는다(다시 쓴다).',
]

/** 카드 + 규칙 → 집필 조각 항목(원문 없음). */
export const chunkItem = (card, spec) => ({
  card_id: card.id, source_id: sourceIdOf(card.id, spec),
  topic: card.topic, key_terms: card.key_terms, thesis_skeleton: card.thesis_skeleton,
  mode: card.mode, register: card.register, field: card.field,
})

/** 집필 결과 한 편의 꼴 문제(없으면 null). */
export function draftProblem(p, rules, cardIds) {
  if (!p || typeof p !== 'object') return 'not_object'
  if (!cardIds.has(p.card_id)) return 'unknown_card'
  const title = String(p.title ?? '').trim()
  if (!title || title.length > TITLE_MAX) return 'bad_title'
  const content = String(p.content ?? '').trim()
  if (!content) return 'empty'
  const w = wordCount(content)
  if (w < rules.words[0] || w > rules.words[1]) return 'words_out_of_window'
  if (sentenceCount(content) < rules.min_sentences) return 'too_few_sentences'
  return null
}

/** 원문 페이지(HTML) → 본문 글(메모리 안에서만). */
export function htmlToText(html) {
  return String(html)
    .replace(/<(script|style|noscript|nav|header|footer|aside)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ').trim()
}

/** 유사도 결과 → 보유 행에 남길 수(겹친 글 · 원문 없음). */
export const similaritySummary = (r) => ({
  verdict: r.verdict, reasons: r.reasons, longest_run: r.longestRun,
  covered: Math.round(r.covered * 1000) / 1000, structure_share: Math.round(r.structure.share * 1000) / 1000, new_words: r.newWords,
})

/** 통과 글 → library_articles 행(write-drain-import 와 같은 꼴 · ready · 발행은 사람 판단). */
export function holdingRow({ draft, card, spec, rules, sim, batchId, run, checkedAt }) {
  const content = String(draft.content).trim()
  return {
    source: 'original', source_id: sourceIdOf(card.id, spec), compose_batch_id: batchId, source_url: '',
    title: String(draft.title).trim(), language: 'en', license: 'CC0-1.0 (Vocaflow Original)', copyright_safe_in_kr: true,
    content, content_hash: sha256(content), status: 'ready', display_only: false, llm_cost_usd: 0,
    composed_spec: {
      track: 'csat_korean', written_by: WRITTEN_BY, route: ROUTE, run,
      seed_card_id: card.id, seed_origin_id: card.origin_ref, rights_bundle: card.rights_bundle,
      slot: { demand_source: spec.demand_source, band: spec.band, item_type: spec.item_type },
      words_min: rules.words[0], words_max: rules.words[1], structure_req: rules.structure_req,
      structure_notes: draft.structure_notes ?? null,
      similarity: { ...similaritySummary(sim), checked_at: checkedAt },
    },
  }
}
