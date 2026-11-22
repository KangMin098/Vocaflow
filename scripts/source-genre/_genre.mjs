// scripts/source-genre/_genre.mjs
//
// 기출 갈래 판정(csat_item_genre) — 닫힌 값 · 판정 줄 검사 · 청크 나누기. 순수 함수만(DB · 파일 없음).

export const GENRE_RUBRIC = 'genre-judge-1'
export const GENRE_VALUES = {
  mode: ['argument', 'exposition', 'narrative', 'practical', 'biography', 'chart'],
  field: ['humanities', 'social', 'natural', 'technology', 'arts', 'life'],
  register: ['academic', 'essay', 'news', 'story', 'notice'],
  abstraction: ['low', 'mid', 'high'],
}
export const JUDGED_COLUMNS = Object.keys(GENRE_VALUES)
export const CHUNK_SIZE = 20

/** 판정해야 할 열 — 기존 값이 비어 있는 것만. */
export function missingColumns(existing) {
  return JUDGED_COLUMNS.filter((k) => existing?.[k] == null)
}

/** 판정 한 줄의 문제(없으면 null). 기존 값이 있는 열은 판정이 달라도 넣지 않으므로 검사하지 않는다. */
export function genreRowProblem(row, need) {
  if (!row || typeof row.item_id !== 'string') return 'no_item_id'
  for (const k of need) {
    const v = row[k]
    if (v == null || v === '') return `empty_${k}`
    if (!GENRE_VALUES[k].includes(v)) return `bad_${k}`
  }
  if (typeof row.reason_ko !== 'string' || !/[가-힣]/.test(row.reason_ko)) return 'no_korean_reason'
  return null
}

/** 넣을 값 — 비어 있던 열만 판정 값으로. 아무것도 없으면 null. */
export function genrePatch(row, need) {
  const patch = {}
  for (const k of need) patch[k] = row[k]
  return Object.keys(patch).length ? patch : null
}

export function chunkList(list, size = CHUNK_SIZE) {
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}
