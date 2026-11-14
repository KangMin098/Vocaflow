// apps/web/src/lib/csat/map/v4/past-item-load.ts
//
// 기출 풀이 근거의 서버 조회 — 문항 화면의 독립 첫 풀이(lib/csat/attempts/item-answer · 트랙 A 계약)와
// 본인이 입력한 시험 답안의 문항 정오를 past-item-evidence 의 입력으로 만든다.
//   · 시험 답안: 실제 응시(live)이고 입력 신뢰도를 통과한 기록만. 다시 푼 기출(retake)은 이미 본 문항이라 뺀다.
//     시험의 진단 반영 여부(csat_exams.diagnosis_ready)는 보지 않는다 — 문항 단위 사실(정오)은 반영 전 회차도 쓴다(영역 관찰 경로는 그대로).
//   · 보류 시험(embargo)의 문항은 두 출처 모두에서 뺀다. 듣기(1~17)는 항목이 보류라 싣지 않는다.
//   · 건너뛴 열람 · 도움 뒤 풀이는 저장되지 않거나 loadItemAnswers 가 뺀다. 같은 문항 · 같은 단계의 두 번째 제출은 저장되지 않는다(공통 계약 §2).
//   · 합성 계정 본인의 기록은 돌아온다 — 본인 지도에는 쓰고(기존 확인 과제 판정과 같다), 여러 학습자를 모으는 지표 조회(B11)에서 뺀다.
// 조회 실패는 error 로 알린다 — 빈 목록(풀지 않음)으로 바꾸지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadItemAnswers, type ItemAnswer } from '../../attempts/item-answer'
import { selectByChunks, selectSmall } from '../../diagnosis/fetch'
import { embargoedExamIds } from '@/lib/csat/embargo-gate'

import type { ExposureRow } from '../../bridge/exposure-consumer'

import type { AsIsSession } from './as-is'
import { judgmentToolInScope } from '@/lib/csat/judgment/pilot'

import { judgeFirstInScope } from '../../attempts/entry'
import { RESERVED_RECENT_EXAMS, unseenTargetsByTask, type PastItemAnswer, type PastItemTarget } from './past-item-evidence'

export type PastItemsRead = { status: 'ok'; items: PastItemAnswer[]; answers?: ItemAnswer[] } | { status: 'error' }

/**
 * 지도 조회가 이미 읽은 것 — 같은 요청 안의 다른 서버 조회(첫 화면 「오늘 할 일」)가 다시 읽지 않게 넘긴다.
 * 화면으로 보내지 않는다(MapPageData 에 싣지 않고 서버 메모리의 약한 참조로만 묶는다).
 */
export interface MapServerPool {
  /** 문항 화면의 독립 첫 풀이(loadItemAnswers 결과) */
  answers: ItemAnswer[]
  /** 보류가 아니고 판단 먼저가 받는 평가원 회차 */
  exams: { id: string; label: string; held: number }[]
  /** 재평가용으로 남겨 둔 최근 회차 */
  reserved: Set<string>
  /** 그 회차들의 공개 독해 문항(판단 도구 대상 포함 — 거르는 것은 쓰는 쪽) */
  items: { id: string; exam_id: string; no: number; type_id: string | null }[]
  /** 해설 · 정답 열람 원장(본인 전체 — 쪽 나눠 끝까지 읽은 것) */
  exposures: ExposureRow[]
}
const POOLS = new WeakMap<object, MapServerPool>()
export const setMapServerPool = (owner: object, pool: MapServerPool): void => { POOLS.set(owner, pool) }
export const mapServerPoolOf = (owner: object | null | undefined): MapServerPool | null => (owner ? POOLS.get(owner) ?? null : null)

export interface ExamResponseRow { session_id: string; item_no: number; is_correct: boolean | null }

const examOf = (itemRef: string) => itemRef.split('#')[0] ?? ''

/** 근거로 쓸 수 있는 시험 기록 — 실제 응시 · 입력 신뢰도 통과 · 보류 시험 아님(순수) */
export function evidenceSessions(sessions: readonly AsIsSession[], heldExams: ReadonlySet<string>): AsIsSession[] {
  return sessions.filter((s) => s.mode === 'live' && s.diagnosable && !heldExams.has(s.examId))
}

