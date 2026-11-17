// apps/web/src/lib/csat/map/v5/bank-server.ts
//
// 교재 은행 함수 여섯(F1 §4)을 학습지도에서 부르는 곳 — 서버 전용. 은행 표는 직접 읽지 않는다(함수로만).
//   · 함수는 auth.uid() 로 학습자를 안다 — 그래서 **학습자 세션 클라이언트**로 부른다(서비스 키 클라이언트로 부르면 「Forbidden」).
//   · 채점은 bank_grade_item 하나(그 꼭지의 문항인가 → grade_dcp_item → bank_attempt). 정답 판정을 여기 두지 않는다.
//   · 여기서 읽은 값은 계획의 실행 면에만 간다 — 칸 상태 · 판정 · 2주 점검의 재료가 아니다(cells.ts 5-보).

import type { SupabaseClient } from '@supabase/supabase-js'

import { parseItem } from '@/lib/learner/dcp-parse'
import type { DcpGradeResult, DcpItem } from '@/lib/learner/dcp'
import { createClient } from '@/lib/supabase/server'

import { itemTypesForCell, lessonRowsOf, lessonsDoneOf, offerFitsCell, offerOf, weekTasksOf, type BankOffer, type LessonRow, type WeekTask } from './bank'
import { parseCell, type Basis, type CellId } from './definition'
import type { PlanLine } from './plan'

type Row = Record<string, unknown>
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** 은행 쪽 입력 오류(400) — 학습자 문구 */
export class BankInputError extends Error {}

/** 학습자 세션 클라이언트 — 요청 밖(시험 등)에서는 null */
export async function bankClient(): Promise<SupabaseClient | null> {
  try {
    return (await createClient()) as unknown as SupabaseClient
  } catch {
    return null
  }
}

type RpcOut = { data: unknown; error: { message: string } | null }
/** 함수 결과 → 행 목록. rpc 는 부르는 곳마다 이름을 리터럴로 쓴다(권한 감사가 사용 중인 함수를 알아보게) */
function rows({ data, error }: RpcOut, what: string): Row[] {
  if (error) throw new Error(`${what} 읽기 실패: ${error.message}`)
  return Array.isArray(data) ? (data as Row[]) : []
}

/** 한 교재의 꼭지 — 차례(bank_product_outline) + 내 진행(bank_progress) */
async function productLessons(db: SupabaseClient, productId: string): Promise<LessonRow[]> {
  const [outline, progress] = await Promise.all([db.rpc('bank_product_outline', { p_product_id: productId }), db.rpc('bank_progress', { p_product_id: productId })])
  return lessonRowsOf(rows(outline, '교재 차례'), rows(progress, '교재 진행'))
}

/** 품목을 놓은 줄들의 꼭지(차례 + 내 진행) — 품목 id 별 */
export async function lessonRowsFor(db: SupabaseClient, lines: PlanLine[]): Promise<Record<string, LessonRow[]>> {
  const ids = [...new Set(lines.filter((l) => l.material === 'bank_product' && l.product).map((l) => l.product!.id))]
  const out: Record<string, LessonRow[]> = {}
  for (const id of ids) {
    out[id] = await productLessons(db, id)
  }
  return out
}

/** 계획 진행에 넣을 마친 꼭지(칸 · 시각) — 품목을 놓은 줄이 없으면 은행을 부르지 않는다 */
export async function loadLessonsDone(db: SupabaseClient | null, lines: PlanLine[]): Promise<{ cell: CellId; at: string }[]> {
  const bank = lines.filter((l) => l.material === 'bank_product' && l.product)
  if (!bank.length) return []
  if (!db) throw new Error('교재 진행을 읽을 세션이 없어요')
  const byProduct = await lessonRowsFor(db, bank)
  return bank.flatMap((l) => lessonsDoneOf(l.cell, byProduct[l.product!.id] ?? []))
}

/** 화면의 은행 부분 — 칸마다 고를 수 있는 품목 · 이번 주에 할 것. 품목이 하나도 없으면 offers 가 비고 week 는 null(화면이 지금과 같다) */
export interface BankView { offers: Record<string, BankOffer[]>; week: WeekTask[] | null; lessons: Record<string, LessonRow[]> }
export const EMPTY_BANK: BankView = { offers: {}, week: null, lessons: {} }

