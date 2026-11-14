// apps/web/src/lib/csat/map/today-load.ts
//
// `/csat` 첫 화면 「오늘 할 일」의 서버 조회 — 기출 풀이 기록 · 해설 열람 원장 · 평가원 공개 문항 목록을 읽어 today.ts 에 넘긴다.
//   · 시험 기록도 기출 풀이도 없는 학습자에게는 **시작 묶음**(diagnosis/starter-set · 평가원 6~8문항)을 낸다.
//   · 문항 후보는 평가원 공개 문항만(판단 먼저 화면이 여는 범위 — attempts/entry judgeFirstInScope). 학력평가는 권리 결정 전이라 넣지 않는다.
//   · 보류 시험(embargo)의 문항은 후보에서 뺀다. 최근 RESERVED_EXAMS 회차는 재평가용으로 남겨 두고 내밀지 않는다.
//   · 응시자 정답률은 시작 묶음을 고르는 데만 쓰고 반환값에 싣지 않는다(공통 계약 §6).
// 조회 실패는 error 로 알린다 — 「할 일 없음」으로 바꾸지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { embargoedExamIds } from '@/lib/csat/embargo-gate'

import { loadItemAnswers } from '../attempts/item-answer'
import type { ExposureRow } from '../bridge/exposure-consumer'
import { selectByChunks, selectSmall } from '../diagnosis/fetch'
import { pickStarterSet, type StarterCandidate } from '../diagnosis/starter-set'
import { toItemSlug } from '../item-slug'

import type { MapPageData } from './load'
import { todayList, unseenPicker, type TodayEntry, type TodayKind, type TodayStep } from './today'
import { composeV4 } from './v4/compose'
import { taskOf } from './v4/definition'
import { ranksOf } from './v62/rank'

/** 재평가용으로 남겨 둘 최근 평가원 회차 수 — 시작 묶음 · 재확인 · 적용에 쓰지 않는다 */
export const RESERVED_EXAMS = 2

export interface TodayRow {
  kind: TodayKind
  href: string
  /** 여는 문항(또는 학습 항목)의 이름 — 「2024학년도 수능 31번」 */
  title: string
  /** 유형 이름 · 단계 이름 등 한 줄 보조 */
  sub: string | null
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
    }

interface ItemRow { id: string; exam_id: string; no: number; type_id: string | null }
interface ExamRow { id: string; label: string; exam_year: number | null; month: number | null }

export async function loadCsatToday(
  db: SupabaseClient,
  userId: string,
  map: MapPageData | null,
  now: Date,
  deps: { exposures: () => Promise<ExposureRow[] | null>; typeNames: () => Promise<Record<string, string>> },
): Promise<CsatToday> {
  if (map?.heldGate === 'held' || map?.heldGate === 'failed') return { status: 'held' }
  try {
    const [loaded, exposures, exams, typeNames] = await Promise.all([
      loadItemAnswers(db, userId),
      deps.exposures(),
      selectSmall<ExamRow>(() => db.from('csat_exams').select('id, label, exam_year, month').eq('organizer', 'kice'), 'csat_exams'),
      deps.typeNames(),
    ])
    if (loaded.status !== 'ok' || exposures === null) return { status: 'error' }
    // Reveal Gate — 보류 시험은 후보에서 뺀다(판정 실패면 전부 보류로 돌아와 후보가 비고, 아래에서 「자료 준비 중」으로 남는다)
    const held = await embargoedExamIds(exams.map((e) => e.id))
    const open = exams.filter((e) => !held.has(e.id))
    const heldAt = new Map(open.map((e) => [e.id, (e.exam_year ?? 0) * 100 + (e.month ?? 0)]))
    const labelOf = new Map(exams.map((e) => [e.id, e.label]))
    const reserved = new Set([...open].sort((a, b) => (heldAt.get(b.id) ?? 0) - (heldAt.get(a.id) ?? 0) || a.id.localeCompare(b.id)).slice(0, RESERVED_EXAMS).map((e) => e.id))
    const items = await selectByChunks<ItemRow>(open.map((e) => e.id), 20, (chunk) => db.from('csat_items_public').select('id, exam_id, no, type_id').eq('in_scope', true).gte('no', 18).in('exam_id', chunk), 'csat_items_public')
    const typeOf = new Map(items.map((i) => [i.id, i.type_id]))

    const answers = loaded.answers
    const sessions = map?.v4?.sessions ?? []
    const takenExams = new Set(sessions.map((s) => s.examId))
    // 이미 본 문항 — 푼 문항 · 해설을 연 문항 · 시험지로 푼 회차의 문항
    const seen = new Set<string>([...answers.map((a) => a.itemRef), ...exposures.map((e) => e.itemRef), ...items.filter((i) => takenExams.has(i.exam_id)).map((i) => i.id)])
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

    const list = todayList({
      now,
      answers,
      exposures,
      unseenFor: unseenPicker(items.map((i) => ({ itemRef: i.id, typeId: i.type_id, passageKey: null, held: heldAt.get(i.exam_id) ?? 0 })), { typeOf: (r) => typeOf.get(r) ?? null, passageOf: () => null, seen, reservedExamIds: reserved }),
      steps,
    })
    const rowOf = (e: TodayEntry): TodayRow => e.kind === 'step'
      ? { kind: e.kind, href: e.href, title: taskOf(e.task as string).name, sub: e.label ?? null }
      : { kind: e.kind, href: e.href, title: title(e.targetRef ?? (e.itemRef as string)), sub: typeName(e.itemRef as string) }

    let starter: Extract<CsatToday, { status: 'ok' }>['starter'] = null
    if (sessions.length === 0 && answers.length === 0) {
      const usable = open.filter((e) => !reserved.has(e.id)).map((e) => e.id)
      const stats = await selectByChunks<{ exam_id: string; no: number; correct_rate: number | string | null }>(usable, 20, (chunk) => db.from('csat_item_response_stats').select('exam_id, no, correct_rate').eq('verified', true).gte('no', 18).in('exam_id', chunk), 'csat_item_response_stats')
      const rate = new Map(stats.map((s) => [`${s.exam_id}#${s.no}`, Number(s.correct_rate)]))
      const candidates: StarterCandidate[] = items.flatMap((i) => (i.type_id && rate.has(i.id) ? [{ itemRef: i.id, examId: i.exam_id, no: i.no, typeId: i.type_id, held: heldAt.get(i.exam_id) ?? 0, correctRate: rate.get(i.id) as number }] : []))
      const set = pickStarterSet(candidates, { reservedExamIds: reserved, seenItemRefs: seen })
      starter = { items: set.items.map((x) => ({ href: `/csat/item/${toItemSlug(x.itemRef)}`, title: title(x.itemRef), sub: typeNames[x.typeId] ?? null })), short: set.short }
    }
    return { status: 'ok', starter, rows: list.entries.map(rowOf), counts: list.counts, waiting: list.waiting, nextReviewAt: list.nextReviewAt }
  } catch (e) {
    console.error('[csat-today]', e)
    return { status: 'error' }
  }
}
