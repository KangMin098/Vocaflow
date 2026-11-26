// apps/web/src/lib/csat/map/v5/bank-server.ts
//
// 교재 은행 함수 여섯(F1 §4)을 학습지도에서 부르는 곳 — 서버 전용. 은행 표는 직접 읽지 않는다(함수로만).
//   · 함수는 auth.uid() 로 학습자를 안다 — 그래서 **학습자 세션 클라이언트**로 부른다(서비스 키 클라이언트로 부르면 「Forbidden」).
//   · 채점은 bank_grade_item 하나(그 꼭지의 문항인가 → grade_dcp_item → bank_attempt). 정답 판정을 여기 두지 않는다.
//   · 여기서 읽은 값은 계획의 실행 면에만 간다 — 칸 상태 · 판정 · 2주 점검의 재료가 아니다(cells.ts 5-보).

import type { SupabaseClient } from '@supabase/supabase-js'

import { parseBankItem } from '@/lib/learner/dcp-parse'
import type { DcpGradeResult, DcpItem } from '@/lib/learner/dcp'
import { createClient } from '@/lib/supabase/server'

import { cellMixSays, fitOf, itemTypesNearCell, lessonRowsOf, lessonsDoneOf, offerOf, offersForCell, productBandCountsOf, shownTitleOf, weekTasksOf, withBandFit, withCellMix, type BankOffer, type CellOffer, type Fit, type LessonRow, type WeekTask } from './bank'
import { parseCell, type Basis, type CellId } from './definition'
import { bankAuxFor, nextLessonOf, type BankAux } from './bank-aux'
import { bandFitOn, bankAuxOn, cellMixOn } from './engine'
import type { EditionNote } from './edition'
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
export async function productLessons(db: SupabaseClient, productId: string): Promise<LessonRow[]> {
  const [outline, progress] = await Promise.all([db.rpc('bank_product_outline', { p_product_id: productId }), db.rpc('bank_progress', { p_product_id: productId })])
  return lessonRowsOf(rows(outline, '교재 차례'), rows(progress, '교재 진행'))
}

/** 품목을 놓은 줄들의 꼭지(차례 + 내 진행) — 품목 id 별 */
export async function lessonRowsFor(db: SupabaseClient, lines: PlanLine[]): Promise<Record<string, LessonRow[]>> {
  const ids = [...new Set(lines.filter((l) => l.material === 'bank_product' && l.product).map((l) => l.product!.id))]
  // 품목마다 따로 읽되 한꺼번에(LONG_B 후속 · 목표 화면 읽기 시간 — 전에는 품목 수만큼 차례로 기다렸다)
  const got = await Promise.all(ids.map((id) => productLessons(db, id)))
  return Object.fromEntries(ids.map((id, i) => [id, got[i]]))
}

/** 계획 진행에 넣을 마친 꼭지(칸 · 시각) — 품목을 놓은 줄이 없으면 은행을 부르지 않는다 */
export async function loadLessonsDone(db: SupabaseClient | null, lines: PlanLine[]): Promise<{ cell: CellId; at: string }[]> {
  const bank = lines.filter((l) => l.material === 'bank_product' && l.product)
  if (!bank.length) return []
  if (!db) throw new Error('교재 진행을 읽을 세션이 없어요')
  const byProduct = await lessonRowsFor(db, bank)
  return bank.flatMap((l) => lessonsDoneOf(l.cell, byProduct[l.product!.id] ?? []))
}

/**
 * 학습자가 고른 교재를 서버가 다시 확인한다(S37 규칙 B) — 그 칸에 지금 보이는 교재여야 하고, 붙는 꼴(fit)은 서버가 다시 낸다(화면이 보낸 값을 쓰지 않는다).
 * 이미 그 줄에 놓여 있던 교재(keep)는 정확한 교재가 새로 열려 목록에서 밀려도 그대로 둔다 — 학습자가 고른 것을 서버가 몰래 빼지 않는다.
 */
