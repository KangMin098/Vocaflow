// scripts/source-genre/_attach-genre.mjs
//
// attach-genre.mjs 의 정하는 차례 — 순수 함수만(DB · 파일 없음).
//   구간 하나 → skip(already · not_passage · already_in_chunk) | decided(register · reason_ko · rule) | judge.
//   차례: 이미 있는 해시 → 구간 아님 → ① 유형 규칙 → ② 1.1 genre 대응 → ③ P4R 씨앗 카드 값 → 같은 run 청크에 이미 냄 → ④ 판정.

import { GENRE_TO_REGISTER } from './_ledger-map.mjs'
import { REGISTERS } from './_register.mjs'

/** 유형 → register(규칙이 하나로 서는 유형만). */
export const TYPE_REGISTER = Object.freeze({ purpose: 'notice', mood: 'story', long_reference: 'story', emotion: 'story', reference: 'story', refer: 'story' })
const TYPE_REASON = { notice: '유형 규칙 — 목적 유형(받는 이가 정해진 편지 · 공지 꼴)', story: '유형 규칙 — 심경 · 장문 유형(인물 · 사건 이야기 꼴)' }
const GENRE_REASON = { story: '1.1 갈래 narrative → 이야기 꼴', notice: '1.1 갈래 letter_notice → 안내 · 편지 꼴', news: '1.1 갈래 news_report → 기사 꼴', academic: '1.1 갈래 research_report → 학술 꼴' }

/** 글의 유형 — P4R slot.item_type > 작업 E target_type > id 목록의 bank_type. */
export const typeOf = (spec, bankType = null) => spec?.slot?.item_type ?? spec?.target_type ?? bankType ?? null

/**
 * @param span      { id, passage, genre, span_content_sha256 }
 * @param ctx       { spec, bankType, haveSha(지금 표에 있는 해시 · 없으면 null), cardRegister, inChunk(같은 run 청크에 이미 냄) }
 * @returns { action: 'skip', reason } | { action: 'decided', register, reason_ko, rule } | { action: 'judge' }
 */
export function decideSpan(span, { spec = {}, bankType = null, haveSha = null, cardRegister = null, inChunk = false } = {}) {
  if (haveSha && haveSha === span.span_content_sha256) return { action: 'skip', reason: 'already' }
  if (!span.passage) return { action: 'skip', reason: 'not_passage' }
  const type = typeOf(spec, bankType)
  const byType = TYPE_REGISTER[type]
  if (byType) return { action: 'decided', register: byType, reason_ko: `${TYPE_REASON[byType]}(${type})`, rule: 'type' }
  const byGenre = GENRE_TO_REGISTER[span.genre]
  if (byGenre) return { action: 'decided', register: byGenre, reason_ko: GENRE_REASON[byGenre], rule: 'genre_1_1' }
  if (REGISTERS.includes(cardRegister)) return { action: 'decided', register: cardRegister, reason_ko: `씨앗 카드 판정 값(${cardRegister}) — 같은 뼈대로 다시 쓴 글`, rule: 'seed_card' }
  if (inChunk) return { action: 'skip', reason: 'already_in_chunk' }
  return { action: 'judge' }
}

/**
 * W6 — 구조 요건 판정에 낼 구간인가. 유형의 요건 코드(자리 규격 structure_req 합 · 띠 무관)가 없으면 null(낼 것 없음),
 * 지금 해시로 이미 판정됐거나(haveSha) 같은 run 청크에 이미 냈으면(inChunk) null. 아니면 판정자에게 줄 코드 목록.
 */
export function structureCodesFor(span, type, reqByType, { haveSha = null, inChunk = false } = {}) {
  const codes = reqByType.get(type) ?? []
  if (!span.passage || !codes.length) return null
  if (haveSha && haveSha === span.span_content_sha256) return null
  if (inChunk) return null
  return codes
}

/** 자리 규격 행들 → 유형별 구조 요건 합집합(띠 무관 · 정렬). */
export function structureReqByType(specRows) {
  const m = new Map()
  for (const r of specRows ?? []) {
    if (!m.has(r.item_type)) m.set(r.item_type, new Set())
    for (const c of r.structure_req ?? []) m.get(r.item_type).add(c)
  }
  return new Map([...m].map(([t, s]) => [t, [...s].sort()]).filter(([, a]) => a.length))
}
