// apps/web/src/lib/csat/map/today-load.ts
//
// `/csat` 첫 화면 「오늘 할 일」의 서버 조회 — 기출 풀이 기록 · 해설 열람 원장 · 평가원 공개 문항 목록을 읽어 today.ts 에 넘긴다.
//   · 시험 기록도 기출 풀이도 없는 학습자에게는 **시작 묶음**(diagnosis/starter-set · 평가원 6~8문항)을 낸다.
//   · 문항 후보는 「판단 먼저」 화면이 받는 평가원 공개 문항만(attempts/entry judgeFirstInScope · 판단 도구 대상 문항 제외).
//     학력평가는 권리 결정 전이라 넣지 않는다.
//   · 보류 시험(embargo)의 문항은 후보에서 뺀다. 최근 RESERVED_EXAMS 회차는 재평가용으로 남겨 두고 내밀지 않는다.
//   · 재확인 · 적용 문항은 트랙 A 의 pickApplyCandidate(같은 유형 · 비슷한 정답률 구간 · 다른 지문)로 고른다.
//     검수된 비교 쌍은 문항 화면(A)이 대조 직후에 권한다 — 여기서는 유형 후보만 쓴다.
//   · 재평가 안내: 남겨 둔 회차 가운데 아직 손대지 않은 것 하나를 알려 준다(changes.pickReassessExam). 문제지는 싣지 않는다 — 답안 입력으로만 잇는다.
//   · 틀린 문항의 먼저 볼 순서 = 목표 기준 「맞혀야 했던 문항」 먼저, 그 안에서 응시자 정답률 높은 순(시험 요약과 같은 규칙).
//   · 응시자 정답률은 고르고 정렬하는 데만 쓰고 반환값에 싣지 않는다(공통 계약 §6).
// 조회 실패는 error 로 알린다 — 「할 일 없음」으로 바꾸지 않는다.

import { effectiveVLevel } from '@/lib/learner/v-level-diagnosed'
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { embargoedExamIds } from '@/lib/csat/embargo-gate'
import { judgmentToolInScope } from '@/lib/csat/judgment/pilot'

import { pickApplyCandidate, rateBand } from '../attempts/apply-candidate'
import { judgeFirstInScope } from '../attempts/entry'
import { loadItemAnswers } from '../attempts/item-answer'
import type { ExposureRow } from '../bridge/exposure-consumer'
import { selectByChunks, selectSmall } from '../diagnosis/fetch'
import { pickStarterSet, type StarterCandidate } from '../diagnosis/starter-set'
import { toItemSlug } from '../item-slug'
import { vocabLoadOf, vocabVerdict } from '../vocab-load'

import { pickReassessExam } from './changes'
import type { MapPageData } from './load'
import { splitMust, type RefItem } from './target'
import { goalGapOf, todayList, type GoalGap, type TodayEntry, type TodayKind, type TodayStep } from './today'
import { composeV4 } from './v4/compose'
import { taskOf } from './v4/definition'
import { RESERVED_RECENT_EXAMS } from './v4/past-item-evidence'
import { mapServerPoolOf } from './v4/past-item-load'
import { ranksOf } from './v62/rank'
import { learnerLabel } from './v62/wording'

/** 재평가용으로 남겨 둘 최근 평가원 회차 수 — 시작 묶음 · 재확인 · 적용에 쓰지 않는다 */
export const RESERVED_EXAMS = RESERVED_RECENT_EXAMS

export interface TodayRow {
  kind: TodayKind
  href: string
  /** 여는 문항(또는 학습 항목)의 이름 — 「2024학년도 수능 31번」 */
  title: string
  /** 유형 이름 · 단계 이름 등 한 줄 보조 */
  sub: string | null
  /** 여는 문항의 지문이 학습자 어휘 수준에서 「어휘부터」인가(lib/csat/vocab-load · 수준을 모르면 생략) — 안내일 뿐 순서 · 판정에 쓰지 않는다 */
  vocabFirst?: boolean
}

