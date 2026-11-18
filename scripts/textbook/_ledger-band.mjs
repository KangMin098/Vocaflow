// scripts/textbook/_ledger-band.mjs
//
// 원장 구간의 「실제 시험 띠」(source_ledger_span_band · 20261118150000) 적재 판단 — 순수 함수(S43).
// 입력 한 줄 = _g/census/out/exam-band/ledger-band.ndjson 의 행(G3 · 잣대 exam-band-2.1).
// 넣는 것: where = 'ledger' 이고 띠 판정(exam_band)이 있는 행만. 구간은 (article_id, rubric_version, span_index) 로 찾고,
//   판정한 구간 해시(span_sha256)가 지금 원장 구간의 span_content_sha256 과 같을 때만 넣는다(다르면 건너뛰고 센다).
// 수집(collected-*) · 임시 파일(provisional-file) 몫은 원장에 들어간 뒤에 같은 키로.

export const BAND_VALUES = Object.freeze(['below', 'hak1', 'hak2', 'top', 'above'])
export const BAND_FITS = Object.freeze(['in', 'edge', 'out'])
const HEX64 = /^[0-9a-f]{64}$/

/** 한 행의 꼴 검사(DB CHECK 와 같은 규칙) — 문제가 없으면 null */
export function bandRowProblem(r) {
  if (!/^exam-band-[0-9]+(\.[0-9]+)?$/.test(String(r?.ruler_version ?? ''))) return '잣대 판 꼴이 아니다'
  if (!HEX64.test(String(r?.span_sha256 ?? ''))) return '구간 해시 꼴이 아니다'
  if (!BAND_VALUES.includes(r.exam_band)) return '띠 값이 아니다'
  if (!BAND_FITS.includes(r.band_fit)) return '띠 맞음 값이 아니다'
  if (r.position != null && !['low', 'mid', 'high'].includes(r.position)) return '자리 값이 아니다'
  if ((r.exam_band === 'below') !== (r.below_est != null)) return 'below 와 below_est 가 짝이 아니다'
  if (r.below_est != null && !['초', '중1', '중2', '중3'].includes(r.below_est)) return 'below_est 값이 아니다'
  if (['below', 'above'].includes(r.exam_band) !== (r.band_fit === 'out')) return '띠 밖(below · above)과 out 이 짝이 아니다'
  if (r.numeric_band != null && !BAND_VALUES.includes(r.numeric_band)) return '숫자 자 띠 값이 아니다'
  if (!r.judge_detail || typeof r.judge_detail !== 'object' || !String(r.judge_detail.model ?? '').trim()) return '판정 근거 · 모델이 없다'
  return null
}

/**
 * 넣을 행 계획.
 * @param {any[]} rows ndjson 행
 * @param {(articleId: string, rubric: string, spanIndex: number) => { id: string, span_content_sha256: string } | null} findSpan 지금 원장 구간
 * @param {Set<string>} existing 이미 있는 `${span_id}|${ruler_version}`
 * @param {string} judgedAt 판정 시각(ISO)
 */
export function planBandRows(rows, findSpan, existing, judgedAt) {
  const insert = []
  const skip = {}
  const no = (why) => void (skip[why] = (skip[why] ?? 0) + 1)
  for (const r of rows) {
    if (r?.where !== 'ledger') { no(`원장 밖(${r?.where ?? '?'}) — 원장에 들어간 뒤에`); continue }
    if (r.exam_band == null) { no('띠 판정 없음'); continue }
    const why = bandRowProblem(r)
    if (why) { no(`꼴: ${why}`); continue }
    const span = findSpan(r.article_id, r.rubric_version, Number(r.span_index))
    if (!span) { no('원장 구간 없음'); continue }
    if (span.span_content_sha256 !== r.span_sha256) { no('구간 해시가 지금 원장과 다름'); continue }
    if (existing.has(`${span.id}|${r.ruler_version}`)) { no('이미 있음'); continue }
    existing.add(`${span.id}|${r.ruler_version}`)
    insert.push({
      span_id: span.id,
      ruler_version: r.ruler_version,
      span_content_sha256: r.span_sha256,
      exam_band: r.exam_band,
      band_fit: r.band_fit,
      position: r.position ?? null,
      as_type: r.as_type ?? null,
      below_est: r.below_est ?? null,
      numeric_band: r.numeric_band ?? null,
      band_distance: r.band_distance ?? null,
      judge_model: String(r.judge_detail.model),
      judge_detail: r.judge_detail,
      judged_at: judgedAt,
    })
  }
  return { insert, skip }
}