/** 두 출처를 한 목록으로(순수) — 유형 · 지문 정체를 붙이고 보류 시험 문항을 뺀다 */
export function composePastItems(input: {
  answers: readonly ItemAnswer[]
  sessions: readonly AsIsSession[]
  responses: readonly ExamResponseRow[]
  typeOf: ReadonlyMap<string, string | null>
  passageOf: Readonly<Record<string, string>>
  heldExams: ReadonlySet<string>
  /** 문항 id → 정답표 배점(없으면 배점 없이 싣는다) */
  pointsOf?: ReadonlyMap<string, number>
}): PastItemAnswer[] {
  const out: PastItemAnswer[] = []
  for (const a of input.answers) {
    if (input.heldExams.has(examOf(a.itemRef))) continue
    out.push({ itemRef: a.itemRef, typeId: input.typeOf.get(a.itemRef) ?? null, passageKey: input.passageOf[a.itemRef] ?? null, isCorrect: a.isCorrect, answeredAt: a.answeredAt, source: 'item_answer', points: input.pointsOf?.get(a.itemRef) ?? null })
  }
  const usable = new Map(evidenceSessions(input.sessions, input.heldExams).map((s) => [s.id, s]))
  for (const r of input.responses) {
    const s = usable.get(r.session_id)
    if (!s || r.item_no < 18 || typeof r.is_correct !== 'boolean') continue
    const itemRef = `${s.examId}#${r.item_no}`
    out.push({ itemRef, typeId: input.typeOf.get(itemRef) ?? null, passageKey: input.passageOf[itemRef] ?? null, isCorrect: r.is_correct, answeredAt: s.enteredAt, source: 'exam_response', points: input.pointsOf?.get(itemRef) ?? null })
  }
  return out
}

export async function loadPastItems(
  db: SupabaseClient,
  userId: string,
  sessions: readonly AsIsSession[],
  deps: { passageKeys: (refs: readonly string[]) => Promise<Record<string, string>> },
): Promise<PastItemsRead> {
  try {
    const loaded = await loadItemAnswers(db, userId)
    if (loaded.status !== 'ok') return { status: 'error' }
    const examIds = [...new Set([...sessions.map((s) => s.examId), ...loaded.answers.map((a) => examOf(a.itemRef))].filter(Boolean))]
    if (examIds.length === 0) return { status: 'ok', items: [], answers: loaded.answers }
    // Reveal Gate — 판정 실패면 입력 전부가 보류로 돌아온다(근거 0건 · 오류 아님과 구별되지 않으므로 아래에서 따로 알리지 않는다)
    const heldExams = await embargoedExamIds(examIds)
    const usable = evidenceSessions(sessions, heldExams)
    const open = examIds.filter((id) => !heldExams.has(id))
    const [responses, itemRows, keyRows] = await Promise.all([
      selectByChunks<ExamResponseRow>(usable.map((s) => s.id), 20, (chunk) => db.from('csat_dx_response').select('session_id, item_no, is_correct').in('session_id', chunk), 'csat_dx_response'),
      selectByChunks<{ exam_id: string; no: number; type_id: string | null }>(open, 30, (chunk) => db.from('csat_items').select('exam_id, no, type_id').in('exam_id', chunk), 'csat_items'),
      selectByChunks<{ exam_id: string; no: number; points: number }>(open, 20, (chunk) => db.from('csat_dx_answer_key').select('exam_id, no, points').in('exam_id', chunk), 'csat_dx_answer_key'),
    ])
    const pointsOf = new Map(keyRows.map((k) => [`${k.exam_id}#${k.no}`, k.points]))
    const typeOf = new Map(itemRows.map((i) => [`${i.exam_id}#${i.no}`, i.type_id]))
    const draft = composePastItems({ answers: loaded.answers, sessions, responses, typeOf, passageOf: {}, heldExams, pointsOf })
    const passageOf = await deps.passageKeys([...new Set(draft.map((d) => d.itemRef))])
    return { status: 'ok', items: draft.map((d) => ({ ...d, passageKey: passageOf[d.itemRef] ?? null })), answers: loaded.answers }
  } catch (e) {
    console.error('[csat-map past items]', e)
    return { status: 'error' }
  }
}

const EXPOSURE_PAGE = 1000
const EXPOSURE_MAX_PAGES = 20

/**
 * 해설 · 정답 열람 원장을 **끝까지** 읽는다(서버 클라이언트 + 확인된 userId). API 는 한 번에 1,000행까지만 돌려주므로 쪽을 나눠 읽는다 —
 * 한 번만 읽으면 1,000행 넘는 학습자는 잘린 원장으로 「안 본 문항」을 고르게 된다(2026-11-14 화면 확인: 시험 답안을 넣은 계정 1,012행).
 * 표가 없으면 빈 원장. 그 밖의 오류 · 모양이 어긋난 행 · 상한 초과는 null(일부만 읽은 원장을 근거로 쓰지 않는다).
 */