export type CsatToday =
  | { status: 'error' }
  | { status: 'held' }
  | {
      status: 'ok'
      /** 시험 기록 · 기출 풀이가 모두 없을 때만 */
      starter: { items: { href: string; title: string; sub: string | null }[]; short: boolean } | null
      rows: TodayRow[]
      counts: Record<TodayKind, number>
      waiting: { review: number; apply: number }
      nextReviewAt: string | null
      /** 목표와 남은 점수(지도를 읽었을 때만) */
      goalGap: GoalGap | null
      /** 재평가용으로 남겨 둔, 아직 손대지 않은 회차 하나(시험 기록이 있을 때만 · 없으면 null) */
      reassess: { examId: string; label: string } | null
    }

interface ItemRow { id: string; exam_id: string; no: number; type_id: string | null }
interface ExamRow { id: string; label: string; exam_year: number | null; month: number | null }

/**
 * 틀린 문항의 먼저 볼 순서(순수) — 회차마다 목표 기준 「맞혀야 했던 문항」(splitMust · 정답표 45문항 · 100점일 때만)을 앞에,
 * 그 안에서 응시자 정답률 높은 순. 정답률이 없는 문항은 뒤. 반환값은 순번뿐이다.
 */
export function wrongPriority(
  wrongRefs: readonly string[],
  rate: ReadonlyMap<string, number>,
  keysByExam: Readonly<Record<string, readonly { no: number; points: number }[]>>,
  goal: number | null,
): Record<string, number> {
  const must = new Set<string>()
  if (goal !== null) {
    for (const exam of new Set(wrongRefs.map((r) => r.split('#')[0]))) {
      const keys = keysByExam[exam] ?? []
      if (keys.length !== 45 || keys.reduce((s, k) => s + k.points, 0) !== 100) continue
      const ref: RefItem[] = keys.map((k) => ({ examId: exam, no: k.no, points: k.points, errorRate: rate.has(`${exam}#${k.no}`) ? 1 - (rate.get(`${exam}#${k.no}`) as number) : null }))
      for (const key of splitMust(ref, goal).must) must.add(key)
    }
  }
  const ranked = [...new Set(wrongRefs)].sort((a, b) => {
    const ra = rate.get(a)
    const rb = rate.get(b)
    return (must.has(a) ? 0 : 1) - (must.has(b) ? 0 : 1)
      || (ra === undefined ? 1 : 0) - (rb === undefined ? 1 : 0)
      || (rb ?? 0) - (ra ?? 0)
      || a.localeCompare(b)
  })
  return Object.fromEntries(ranked.map((r, i) => [r, i]))
}

