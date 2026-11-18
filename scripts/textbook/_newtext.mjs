// scripts/textbook/_newtext.mjs
//
// 새 지문(작업 E 집필) → library_articles 행 계획 — 순수 함수(S39). DB 를 읽고 쓰는 것은 newtext-articles.mjs 다.
// 설계: vocaflow-csat-redesign-20261114/_f/s39/NEWTEXT_LEDGER_PATH.md

import crypto from 'node:crypto'

export const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex')

/** seed → 고정 UUID(sha256 앞 32자리 · 판 4 · 변형 비트) — 미리보기와 실제 넣기가 같은 id 를 쓴다 */
export function stableUuid(seed) {
  const h = sha256(`vocaflow-newtext|${seed}`)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`
}

/** 은행 기준의 낱말 평균 범위(S32 재고 표와 같은 값) · 원장 수준 */
export const NEWTEXT_BASES = Object.freeze([
  { basis: 'g1', level: 'H1', vl: [2.38, 3.12] },
  { basis: 'g2', level: 'H2', vl: [2.6, 3.5] },
  { basis: 'kice3', level: 'H3', vl: [2.6, 3.5] },
])

/** 작업 E 의 겨냥 유형 → 은행 유형 · 원장 길이 받나(ledger-line: 그대로 싣는 유형 + 넣기 · 빈칸) */
export const NEWTEXT_TYPE_MAP = Object.freeze({
  title: { bank: 'title', ledger: true },
  summary: { bank: 'summary', ledger: true },
  topic: { bank: 'topic', ledger: true },
  gist: { bank: 'main_point', ledger: true },
  implication: { bank: 'implication', ledger: true },
  blank: { bank: 'blank', ledger: true },
  insertion: { bank: 'insert', ledger: true },
  order: { bank: 'order', ledger: false },
})

/** 작업 E 의 검수 깃발 가운데 「직접 검수 전 사용 금지」 — 이 깃발이 남은 글은 넣지 않는다 */
export const NEWTEXT_BLOCKING_ACTION = 'Direct reviewer must resolve before use'

export const newtextSourceId = (group, slotId) => `original:e-${group}-${slotId}`

/**
 * 글 하나의 계획 — { row } 또는 { dropped: { slot_id, why[] } }.
 * @param {{ doc: any, judged: any, group: string, batchId: string, rubric: string, mode: string, existingIds: Set<string>, existingBodies: Set<string> }} p
 */
export function planNewtextArticle({ doc, judged, group, batchId, rubric, mode, existingIds, existingBodies }) {
  const a = doc?.article ?? {}
  const text = String(a.text ?? '').trim()
  const sourceId = newtextSourceId(group, a.slot_id)
  const blocking = (a.review_flags ?? []).filter((x) => x.action === NEWTEXT_BLOCKING_ACTION).map((x) => x.kind)
  const why = []
  if (!a.slot_id) why.push('자리 id 없음')
  if (!text) why.push('본문 없음')
  if (!judged) why.push('되읽기 판정 없음')
  else if (judged.judgment?.decision !== 'use') why.push(`되읽기 판정 ${judged.judgment?.decision ?? '없음'}`)
  else if (judged.text_sha256 && judged.text_sha256 !== sha256(String(a.text ?? '')) && judged.text_sha256 !== sha256(text)) why.push('되읽기한 본문과 지금 본문이 다름')
  if (blocking.length) why.push(`직접 검수 전 사용 금지(${blocking.join(' · ')})`)
  if (existingIds.has(sourceId)) why.push('같은 source_id 가 이미 있음')
  if (text && existingBodies.has(sha256(text))) why.push('본문이 기존 자체 작성 글과 같음')
  if (why.length) return { dropped: { slot_id: a.slot_id ?? null, why } }
  const level = judged.judged_level
  const type = NEWTEXT_TYPE_MAP[a.target_type] ?? { bank: a.target_type, ledger: false }
  const mv = a.metrics?.vocabulary?.mean_v ?? null
  return {
    row: {
      library_article: {
        id: stableUuid(sourceId),
        source: 'original',
        source_id: sourceId,
        title: a.title,
        content: text,
        license: 'CC0-1.0 (Vocaflow Original)',
        license_class: 'cc0',
        copyright_safe_in_kr: true,
        display_only: false,
        language: 'en',
        word_count: a.metrics?.word_count ?? null,
        status: 'queued',
        compose_batch_id: batchId,
        composed_spec: {
          written_by: 'work_e',
          track: 'csat_korean',
          group,
          run: doc.provenance?.run ?? null,
          chunk: doc.provenance?.chunk ?? null,
          rubric: doc.provenance?.rubric ?? null,
          slot_id: a.slot_id,
          target_level: judged.target_level,
          target_type: a.target_type,
          structure: a.structure ?? null,
          reread: { rubric, mode, judged_level: level, level_gap: judged.level_gap, decision: judged.judgment.decision, text_sha256: judged.text_sha256 ?? null },
          validation_status: a.validation_status ?? null,
          review_flags: (a.review_flags ?? []).map((x) => x.kind),
        },
      },
      estimate: {
        judged_level: level,
        target_level: judged.target_level,
        target_type: a.target_type,
        bank_type: type.bank,
        ledger_type_ok: type.ledger,
        mean_v_e: mv,
        word_count: a.metrics?.word_count ?? null,
        basis: NEWTEXT_BASES.filter((b) => b.level === level).map((b) => ({ basis: b.basis, in_range: mv != null && mv > b.vl[0] && mv <= b.vl[1] })),
      },
    },
  }
}