export async function loadExposureRows(db: SupabaseClient, userId: string): Promise<ExposureRow[] | null> {
  const rows: ExposureRow[] = []
  // 고유 키(id) 커서 — 뒤 쪽이 앞 쪽을 다시 훑는 OFFSET 페이징을 쓰지 않는다(offset-paging-budget)
  let cursor: number | null = null
  for (let page = 0; page < EXPOSURE_MAX_PAGES; page++) {
    const q = db.from('learning_exposures')
      .select('id, item_ref, kind, source, received_at, clock_suspect, analysis_version')
      .eq('user_id', userId).order('id', { ascending: true }).limit(EXPOSURE_PAGE)
    const res: { data: unknown; error: { code?: string } | null } = await (cursor === null ? q : q.gt('id', cursor))
    const { data, error } = res
    if (error) return ['42P01', 'PGRST205'].includes(error.code ?? '') ? [] : null
    if (!Array.isArray(data)) return null
    for (const r of data as Record<string, unknown>[]) {
      if (typeof r.item_ref !== 'string' || (r.kind !== 'answer_direct' && r.kind !== 'decisive_hint') || typeof r.received_at !== 'string') return null
      rows.push({ itemRef: r.item_ref, kind: r.kind, source: String(r.source), receivedAt: r.received_at, clockSuspect: r.clock_suspect === true, analysisVersion: typeof r.analysis_version === 'number' ? r.analysis_version : null })
    }
    if (data.length < EXPOSURE_PAGE) return rows
    const last: number = Number((data.at(-1) as Record<string, unknown>).id)
    if (!Number.isFinite(last)) return null
    cursor = last
  }
  return null
}

/**
 * 항목별 「다음 행동」으로 내밀 안 본 기출 문항 — 평가원 · 공개 · 판단 먼저 대상만. 보류 시험과 재평가용 최근 회차는 뺀다.
 * 이미 본 문항 = 기출 풀이 근거에 든 문항(푼 문항 · 시험지로 푼 문항) + 해설을 연 문항 + 응시한 회차의 문항.
 * 조회 실패는 빈 목록이 아니라 null — 호출자가 「다음 행동 없음」과 구별한다.
 */
export async function loadPastItemTargets(db: SupabaseClient, userId: string, sessions: readonly AsIsSession[], pastItems: readonly PastItemAnswer[]): Promise<{ targets: Record<string, PastItemTarget[]>; pool: Omit<MapServerPool, 'answers'> } | null> {
  try {
    const exams = await selectSmall<{ id: string; label: string; exam_year: number | null; month: number | null }>(() => db.from('csat_exams').select('id, label, exam_year, month').eq('organizer', 'kice'), 'csat_exams')
    const held = await embargoedExamIds(exams.map((e) => e.id))
    const open = exams.filter((e) => !held.has(e.id) && judgeFirstInScope(e.id))
    const heldAt = new Map(open.map((e) => [e.id, (e.exam_year ?? 0) * 100 + (e.month ?? 0)]))
    const labelOf = new Map(open.map((e) => [e.id, e.label]))
    const reserved = new Set([...open].sort((a, b) => (heldAt.get(b.id) ?? 0) - (heldAt.get(a.id) ?? 0) || a.id.localeCompare(b.id)).slice(0, RESERVED_RECENT_EXAMS).map((e) => e.id))
    const [items, exposures] = await Promise.all([
      // 집합: organizer = kice 인 회차(open)의 문항만 — 학습자 뷰가 함께 주는 발행 학평은 들어오지 않는다
      selectByChunks<{ id: string; exam_id: string; no: number; type_id: string | null }>(open.map((e) => e.id), 20, (chunk) => /* organizer = kice 회차만 */ db.from('csat_items_public').select('id, exam_id, no, type_id').eq('in_scope', true).gte('no', 18).in('exam_id', chunk), 'csat_items_public'),
      loadExposureRows(db, userId),
    ])
    if (exposures === null) return null
    const taken = new Set(sessions.map((s) => s.examId))
    const seen = new Set<string>([...pastItems.map((p) => p.itemRef), ...exposures.map((e) => e.itemRef), ...items.filter((i) => taken.has(i.exam_id)).map((i) => i.id)])
    const targets = unseenTargetsByTask(
      items.filter((i) => !judgmentToolInScope(i.type_id, i.id)).map((i) => ({ itemRef: i.id, examId: i.exam_id, typeId: i.type_id, held: heldAt.get(i.exam_id) ?? 0, label: `${labelOf.get(i.exam_id) ?? i.exam_id} ${i.no}번` })),
      seen,
      reserved,
    )
    return { targets, pool: { exams: open.map((e) => ({ id: e.id, label: e.label, held: heldAt.get(e.id) ?? 0 })), reserved, items, exposures } }
  } catch (e) {
    console.error('[csat-map past item targets]', e)
    return null
  }
}