export async function loadCsatToday(
  db: SupabaseClient,
  userId: string,
  map: MapPageData | null,
  now: Date,
  deps: { exposures: () => Promise<ExposureRow[] | null>; typeNames: () => Promise<Record<string, string>> },
): Promise<CsatToday> {
  if (map?.heldGate === 'held' || map?.heldGate === 'failed') return { status: 'held' }
  try {
    // 지도 조회가 같은 요청에서 이미 읽은 것(기출 풀이 · 평가원 회차 · 공개 문항 · 보류 판정)이 있으면 다시 읽지 않는다
    const pool = mapServerPoolOf(map)
    const [loaded, exposures, exams, typeNames] = await Promise.all([
      pool ? Promise.resolve({ status: 'ok' as const, answers: pool.answers }) : loadItemAnswers(db, userId),
      pool ? Promise.resolve<ExposureRow[] | null>(pool.exposures) : deps.exposures(),
      pool ? Promise.resolve<ExamRow[]>([]) : selectSmall<ExamRow>(() => db.from('csat_exams').select('id, label, exam_year, month').eq('organizer', 'kice'), 'csat_exams'),
      deps.typeNames(),
    ])
    if (loaded.status !== 'ok' || exposures === null) return { status: 'error' }
    let heldAt: Map<string, number>
    let labelOf: Map<string, string>
    let reserved: Set<string>
    if (pool) {
      heldAt = new Map(pool.exams.map((e) => [e.id, e.held]))
      labelOf = new Map(pool.exams.map((e) => [e.id, e.label]))
      reserved = pool.reserved
    } else {
      // Reveal Gate — 보류 시험은 후보에서 뺀다(판정 실패면 전부 보류로 돌아와 후보가 비고, 아래에서 「자료 준비 중」으로 남는다)
      const held = await embargoedExamIds(exams.map((e) => e.id))
      const open = exams.filter((e) => !held.has(e.id) && judgeFirstInScope(e.id))
      heldAt = new Map(open.map((e) => [e.id, (e.exam_year ?? 0) * 100 + (e.month ?? 0)]))
      labelOf = new Map(exams.map((e) => [e.id, e.label]))
      reserved = new Set([...open].sort((a, b) => (heldAt.get(b.id) ?? 0) - (heldAt.get(a.id) ?? 0) || a.id.localeCompare(b.id)).slice(0, RESERVED_EXAMS).map((e) => e.id))
    }
    const openIds = [...heldAt.keys()]
    const [allItems, stats] = await Promise.all([
      // 집합: organizer = kice 인 회차(openIds)의 문항만 — 학습자 뷰가 함께 주는 발행 학평은 들어오지 않는다
      pool ? Promise.resolve<ItemRow[]>(pool.items) : selectByChunks<ItemRow>(openIds, 20, (chunk) => /* organizer = kice 회차만 */ db.from('csat_items_public').select('id, exam_id, no, type_id').eq('in_scope', true).gte('no', 18).in('exam_id', chunk), 'csat_items_public'),
      selectByChunks<{ exam_id: string; no: number; correct_rate: number | string | null }>(openIds, 20, (chunk) => db.from('csat_item_response_stats').select('exam_id, no, correct_rate').eq('verified', true).gte('no', 18).in('exam_id', chunk), 'csat_item_response_stats'),
    ])
    const typeOf = new Map(allItems.map((i) => [i.id, i.type_id]))
    // 「판단 먼저」 화면이 받는 문항만 내민다(판단 도구 대상 문항은 다른 화면이 연다)
    const items = allItems.filter((i) => !judgmentToolInScope(i.type_id, i.id))
    const rate = new Map<string, number>()
    for (const s of stats) {
      const r = s.correct_rate === null ? NaN : Number(s.correct_rate)
      if (Number.isFinite(r) && r >= 0 && r <= 1) rate.set(`${s.exam_id}#${s.no}`, r)
    }

    const answers = loaded.answers
    const sessions = map?.v4?.sessions ?? []
    const takenExams = new Set(sessions.map((s) => s.examId))
    // 이미 본 문항 — 푼 문항 · 해설을 연 문항 · 시험지로 푼 회차의 문항
    const seen = new Set<string>([...answers.map((a) => a.itemRef), ...exposures.map((e) => e.itemRef), ...allItems.filter((i) => takenExams.has(i.exam_id)).map((i) => i.id)])
    const title = (ref: string) => { const [exam, no] = ref.split('#'); return `${labelOf.get(exam) ?? exam} ${no}번` }
    const typeName = (ref: string) => { const t = typeOf.get(ref); return t ? typeNames[t] ?? null : null }

    let steps: TodayStep[] = []
    if (map?.model.goalSet) {
      try {
        const view = composeV4(map, { score: map.model.goal, set: true })
        if (view) steps = ranksOf(view).actionRank.map((a) => ({ task: a.task, href: a.href, label: a.label }))
      } catch (e) {
        console.error('[csat-today steps]', e)
      }
    }

    // 재확인 · 적용 문항 — 같은 유형 · 비슷한 정답률 구간 · 다른 지문(A 의 규칙). 최근 회차부터, 남겨 둘 회차는 뺀다
    const byType = new Map<string, { id: string; band: ReturnType<typeof rateBand> }[]>()
    for (const i of [...items].sort((a, b) => (heldAt.get(b.exam_id) ?? 0) - (heldAt.get(a.exam_id) ?? 0) || a.id.localeCompare(b.id))) {
      if (!i.type_id || reserved.has(i.exam_id)) continue
      byType.set(i.type_id, [...(byType.get(i.type_id) ?? []), { id: i.id, band: rateBand(rate.get(i.id)) }])
    }
    const given = new Set<string>()
    const unseenFor = (src: string): string | null => {
      const type = typeOf.get(src)
      if (!type) return null
      const pick = pickApplyCandidate({ current: { id: src, band: rateBand(rate.get(src)) }, pairs: [], siblings: byType.get(type) ?? [], seen: new Set([...seen, ...given]), held: new Set(), eligible: () => true })
      if (!pick) return null
      given.add(pick.id)
      return pick.id
    }

    // 틀린 문항의 먼저 볼 순서 — 정답표는 틀린 문항이 있는 회차만 읽는다
    const wrongRefs = answers.filter((a) => a.phase === 'practice' && !a.isCorrect).map((a) => a.itemRef)
    const wrongExams = [...new Set(wrongRefs.map((r) => r.split('#')[0]))]
    const keyRows = wrongExams.length ? await selectByChunks<{ exam_id: string; no: number; points: number }>(wrongExams, 20, (chunk) => db.from('csat_dx_answer_key').select('exam_id, no, points').in('exam_id', chunk), 'csat_dx_answer_key') : []
    const keysByExam: Record<string, { no: number; points: number }[]> = {}
    for (const k of keyRows) (keysByExam[k.exam_id] ??= []).push({ no: k.no, points: k.points })
    const priority = wrongPriority(wrongRefs, rate, keysByExam, map?.model.goalSet ? map.model.goal : null)

    const list = todayList({ now, answers, exposures, priority, unseenFor, steps })
    // 학습자 어휘 수준(진단값) — 「이 지문은 어휘부터」 안내에만 쓴다. 못 읽으면 안내를 생략한다(할 일은 그대로)
    let vLevel: number | null = null
    try {
      const profile = await db.from('user_profiles').select('current_v_level, v_level_diagnosed_at').eq('user_id', userId).maybeSingle()
      vLevel = profile.error ? null : effectiveVLevel(profile.data as { current_v_level?: number | null; v_level_diagnosed_at?: string | null } | null)
    } catch {
      vLevel = null
    }
    const vocabFirst = (ref: string) => vocabVerdict(vocabLoadOf(ref), vLevel).state === 'vocab_first'
    const rowOf = (e: TodayEntry): TodayRow => e.kind === 'step'
      // 단계 이름은 기존 계획(v4/plan — 수정 금지)이 준 말이라 여기서 학습자 말로만 바꿔 보인다
      ? { kind: e.kind, href: e.href, title: taskOf(e.task as string).name, sub: e.label ? learnerLabel(e.label) : null }
      : { kind: e.kind, href: e.href, title: title(e.targetRef ?? (e.itemRef as string)), sub: typeName(e.itemRef as string), ...(vocabFirst(e.targetRef ?? (e.itemRef as string)) ? { vocabFirst: true } : {}) }

    let starter: Extract<CsatToday, { status: 'ok' }>['starter'] = null
    // 시작 묶음은 정말 처음일 때만 — 시험 기록 · 기출 풀이 · 확인 과제 풀이가 모두 없을 때(확인 과제를 풀던 학습자에게 다시 「처음」을 내밀지 않는다)
    if (sessions.length === 0 && answers.length === 0 && (map?.findAttempts?.length ?? 0) === 0) {
      const candidates: StarterCandidate[] = items.flatMap((i) => (i.type_id && rate.has(i.id) ? [{ itemRef: i.id, examId: i.exam_id, no: i.no, typeId: i.type_id, held: heldAt.get(i.exam_id) ?? 0, correctRate: rate.get(i.id) as number }] : []))
      const set = pickStarterSet(candidates, { reservedExamIds: reserved, seenItemRefs: seen })
      starter = { items: set.items.map((x) => ({ href: `/csat/item/${toItemSlug(x.itemRef)}`, title: title(x.itemRef), sub: typeNames[x.typeId] ?? null })), short: set.short }
    }
    // 재평가 안내 — 시험 기록이 있는 학습자에게, 남겨 둔 회차 가운데 풀지도 열어 보지도 않은 것 하나(오래된 것부터)
    const picked = sessions.length > 0 ? pickReassessExam([...reserved].map((id) => ({ id, label: labelOf.get(id) ?? id, held: heldAt.get(id) ?? 0 })), takenExams, [...answers.map((a) => a.itemRef), ...exposures.map((e) => e.itemRef)]) : null
    const reassess = picked ? { examId: picked.id, label: picked.label } : null
    return { status: 'ok', reassess, starter, rows: list.entries.map(rowOf), counts: list.counts, waiting: list.waiting, nextReviewAt: list.nextReviewAt, goalGap: map ? goalGapOf(map.model.goalSet, map.model.goal, sessions) : null }
  } catch (e) {
    console.error('[csat-today]', e)
    return { status: 'error' }
  }
}