export async function verifyPick(db: SupabaseClient, basis: Basis, cell: CellId, productId: string, keep: boolean, env: Record<string, string | undefined> = process.env): Promise<{ title: string; fit: Fit } | null> {
  const p = parseCell(cell)
  if (!p) return null
  // 교재 맞춤의 유형 평균표(v5-canon-1.15 · S48) — 스위치가 켜지면 고1 · 고2 는 그 학년 학평 평균. 화면 목록(loadBankView)과 같은 표로 다시 확인한다
  const byBasis = cellMixOn(env)
  const found = rows(await db.rpc('bank_products_for', { p_basis: basis, p_map_task: p.task, p_item_types: itemTypesNearCell(cell, byBasis ? { basis, byBasis } : null) }), '교재 목록').map(offerOf).filter((o): o is BankOffer => o !== null)
  const mine = found.find((o) => o.id === productId)
  if (!mine) return null
  const f = fitOf(mine, basis, cell, byBasis)
  if (!f) return null
  // 이름은 목록과 같은 번호 붙은 이름(같은 칸 같은 이름의 권 「 · n권」) — 저장 뒤 카드 제목에서 번호가 빠지지 않게
  const title = shownTitleOf(found, basis, cell, productId, byBasis) ?? mine.title
  if (keep) return { title, fit: f.fit }
  // 이웃 단 교재를 새로 넣을 때 — 정확 단 교재를 다 풀었는지 알려면 진행을 읽는다(그 교재들만)
  const exactIds = found.filter((o) => fitOf(o, basis, cell, byBasis)?.tier === 'exact').map((o) => o.id)
  const finished = new Set<string>()
  if (f.tier === 'neighbor') for (const id of exactIds) { const rs = await productLessons(db, id); if (rs.length > 0 && rs.every((r) => r.done)) finished.add(id) }
  return offersForCell(found, basis, cell, finished, byBasis).some((o) => o.id === productId) ? { title, fit: f.fit } : null
}

/** 화면의 은행 부분 — 칸마다 고를 수 있는 품목 · 이번 주에 할 것. 품목이 하나도 없으면 offers 가 비고 week 는 null(화면이 지금과 같다) */
export interface BankView {
  offers: Record<string, CellOffer[]>; week: WeekTask[] | null; lessons: Record<string, LessonRow[]>
  /** 정확히 맞는 교재가 없는 칸의 실제 기출 유형 구성 한 줄(S47 · CSAT_MAP_CELL_MIX=1 일 때만 — 꺼지면 키도 없다) */
  mix?: Record<string, string>
  /** 교재 맞춤에 기준별 유형 평균표를 썼다(v5-canon-1.15 · S48 · CSAT_MAP_CELL_MIX=1 일 때만 true — 꺼지면 키도 없다). 화면은 같은 표로 교재 곁의 말을 낸다 */
  byBasis?: true
  /** 이번 교재 읽기가 실패했다(S51 · 작업 F B-W1) — 목록 · 이번 주 · 꼭지는 비었다. 화면은 교재 자리에서만 그 사실을 말하고 다시 불러오기를 둔다 */
  failed?: true
  /** 교재 풀이 칸 보조 한 줄의 근거(S66 ②㉡ · CSAT_MAP_BANK_AUX=1 이고 조건을 채운 칸이 있을 때만 — 꺼지면 키도 없다). 칸 상태 · 계산값에 쓰지 않는다 */
  aux?: Record<string, BankAux>
}
export const EMPTY_BANK: BankView = { offers: {}, week: null, lessons: {} }
export const FAILED_BANK: BankView = { offers: {}, week: null, lessons: {}, failed: true }

/**
 * 목표 화면 · API 가 쓰는 교재 읽기(S51) — 교재 조회(bank_products_for · 차례 · 진행) 하나가 실패해도 목표 · 지도 · 계획 · 저장된 기록은 그대로 그린다.
 * 교재는 계획의 실행 면이라, 실패하면 FAILED_BANK 를 내고 화면이 교재 자리에서 다시 불러오게 한다. 목표 자체의 읽기 실패 · 로그인 오류는 여기 오기 전에 난다(기존 계약 그대로).
 */
export async function loadBankViewSafe(...args: Parameters<typeof loadBankView>): Promise<BankView> {
  try {
    return await loadBankView(...args)
  } catch (e) {
    console.error('[csat-goal-bank]', e)
    return FAILED_BANK
  }
}

