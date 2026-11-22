// scripts/source-fit/_fit.mjs — 유형 적합 표시 드레인의 순수 판단(DB · 파일 없음 · 시험 대상)
// 표 public.source_span_fit(20261122180000) 의 CHECK 와 같은 규칙 + 본문 결속(anchor_en 이 구간 글자에 실제로 있음 · 해시 일치).

export const FIT_TYPES = ['topic', 'main_point', 'claim', 'title', 'summary', 'blank', 'implication',
  'content_match', 'vocab_choice', 'grammar_choice', 'irrelevant', 'order_choice', 'insert', 'long_reference', 'purpose', 'mood']

/** 원장 띠 표의 as_type(한글) → 공장 유형. 「장문 설명」 등 공장 유형이 없는 값은 null. DB source_slot_type_of 와 같다. */
export const AS_TYPE_TO_FIT = {
  주제: 'topic', 요지: 'main_point', 주장: 'claim', 제목: 'title', 요약: 'summary', 빈칸: 'blank', 함축: 'implication',
  '내용 일치': 'content_match', 어휘: 'vocab_choice', 어법: 'grammar_choice', '무관한 문장': 'irrelevant',
  순서: 'order_choice', 넣기: 'insert', '장문 이야기': 'long_reference', 목적: 'purpose', 심경: 'mood',
}

/** 밑줄 표현 대조용 — 공백 · 곧은/굽은 따옴표 차이만 편다(글자는 바꾸지 않는다). */
export const normForAnchor = (s) => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()

/**
 * 판정 한 줄이 들어갈 수 있는지. 문제 사유 문자열 또는 null.
 *   row: { span_id, span_content_sha256, fits, reason_ko, anchor_en? }
 *   ctx: { type, current: Map<span_id, { sha, text }> } — current = 지금 DB 구간의 해시와 본문에서 다시 꺼낸 구간 글자
 */
export function fitRowProblem(row, ctx) {
  if (!FIT_TYPES.includes(ctx.type)) return 'bad_type'
  const cur = ctx.current.get(row?.span_id)
  if (!cur) return 'unknown_span'
  if (row.span_content_sha256 !== cur.sha) return 'sha_mismatch'
  if (!['yes', 'no', 'unsure'].includes(row.fits)) return 'bad_fits'
  if (typeof row.reason_ko !== 'string' || !row.reason_ko.trim()) return 'empty_reason'
  if (!/[가-힣]/.test(row.reason_ko)) return 'reason_not_korean'
  const anchor = row.anchor_en == null ? '' : String(row.anchor_en)
  if (ctx.type === 'implication' && row.fits === 'yes' && !anchor.trim()) return 'anchor_missing'
  if (anchor.trim()) {
    if (typeof cur.text !== 'string') return 'span_text_unavailable'
    if (!normForAnchor(cur.text).includes(normForAnchor(anchor))) return 'anchor_not_in_text'
  }
  return null
}

/**
 * 후보 순서 — 그 유형의 as_type 구간 먼저(품질 높은 순), 그 다음 나머지를 품질 높은 순. 같으면 span_id 차례(재실행 안전).
 *   cands: [{ span_id, as_type, quality }]
 */
export function orderCandidates(cands, type) {
  const key = (c) => [AS_TYPE_TO_FIT[c.as_type] === type ? 0 : 1, -(c.quality ?? 0), String(c.span_id)]
  return [...cands].sort((a, b) => {
    const x = key(a)
    const y = key(b)
    return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2])
  })
}

export const chunkList = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))
