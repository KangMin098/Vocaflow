// apps/web/src/lib/csat/diagnosis/record-summary.ts
//
// 시험 한 회 요약의 서버 조회 — 정답표 배점 · 문항 유형 · 응시자 정답률 · 저장된 목표를 읽어 buildRecordSummary 에 넘긴다.
// 응시자 정답률(csat_item_response_stats · 사설 집계)은 여기서만 읽고 **순서 계산에만** 쓴다. 반환값에 숫자를 싣지 않는다(공통 계약 §6).
// 진단 반영 여부(csat_exams.diagnosis_ready)와 무관하게 문항 단위 사실(정오 · 고른 답)을 쓴다. 영역 관찰 규칙은 건드리지 않는다.
// 조회 실패 · 보류 시험은 던진다 — 빈 요약을 「잃은 점수 0」으로 보이지 않게.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { canRevealExam } from '../embargo-gate'
import { loadLatestGoal } from '../map/v4/plan-store'
import { buildRecordSummary, compareByGroup, type RecordSummary, type SummaryAnswer } from './engine/exam-summary'
import { selectSmall } from './fetch'

export interface RecordAnswer { no: number; chosen: number | null; correct: boolean }

/** 비교할 이전 기록(가장 가까운 앞선 실제 응시) — 호출자가 기록 목록에서 고른다 */
export interface PrevRecord { examId: string; label: string; takenAt: string; raw: number | null; answers: readonly RecordAnswer[] }

export async function loadRecordSummary(db: SupabaseClient, userId: string, examId: string, answers: readonly RecordAnswer[], prev: PrevRecord | null = null): Promise<RecordSummary> {
  // Reveal Gate — 보류 시험의 정오 · 배점 파생값은 싣지 않는다(판정 실패도 보류로 본다). 기록 목록이 이미 걸렀어도 이 로더가 스스로 확인한다
  if (!(await canRevealExam(examId))) throw new Error('보류 시험 — 요약을 열 수 없다')
  const [keys, items, stats, goal] = await Promise.all([
    selectSmall<{ no: number; points: number }>(() => db.from('csat_dx_answer_key').select('no, points').eq('exam_id', examId), 'csat_dx_answer_key'),
    selectSmall<{ no: number; type_id: string | null }>(() => db.from('csat_items').select('no, type_id').eq('exam_id', examId), 'csat_items'),
    selectSmall<{ no: number; correct_rate: number | string | null }>(() => db.from('csat_item_response_stats').select('no, correct_rate').eq('exam_id', examId).eq('verified', true), 'csat_item_response_stats'),
    loadLatestGoal(db, userId),
  ])
  const points = new Map(keys.map((k) => [k.no, k.points]))
  const typeOf = new Map(items.map((i) => [i.no, i.type_id]))
  const rate = new Map<number, number>()
  for (const s of stats) {
    const r = s.correct_rate === null ? NaN : Number(s.correct_rate)
    if (Number.isFinite(r) && r >= 0 && r <= 1) rate.set(s.no, r)
  }
  const rows: SummaryAnswer[] = answers.map((a) => ({ no: a.no, correct: a.correct, chosen: a.chosen, typeId: typeOf.get(a.no) ?? null, points: points.get(a.no) ?? null }))
  const summary = buildRecordSummary(rows, rate, goal?.score ?? null, examId)
  // 재평가 표시 — 이전 실제 응시 기록과 유형군별 맞힌 수를 나란히. 이전 회차가 보류면 비교하지 않는다
  if (!prev || !(await canRevealExam(prev.examId))) return { ...summary, compare: null }
  const prevTypes = prev.examId === examId ? typeOf : new Map((await selectSmall<{ no: number; type_id: string | null }>(() => db.from('csat_items').select('no, type_id').eq('exam_id', prev.examId), 'csat_items')).map((i) => [i.no, i.type_id]))
  const before: SummaryAnswer[] = prev.answers.map((a) => ({ no: a.no, correct: a.correct, chosen: a.chosen, typeId: prevTypes.get(a.no) ?? null, points: null }))
  return { ...summary, compare: { prev: { label: prev.label, takenAt: prev.takenAt, raw: prev.raw }, samePaper: prev.examId === examId, groups: compareByGroup(before, rows) } }
}
