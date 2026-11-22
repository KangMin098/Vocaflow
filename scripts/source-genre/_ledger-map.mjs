// scripts/source-genre/_ledger-map.mjs
//
// 원장 구간의 지금 갈래 값(source_ledger_span.genre · domain — 깊은 읽기 1.1 의 닫힌 값) ↔ 기출 갈래 규칙(GENRE_RULES · genre-judge-1)의
// mode · field · register 대응표. 순수 함수만.
// 대응이 하나로 안 서는 값은 null(= 「대응 없음」 — 정확도 셈에서 따로 센다 · 맞음/틀림으로 세지 않는다).

export const LEDGER_GENRES = ['expository', 'argumentative', 'narrative', 'letter_notice', 'news_report', 'research_report', 'biography', 'other']
export const LEDGER_DOMAINS = ['arts_culture', 'philosophy_ethics', 'history_anthropology', 'society_economy', 'psychology_cognition', 'science_nature', 'education_language', 'technology_media', 'daily_life', 'other']

/** genre → mode. 보도 · 연구 보고는 서술 방식으로는 설명(exposition). */
export const GENRE_TO_MODE = {
  expository: 'exposition', argumentative: 'argument', narrative: 'narrative', letter_notice: 'practical',
  news_report: 'exposition', research_report: 'exposition', biography: 'biography', other: null,
}
/** genre → register. 설명문(expository) · 논증문은 학술/에세이 둘 다 될 수 있어 대응 없음. */
export const GENRE_TO_REGISTER = {
  expository: null, argumentative: null, narrative: 'story', letter_notice: 'notice',
  news_report: 'news', research_report: 'academic', biography: null, other: null,
}
/** domain → field. 교육 · 언어(education_language)는 규칙상 교육=social · 언어=humanities 로 갈려 대응 없음. */
export const DOMAIN_TO_FIELD = {
  arts_culture: 'arts', philosophy_ethics: 'humanities', history_anthropology: 'humanities', society_economy: 'social',
  psychology_cognition: 'humanities', science_nature: 'natural', education_language: null, technology_media: 'technology',
  daily_life: 'life', other: null,
}

/** 구간의 지금 값을 규칙 값으로. */
export function mapLedgerSpan(span) {
  return {
    mode: GENRE_TO_MODE[span.genre] ?? null,
    register: GENRE_TO_REGISTER[span.genre] ?? null,
    field: DOMAIN_TO_FIELD[span.domain] ?? null,
  }
}

/** 한 열의 비교: match · mismatch · unmapped(지금 값이 대응 없음) · unjudged(판정 없음). */
export function compareColumn(mapped, judged) {
  if (judged == null) return 'unjudged'
  if (mapped == null) return 'unmapped'
  return mapped === judged ? 'match' : 'mismatch'
}

/** 층별 비례 배분(최대 나머지) — strata: [{ key, n }] → Map(key → 뽑을 수). 합 = total(모집단이 모자라면 모집단). */
export function allocate(strata, total) {
  const pop = strata.reduce((s, x) => s + x.n, 0)
  const want = Math.min(total, pop)
  if (!pop) return new Map()
  const raw = strata.map((x) => ({ key: x.key, n: x.n, exact: (x.n * want) / pop }))
  const out = new Map(raw.map((r) => [r.key, Math.min(r.n, Math.floor(r.exact))]))
  let left = want - [...out.values()].reduce((s, v) => s + v, 0)
  const order = [...raw].sort((a, b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)) || String(a.key).localeCompare(String(b.key)))
  for (const r of order) { if (left <= 0) break; if (out.get(r.key) < r.n) { out.set(r.key, out.get(r.key) + 1); left-- } }
  return out
}