export async function loadBankView(db: SupabaseClient | null, basis: Basis, view: { lines: PlanLine[]; progress: { cells: { cell: CellId; lessons?: { done: number; planned: number } }[] } | null }): Promise<BankView> {
  if (!db) return EMPTY_BANK
  const open = view.lines.filter((l) => !l.closed)
  const offers: Record<string, BankOffer[]> = {}
  for (const l of open) {
    const p = parseCell(l.cell)
    const types = itemTypesForCell(l.cell)
    if (!p || !types.length) continue
    const found = (rows(await db.rpc('bank_products_for', { p_basis: basis, p_map_task: p.task, p_item_types: types }), '교재 목록')).map(offerOf).filter((o): o is BankOffer => o !== null && offerFitsCell(o, basis, l.cell))
    if (found.length) offers[l.cell] = found
  }
  // 닫힌(2주가 끝난) 교재 줄의 꼭지도 읽는다 — 점검을 기다리는 동안 화면이 교재 진행 사실을 말한다(작업 F · E2E-B-4). 이번 주에 할 것은 열린 줄만 본다(weekTasksOf)
  const lessons = await lessonRowsFor(db, view.lines)
  return { offers, week: weekTasksOf(view.lines, view.progress, lessons), lessons }
}

const uuidOf = (v: unknown, what: string): string => {
  if (typeof v !== 'string' || !UUID.test(v)) throw new BankInputError(`${what} 형식이 맞지 않아요`)
  return v
}

/** 꼭지 화면 — 그 품목의 꼭지인지 확인하고 문항 2개(정답 · 해설 없음)를 연습 화면이 그리는 꼴로 */
export async function loadLesson(db: SupabaseClient, productId: string, lessonId: string): Promise<{ lesson: LessonRow; items: DcpItem[]; dropped: number } | null> {
  uuidOf(productId, '교재 번호'); uuidOf(lessonId, '꼭지 번호')
  const lesson = (await productLessons(db, productId)).find((r) => r.lessonId === lessonId)
  if (!lesson) return null
  const raw = rows(await db.rpc('bank_lesson_items', { p_lesson_id: lessonId }), '꼭지 문항')
  const items = raw.map(parseItem).filter((x): x is DcpItem => x !== null)
  return { lesson, items, dropped: raw.length - items.length }
}

/** 꼭지 시작 · 끝 · 채점 — API 의 세 동작 */
export async function lessonStart(db: SupabaseClient, raw: unknown): Promise<{ startedAt: string }> {
  const lessonId = uuidOf((raw as Row | null)?.lessonId, '꼭지 번호')
  const { data, error } = await db.rpc('bank_lesson_start', { p_lesson_id: lessonId })
  if (error) throw new BankInputError('이 꼭지를 지금 열 수 없어요')
  return { startedAt: String(data) }
}
export async function lessonFinish(db: SupabaseClient, raw: unknown): Promise<{ finishedAt: string }> {
  const b = (raw as Row | null) ?? {}
  const lessonId = uuidOf(b.lessonId, '꼭지 번호')
  const { data, error } = await db.rpc('bank_lesson_finish', { p_lesson_id: lessonId, p_explanation_opened: b.explanationOpened === true })
  if (error) throw new BankInputError('꼭지를 마친 것으로 저장하지 못했어요')
  return { finishedAt: String(data) }
}
/** 채점 — 실패는 오답이 아니다(dcp.ts DcpGradeFailed). 거부(코드 있음)는 기록이 없어 다시 내도 된다 */
export async function lessonGrade(db: SupabaseClient, raw: unknown): Promise<DcpGradeResult> {
  const b = (raw as Row | null) ?? {}
  const lessonId = uuidOf(b.lessonId, '꼭지 번호'), itemId = uuidOf(b.itemId, '문항 번호')
  if (!b.answer || typeof b.answer !== 'object' || Array.isArray(b.answer)) throw new BankInputError('답을 고른 뒤 제출해 주세요')
  const { data, error } = await db.rpc('bank_grade_item', { p_lesson_id: lessonId, p_item_id: itemId, p_answer: b.answer })
  if (error) return { ok: false, error: '채점을 처리하지 못해 이 답은 기록되지 않았어요. 다시 제출해 주세요.' }
  const d = (data ?? {}) as { correct?: unknown; attempt_id?: unknown; answer_key?: unknown }
  if (typeof d.correct !== 'boolean') return { ok: false, error: '채점 결과를 읽지 못했어요.' }
  return { ok: true, correct: d.correct, attemptId: typeof d.attempt_id === 'string' ? d.attempt_id : null, answerKey: d.answer_key && typeof d.answer_key === 'object' ? (d.answer_key as Record<string, unknown>) : null }
}
