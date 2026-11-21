// scripts/textbook/_lightfix.mjs
//
// 「고치면 되는 지문」(지문 관문 light_fix)을 고친 글 → library_articles 새 행 계획 — 순수 함수(S42).
// 설계: vocaflow-csat-redesign-20261114/_f/s36/LIGHT_FIX_PATH.md (권장 (나): 원래 글 · 원장 · 문항은 그대로 두고 고친 글은 새 글로)
//   · 새 글 = 고친 **구간 글자만**(구간 번호 · 문장 수 · 문단 나눔 그대로) — 원장 판정을 다시 받는다(지금은 Claude 임시 · 파일만).
//   · 원래 글을 가리키는 것: adapted_from_id(기존 열 · FK) + composed_spec.fixed_from { article_id, ledger_id, span_id, rubric, review_ids }.
//   · 고친 내용(앞 → 뒤 · 이유)은 composed_spec.changes 에 그대로 남긴다.

import { sha256, stableUuid } from './_newtext.mjs'

const sentenceCount = (t) => String(t).split(/(?<=[.!?…])["'”’)]*\s+/).filter((s) => s.trim()).length
const paraCount = (t) => String(t).split(/\n\s*\n/).filter((s) => s.trim()).length
const words = (t) => String(t).split(/\s+/).filter(Boolean).length

/** 바꾼 것을 원문에 차례로 대어 고친 글을 다시 만든다 — 각 before 는 원문에 정확히 한 번. 못 만들면 null */
export function applyChanges(original, changes) {
  let text = String(original)
  for (const c of changes ?? []) {
    if (typeof c?.before !== 'string' || typeof c?.after !== 'string' || !c.before) return null
    const at = text.indexOf(c.before)
    if (at < 0 || text.indexOf(c.before, at + 1) >= 0) return null
    text = text.slice(0, at) + c.after + text.slice(at + c.before.length)
  }
  return text
}

/**
 * 고친 글 하나의 계획 — { row } 또는 { dropped: { key, why[] } }.
 * @param {{ item: any, fix: any, batchId: string, reviserSession: string, existingIds: Set<string>, existingBodies: Set<string> }} p
 */
export function planLightfixArticle({ item, fix, batchId, reviserSession, existingIds, existingBodies }) {
  const why = []
  const sourceId = `original:fix-${item.span_id}`
  if (!fix) why.push('고친 결과 없음')
  else if (fix.unfixable) why.push('고칠 수 없음(고친 세션 판단)')
  else {
    const rebuilt = applyChanges(item.passage, fix.changes)
    if (rebuilt == null) why.push('바꾼 것을 원문에 댈 수 없음(앞 글자가 없거나 두 번)')
    else if (rebuilt !== fix.fixed_passage) why.push('바꾼 것을 대어 만든 글과 고친 글이 다름')
    else if (rebuilt === item.passage) why.push('바뀐 것이 없음')
    else {
      if (sentenceCount(rebuilt) !== sentenceCount(item.passage)) why.push('문장 수가 달라짐')
      if (paraCount(rebuilt) !== paraCount(item.passage)) why.push('문단 수가 달라짐')
      const a = words(item.passage)
      const b = words(rebuilt)
      if (Math.abs(b - a) > Math.ceil(a * 0.1)) why.push(`낱말 수가 10% 넘게 달라짐(${a} → ${b})`)
    }
  }
  if (existingIds.has(sourceId)) why.push('같은 source_id 가 이미 있음')
  if (fix?.fixed_passage && existingBodies.has(sha256(fix.fixed_passage))) why.push('본문이 기존 자체 작성 글과 같음')
  if (why.length) return { dropped: { key: item.key, why } }
  return {
    row: {
      id: stableUuid(sourceId),
      source: 'original',
      source_id: sourceId,
      title: item.title,
      content: fix.fixed_passage,
      license: 'CC0-1.0 (Vocaflow Original)',
      license_class: 'cc0',
      copyright_safe_in_kr: true,
      display_only: false,
      language: 'en',
      word_count: words(fix.fixed_passage),
      status: 'queued',
      compose_batch_id: batchId,
      adapted_from_id: item.article_id,
      composed_spec: {
        written_by: 'lightfix',
        track: 'csat_korean',
        reviser_session: reviserSession,
        level_hint: item.level,
        fixed_from: { article_id: item.article_id, source_id: item.source_id, ledger_id: item.ledger_id, span_id: item.span_id, rubric: item.rubric, passage_sha256: item.key, review_ids: (item.judgments ?? []).map((j) => j.review_id).filter(Boolean) },
        changes: fix.changes,
        note: fix.note ?? null,
      },
    },
  }
}
