// apps/web/src/app/api/csat/item/[slug]/judgment/bound-item.ts
// **서버 전용** — 문항 페이지(첫 응답)와 판단 라우트(공개 응답)가 같은 규칙으로 D 판단 도구 문항을 만든다(T-0161).
//
// 규칙: G 어댑터(lib/csat/binding/adapter.ts)의 현재 판본 결속 — 현재 원문 해시에 맞는 최고 units_version 과 그 단위에 결속된
// 최고 published 분석 — 으로 BoundItem 을 만들고, toJudgmentItem 이 block 이유 없이 낸 JudgmentItem 만 쓴다.
// D server.ts 의 loadJudgmentItem 은 넘겨받은 analysis_version 을 그대로 쓰므로 쓰지 않는다(여러 published 판 문항).
// 추가 조건: 결속 판이 해설 극장이 읽은 판본(최신 published, expectedVersion)과 같아야 한다 — 다르면 도구 · 원장 · 해설 판본이 갈린다.
// 정답(answer · answers) · 선지 분석은 결속 판정에만 서버에서 읽고, 반환값(JudgmentItem)에는 싣지 않는다.
import 'server-only'

import fs from 'node:fs'
import path from 'node:path'

import type { SupabaseClient } from '@supabase/supabase-js'

import { bindItem, toJudgmentItem, type AnalysisRow, type ItemRow, type UnitsRow } from '@/lib/csat/binding/adapter'
import { answerSetOf } from '@/lib/csat/binding/answers'
import { judgmentItemValidity } from '@/lib/csat/binding/invalidate'
import { canRevealItem, type GateDeps } from '@/lib/csat/embargo-gate'
import type { PdfAnchorFile } from '@/lib/csat/binding/pdf'
import { isBlocking } from '@/lib/csat/binding/readiness'
import type { JudgmentItem } from '@/lib/csat/judgment/types'
import { lectureMeta } from '@/lib/csat/lecture/store'
import { FIRST_JUDGMENT_TYPES, judgmentBindingInScope, judgmentToolInScope } from '@/lib/csat/judgment/pilot'

/** 제품에 연결한 단계 — 첫 연결은 R-IRRELEVANT 만(TypeJudgment 'first') */
export const JUDGMENT_STAGES = ['first'] as const
/** 'first' 단계 유형(TypeJudgment.JUDGMENT_TOOLS 와 같다) — 범위 판정 정본은 lib/csat/judgment/pilot.ts(파일럿 한 문항은 judgmentToolInScope) */
export const JUDGMENT_TOOL_TYPES: ReadonlySet<string> = FIRST_JUDGMENT_TYPES

/**
 * 파일럿 문항 고정(서버 전용 · U02-SUMMARY-EXACT-PILOT-20261101) — 클라이언트 공용 pilot.ts 에는 정답을 두지 않는다.
 * 문항 id 로 찾는다: 같은 원문 · units · 분석이라도 유형만 바뀌면(예: R-IRRELEVANT 로 — 전역 first 경로가 열어 준다) 닫는다.
 * 원문 · units · 분석 판본이 같아도 정답 열만 바뀌면(예: answer 2→3 · 분석은 옛 v3) 기존 결속은 막지 못한다 — 첫 DTO 전에 닫는다.
 * 단일 열(answer)과 집합(answers)이 서로 맞고, 둘 다 고정 집합과 정확히 같을 때만 연다(어긋난 옛 행 · 복수 정답도 닫힌다).
 */
const PILOT_PINNED_ITEMS: Readonly<Record<string, { typeId: string; answers: readonly number[] }>> = {
  'H1906G1#40': { typeId: 'R-SUMMARY', answers: [2] },
}

function pilotPinHolds(row: ItemRow, itemId: string): boolean {
  const pin = PILOT_PINNED_ITEMS[itemId]
  if (!pin) return true
  if (row.type_id !== pin.typeId) return false
  const set = answerSetOf(row)
  const answers = Array.isArray(row.answers) ? [...row.answers].sort((a, b) => a - b) : []
  const same = (xs: readonly number[]) => xs.length === pin.answers.length && xs.every((n, i) => n === pin.answers[i])
  return !set.legacyMismatch && !set.multiple && same(set.answers) && same(answers) && row.answer != null && same([row.answer])
}

export type BoundJudgment = { item: JudgmentItem } | { item: null; reason: string }

function pdfAnchored(examId: string, no: number): boolean {
  // 경고 등급(no_pdf_anchor)에만 쓰인다 — 못 읽으면 false(경고)로 둔다. 차단 판정에는 영향이 없다
  try {
    const f = path.join(process.cwd(), 'src/lib/csat/anchor-data', `${examId}.json`)
    if (!fs.existsSync(f)) return false
    const d = JSON.parse(fs.readFileSync(f, 'utf8')) as PdfAnchorFile
    return d.items.some((x) => x.no === no)
  } catch {
    return false
  }
}

