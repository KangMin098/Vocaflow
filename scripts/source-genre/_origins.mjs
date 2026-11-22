// scripts/source-genre/_origins.mjs
//
// 기출 원천 서지 종류 판정(knowledge_csat_origins · 19:10) — 닫힌 값 · 판정 줄 검사 · 넣을 값 · 연대. 순수 함수만(DB · 파일 없음).
// 판정자는 서지(제목 · 출판사 · 연도)만 본다 — 기출 문장은 청크에 넣지 않는다.

import { GENRE_VALUES } from './_genre.mjs'

export const ORIGINS_RUBRIC = 'origins-judge-1'
export const ORIGIN_VALUES = {
  field: GENRE_VALUES.field,
  source_kind: ['academic_monograph', 'university_textbook', 'trade_nonfiction', 'journal', 'agency_report', 'web'],
  audience_level: ['specialist', 'intro', 'general'],
  oa_status: ['oa', 'closed', 'unknown'],
}
export const ORIGIN_COLUMNS = Object.keys(ORIGIN_VALUES)

/** 판정해야 할 열 — 지금 비어 있는 것만. */
export const originMissing = (row) => ORIGIN_COLUMNS.filter((k) => row?.[k] == null)

/** 판정 한 줄의 문제(없으면 null). need 에 든 열만 검사한다. */
export function originRowProblem(row, need) {
  if (!row || typeof row.item_id !== 'string') return 'no_item_id'
  for (const k of need) {
    const v = row[k]
    if (v == null || v === '') return `empty_${k}`
    if (!ORIGIN_VALUES[k].includes(v)) return `bad_${k}`
  }
  if (typeof row.reason_ko !== 'string' || !/[가-힣]/.test(row.reason_ko)) return 'no_korean_reason'
  return null
}

/** 넣을 값 — 청크의 need 이면서 지금 DB 에서도 비어 있는 열만(기존 값을 덮지 않음). 없으면 null. */
export function originPatch(row, need, current) {
  const patch = {}
  for (const k of need) if (current?.[k] == null) patch[k] = row[k]
  return Object.keys(patch).length ? patch : null
}

/** 출간 연대(1990s 꼴) · 연도가 없으면 'unknown'. */
export const decadeOf = (year) => (Number.isInteger(year) ? `${Math.floor(year / 10) * 10}s` : 'unknown')