export async function loadBankView(db: SupabaseClient | null, basis: Basis, view: { lines: PlanLine[]; progress: { cells: { cell: CellId; lessons?: { done: number; planned: number } }[] } | null; editions?: EditionNote[]; asOf?: string; gap?: { order: { cell: CellId }[] } | null }, env: Record<string, string | undefined> = process.env): Promise<BankView> {
  const out = await loadBankViewBase(db, basis, view, env)
  if (!bankAuxOn(env) || out === EMPTY_BANK || !view.asOf || !view.gap) return out
  // 교재 풀이 칸 보조 한 줄(S66 ②㉡) — 이미 읽은 꼭지 진행(bank_progress)만 쓴다. 새 읽기 없음
  const aux = bankAuxFor(view.gap.order.map((g) => g.cell), view.lines, out.lessons, view.asOf)
  return Object.keys(aux).length ? { ...out, aux } : out
}

async function loadBankViewBase(db: SupabaseClient | null, basis: Basis, view: { lines: PlanLine[]; progress: { cells: { cell: CellId; lessons?: { done: number; planned: number } }[] } | null; editions?: EditionNote[] }, env: Record<string, string | undefined>): Promise<BankView> {
  if (!db) return EMPTY_BANK
  const open = view.lines.filter((l) => !l.closed)
  // 교재 진행은 먼저 읽는다 — 다 푼 교재는 맨 뒤로 가고, 그 칸의 교재를 다 풀었으면 이웃을 「다음에 해 볼 수 있는 것」 으로 보인다(규칙 B)
  const lessons = await lessonRowsFor(db, view.lines)
  const finished = new Set(Object.entries(lessons).filter(([, rs]) => rs.length > 0 && rs.every((r) => r.done)).map(([id]) => id))
  const byBasis = cellMixOn(env)
  const rule = byBasis ? ({ basis, byBasis } as const) : null
  const offers: Record<string, CellOffer[]> = {}
  // 정확 + 한 단계 이웃 유형으로 한 번에 찾고, 붙는 꼴은 학습지도가 가른다(fitOf · offersForCell) — 두 단계 이상 다른 유형이 든 품목은 여기서 빠진다.
  // 줄마다의 조회는 한꺼번에 · 같은 (과제 · 유형 묶음)은 한 번만 부른다(LONG_B 후속 · 전에는 줄 수만큼 차례로 기다렸다). 결과 · 순서는 그대로
  const asks = open.map((l) => ({ l, p: parseCell(l.cell), types: itemTypesNearCell(l.cell, rule) })).filter((a) => a.p && a.types.length)
  const once = new Map<string, Promise<BankOffer[]>>()
  const findFor = (task: string, types: string[]) => {
    const key = `${task}|${types.join(',')}`
    if (!once.has(key)) once.set(key, (async () => rows((await db.rpc('bank_products_for', { p_basis: basis, p_map_task: task, p_item_types: types })) as RpcOut, '교재 목록').map(offerOf).filter((o): o is BankOffer => o !== null))())
    return once.get(key)!
  }
  const found = await Promise.all(asks.map((a) => findFor(a.p!.task, a.types)))
  asks.forEach((a, i) => {
    const shown = offersForCell(found[i], basis, a.l.cell, finished, byBasis)
    if (shown.length) offers[a.l.cell] = shown
  })
  // 위에서 닫힌(2주가 끝난) 교재 줄의 꼭지도 읽었다 — 점검을 기다리는 동안 화면이 교재 진행 사실을 말한다(작업 F · E2E-B-4). 이번 주에 할 것은 열린 줄만 본다(weekTasksOf)
  const out: BankView = { offers: bandFitOn(env) ? await withBands(db, offers, basis) : offers, week: weekTasksOf(view.lines, view.progress, lessons, view.editions), lessons }
  if (!cellMixOn(env)) return out
  // 칸 구성(S47) — 정확 단 교재가 없는 독해 칸에만(교재가 없거나 이웃 교재뿐). 말만 덧붙는다
  const mix: Record<string, string> = {}
  for (const l of open) {
    if ((out.offers[l.cell] ?? []).some((o) => o.tier === 'exact')) continue
    const say = cellMixSays(basis, l.cell)
    if (say) mix[l.cell] = say
  }
  return { ...out, offers: withCellMix(out.offers, basis), ...(Object.keys(mix).length ? { mix } : {}), byBasis: true }
}