/**
 * @param db service-role 클라이언트(csat_item_units · csat_current_units_many 는 authenticated 권한이 없다)
 * @param expectedVersion 해설 극장이 읽은 분석 판본(CsatItemExplain.analysis_version)
 * @param gate Reveal Gate 판정 클라이언트(기본: 넘겨받은 service-role db)
 *
 * Reveal Gate(T-0179): 페이지 · 판단 라우트의 관문과 별개로, 정답 민감 표(csat_items.answer · csat_item_analyses)를 읽기 전에
 * canRevealItem 으로 보류 문항 · 시험을 거른다(이중 방어 · T-0178 server.ts 와 같은 판정). 보류 · 판정 실패(fail-closed)면 'held'.
 */
export async function loadBoundJudgmentItem(db: SupabaseClient, itemId: string, expectedVersion: number | null, gate: GateDeps = { db }): Promise<BoundJudgment> {
  if (expectedVersion == null) return { item: null, reason: 'no_analysis' }
  if (!itemId || !(await canRevealItem(itemId, gate))) return { item: null, reason: 'held' }
  const it = await db.from('csat_items').select('id,exam_id,no,type_id,stem,passage,choices,answer,answers,body_ok').eq('id', itemId).limit(1)
  if (it.error) return { item: null, reason: 'db' }
  const row = (it.data?.[0] ?? null) as ItemRow | null
  if (!row) return { item: null, reason: 'no_item' }
  // 도구가 없는 유형 · 파일럿 밖 문항은 결속을 읽지도 않는다(U02-ORDER-PILOT-01 — R-ORDER 는 파일럿 한 문항만)
  // 고정 파일럿 문항은 전역 first 판정보다 먼저 — 유형이 고정과 다르거나 공식 정답 집합이 바뀌면(정답 열만 바뀜 · 어긋난/복수 정답 행)
  // 결속 · DTO 를 만들기 전에 닫는다. 응답에 정답 값은 없다
  if (!pilotPinHolds(row, itemId)) return { item: null, reason: 'pilot_version' }
  if (!judgmentToolInScope(row.type_id, itemId)) return { item: null, reason: 'no_tool' }
  // 강의가 있는 문항에는 도구를 붙이지 않는다(T-0161 r2 · 강의 진행 × 도구 조작 동시 노출은 실물 검증 전)
  if (lectureMeta(itemId)) return { item: null, reason: 'lecture_present' }
  const [u, an] = await Promise.all([
    db.rpc('csat_current_units_many', { p_items: [itemId] }),
    db.from('csat_item_analyses').select('version,status,units_version,units_hash,answer_locus,choice_analysis').eq('item_id', itemId).eq('status', 'published'),
  ])
  if (u.error || an.error) return { item: null, reason: 'db' }
  const units = (((u.data ?? []) as (UnitsRow & { item_id: string })[]).find((x) => x.item_id === itemId) ?? null) as UnitsRow | null
  let inputHash = units?.input_hash ?? null
  if (!inputHash) {
    const h = await db.rpc('csat_item_input_hash', { p_item: itemId })
    if (h.error || h.data == null) return { item: null, reason: 'db' }
    inputHash = String(h.data)
  }
  const bound = bindItem({ item: row, inputHash, units, analyses: (an.data ?? []) as AnalysisRow[], pdfAnchored: pdfAnchored(row.exam_id, row.no) })
  const out = toJudgmentItem(bound, row, units, isBlocking)
  if (!out.item) return { item: null, reason: out.reasons.filter(isBlocking).join(',') || 'blocked' }
  // G 무효화 판정 — 지금 판본에 대 valid 인 것만
  const v = judgmentItemValidity(out.item, {
    itemId,
    inputHash,
    passage: row.passage ?? '',
    unitsVersion: bound.basis.unitsVersion,
    unitsHash: bound.basis.unitsHash,
    analysisVersion: bound.analysisVersion,
  })
  if (v.status !== 'valid') return { item: null, reason: `stale:${v.reasons.join(',')}` }
  if (out.item.version.analysisVersion !== expectedVersion) return { item: null, reason: 'version_mismatch' }
  // 파일럿 유형은 고정 판본(원문 해시 · units · 분석)과 정확히 같을 때만 — 판본이 바뀌면 다시 적격 검증 전까지 닫는다
  if (!judgmentBindingInScope(out.item, inputHash)) return { item: null, reason: 'pilot_version' }
  return { item: out.item }
}