/**
 * 띠 맞춤(S45 §3 · CSAT_MAP_BAND_FIT=1 일 때만) — 보이는 교재의 지문 띠 분포를 bank_product_bands 로 읽어 곁의 말에 붙인다.
 * 띠 표(source_ledger_span_band)는 서비스 키만 읽으므로 학습자 세션은 그 함수로만 닿는다(읽기만). 함수가 없거나 읽기에 실패하면 교재 목록을 그대로 둔다 — 띠는 덧붙이는 말이라 화면을 막지 않는다.
 */
async function withBands(db: SupabaseClient, offers: Record<string, CellOffer[]>, basis: Basis): Promise<Record<string, CellOffer[]>> {
  const ids = [...new Set(Object.values(offers).flat().map((o) => o.id))]
  if (!ids.length) return offers
  try {
    const { data, error } = (await db.rpc('bank_product_bands', { p_product_ids: ids })) as RpcOut
    if (error || !Array.isArray(data)) return offers
    return withBandFit(offers, productBandCountsOf(data as Row[]), basis)
  } catch {
    return offers
  }
}

const uuidOf = (v: unknown, what: string): string => {
  if (typeof v !== 'string' || !UUID.test(v)) throw new BankInputError(`${what} 형식이 맞지 않아요`)
  return v
}

/** 꼭지 화면 — 그 품목의 꼭지인지 확인하고 문항 2개(정답 · 해설 없음)를 연습 화면이 그리는 꼴로 */
export async function loadLesson(db: SupabaseClient, productId: string, lessonId: string): Promise<{ lesson: LessonRow; items: DcpItem[]; dropped: number; all: LessonRow[] } | null> {
  uuidOf(productId, '교재 번호'); uuidOf(lessonId, '꼭지 번호')
  // all = 이 교재의 꼭지 전부(M5 「내 계획의 어디」 띠 — 몇째 꼭지 · 마친 수)
  const all = await productLessons(db, productId)
  const lesson = all.find((r) => r.lessonId === lessonId)
  // 닫힌 판의 꼭지(S49)는 은행 함수가 문항을 내주지 않는다 — 빈 꼭지를 그리지 않고 없는 꼭지로 다룬다
  if (!lesson || lesson.closed) return null
  const raw = rows(await db.rpc('bank_lesson_items', { p_lesson_id: lessonId }), '꼭지 문항')
  const items = raw.map(parseBankItem).filter((x): x is DcpItem => x !== null)
  return { lesson, items, dropped: raw.length - items.length, all }
}

/** 꼭지 시작 · 끝 · 채점 — API 의 세 동작 */
export async function lessonStart(db: SupabaseClient, raw: unknown): Promise<{ startedAt: string }> {
  const lessonId = uuidOf((raw as Row | null)?.lessonId, '꼭지 번호')
  const { data, error } = await db.rpc('bank_lesson_start', { p_lesson_id: lessonId })
  if (error) throw new BankInputError('이 꼭지를 지금 열 수 없어요')
  return { startedAt: String(data) }
}
export async function lessonFinish(db: SupabaseClient, raw: unknown): Promise<{ finishedAt: string; next?: { productId: string; lessonId: string; unitNo: number; lessonNo: number } | null }> {
  const b = (raw as Row | null) ?? {}
  const lessonId = uuidOf(b.lessonId, '꼭지 번호')
  const { data, error } = await db.rpc('bank_lesson_finish', { p_lesson_id: lessonId, p_explanation_opened: b.explanationOpened === true })
  if (error) throw new BankInputError('꼭지를 마친 것으로 저장하지 못했어요')
  const finishedAt = String(data)
  // 다음 꼭지(17:35 ⑤) — 교재 번호를 보냈을 때만 · 읽기만 실패하면 마침 저장은 그대로 알리고 다음 꼭지는 모름(키 없음)
  if (typeof b.productId !== 'string') return { finishedAt }
  const productId = uuidOf(b.productId, '교재 번호')
  try {
    const next = nextLessonOf(await productLessons(db, productId), lessonId)
    return { finishedAt, next: next ? { productId, ...next } : null }
  } catch {
    return { finishedAt }
  }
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
