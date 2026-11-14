// apps/web/src/lib/csat/map/today.ts
//
// 오늘 할 일 — 기출 풀이 상태와 지도의 실행 순서를 한 줄로 세운다(순수 · 시각 주입 · 설계 B1 §3-4).
//   ① 재확인 기한이 된 문항  ② 틀렸고 아직 대조하지 않은 문항  ③ 대조는 했고 다른 글에 적용할 차례인 문항
//   ④ 확정된 항목의 기존 단계(바로잡기 → 적용 → 다시 확인 — v62/rank 의 실행 순서 그대로)
// 양은 실제로 열 수 있는 것만 센다. 열 문항이 없는 일(안 본 같은 유형 문항이 없음)은 목록에 넣지 않고 수만 남긴다.
// 총 학습량 · 점수 예측은 만들지 않는다. 화면 이동 · 클릭 수를 읽지 않는다.

import type { ExposureRow } from '../bridge/exposure-consumer'
import { itemStateOf, nextReviewAt, type ItemAnswer } from '../attempts/item-answer'
import { toItemSlug } from '../item-slug'

/** 목표와 남은 점수 — 사실만(목표 점수 · 가장 최근 실제 응시의 원점수 · 그 차이). 예측이 아니다 */
export interface GoalGap {
  goalSet: boolean
  goal: number
  /** 가장 최근 실제 응시 기록(원점수가 있는 것). 없으면 null */
  latest: { label: string; takenAt: string; raw: number } | null
  /** 목표 − 최근 원점수(0 미만이면 0). 목표나 기록이 없으면 null */
  remaining: number | null
}
export function goalGapOf(goalSet: boolean, goal: number, sessions: readonly { examLabel: string; takenAt: string; enteredAt: string; raw: number | null; mode?: string | null; diagnosable?: boolean }[]): GoalGap {
  // 입력 확인이 필요한 기록(입력 신뢰도 미달)은 뺀다 — 지도 머리의 「최근 n점」과 같은 기록을 본다(2026-11-14 6차 화면 확인: 13점 기록이 남은 점수를 5 → 72 로 바꿨다)
  const latest = sessions
    .filter((s) => s.raw !== null && s.mode !== 'retake' && s.diagnosable !== false)
    .sort((a, b) => b.takenAt.localeCompare(a.takenAt) || b.enteredAt.localeCompare(a.enteredAt))[0] ?? null
  return {
    goalSet,
    goal,
    latest: latest ? { label: latest.examLabel, takenAt: latest.takenAt, raw: latest.raw as number } : null,
    remaining: goalSet && latest ? Math.max(0, goal - (latest.raw as number)) : null,
  }
}

export type TodayKind = 'review' | 'contrast' | 'apply' | 'step'

export interface TodayEntry {
  kind: TodayKind
  /** 여는 주소 */
  href: string
  /** 원 문항(①②③) */
  itemRef?: string
  /** 실제로 푸는 문항 — 재확인 · 적용은 원 문항과 다른, 아직 안 본 문항 */
  targetRef?: string
  /** 학습 항목(④) */
  task?: string
  /** ④ 의 단계 이름(기존 계획이 준 말 그대로) */
  label?: string
  /** ① 재확인 예정 시각 */
  dueAt?: string
}

export interface TodayStep { task: string; href: string; label: string }

export interface TodayInput {
  now: Date
  /** loadItemAnswers 결과 전체 */
  answers: readonly ItemAnswer[]
  /** 노출 원장(해설 · 정답 열람) */
  exposures: readonly ExposureRow[]
  /** 틀린 문항의 먼저 볼 순서(작을수록 먼저 — 시험 요약의 순서). 없는 문항은 뒤 */
  priority?: Readonly<Record<string, number>>
  /** 원 문항 → 재확인 · 적용에 쓸, 아직 안 본 같은 유형 문항. 없으면 그 일은 지금 열 수 없다 */
  unseenFor: (itemRef: string) => string | null
  /** v62/rank 의 실행 순서(확정 항목의 다음 단계) */
  steps: readonly TodayStep[]
}

export interface TodayList {
  entries: TodayEntry[]
  counts: Record<TodayKind, number>
  /** 할 차례지만 열 문항이 없어 뺀 일 — 「자료 준비 중」으로 말한다 */
  waiting: { review: number; apply: number }
  /** 아직 기한이 안 된 재확인 가운데 가장 이른 시각(없으면 null) */
  nextReviewAt: string | null
}

const phaseHref = (target: string, phase: 'transfer' | 'delayed', src: string) => `/csat/item/${toItemSlug(target)}?phase=${phase}&src=${toItemSlug(src)}`

export function todayList(input: TodayInput): TodayList {
  const t = input.now.getTime()
  const seen = input.answers.filter((a) => Number.isFinite(Date.parse(a.answeredAt)) && Date.parse(a.answeredAt) <= t)
  const originals = seen.filter((a) => a.phase === 'practice')
  const rank = (ref: string) => input.priority?.[ref] ?? Number.MAX_SAFE_INTEGER
  // 한 번에 한 문항을 한 일에만 쓴다 — 같은 안 본 문항을 재확인과 적용에 겹쳐 내밀지 않는다
  const used = new Set<string>()
  const take = (src: string): string | null => {
    const target = input.unseenFor(src)
    if (!target || target === src || used.has(target)) return null
    used.add(target)
    return target
  }

  const review: TodayEntry[] = []
  const contrast: TodayEntry[] = []
  const apply: TodayEntry[] = []
  const waiting = { review: 0, apply: 0 }
  let upcoming: string | null = null

  const due = originals
    .map((a) => ({ a, at: nextReviewAt(a.itemRef, seen) }))
    .filter((x): x is { a: ItemAnswer; at: string } => x.at !== null)
    .sort((x, y) => x.at.localeCompare(y.at) || x.a.itemRef.localeCompare(y.a.itemRef))
  const reviewing = new Set<string>()
  for (const { a, at } of due) {
    if (Date.parse(at) > t) { if (!upcoming) upcoming = at; continue }
    reviewing.add(a.itemRef)
    const target = take(a.itemRef)
    if (!target) { waiting.review += 1; continue }
    review.push({ kind: 'review', href: phaseHref(target, 'delayed', a.itemRef), itemRef: a.itemRef, targetRef: target, dueAt: at })
  }

  const byPriority = [...originals].sort((x, y) => rank(x.itemRef) - rank(y.itemRef) || x.answeredAt.localeCompare(y.answeredAt) || x.itemRef.localeCompare(y.itemRef))
  for (const a of byPriority) {
    const state = itemStateOf(a.itemRef, seen, input.exposures, input.now)
    if (state === 'wrong_uncontrasted') {
      contrast.push({ kind: 'contrast', href: `/csat/item/${toItemSlug(a.itemRef)}`, itemRef: a.itemRef })
      continue
    }
    // 재확인 차례인 문항은 ① 이 맡는다 — 같은 원 문항으로 적용을 또 내밀지 않는다
    if (state !== 'contrasted' || reviewing.has(a.itemRef)) continue
    const target = take(a.itemRef)
    if (!target) { waiting.apply += 1; continue }
    apply.push({ kind: 'apply', href: phaseHref(target, 'transfer', a.itemRef), itemRef: a.itemRef, targetRef: target })
  }

  const step: TodayEntry[] = input.steps.map((s) => ({ kind: 'step', href: s.href, task: s.task, label: s.label }))
  return {
    entries: [...review, ...contrast, ...apply, ...step],
    counts: { review: review.length, contrast: contrast.length, apply: apply.length, step: step.length },
    waiting,
    nextReviewAt: upcoming,
  }
}

/**
 * 할 차례인 일의 수만(순수) — `/hub` 의 기출 한 줄용. 재확인 · 적용에 쓸 문항이 실제로 있는지는 보지 않는다
 * (그것은 `/csat` 의 「오늘 할 일」이 문항 목록을 읽어 정한다). 학습 항목 단계(④)는 지도 계산이 필요해 여기 없다.
 */
export interface TodayHead { review: number; contrast: number; apply: number }
export function todayHeadOf(input: Pick<TodayInput, 'now' | 'answers' | 'exposures'>): TodayHead {
  const list = todayList({ ...input, unseenFor: (src) => `${src}~`, steps: [] })
  return { review: list.counts.review, contrast: list.counts.contrast, apply: list.counts.apply }
}

/**
 * 원 문항과 같은 유형의, 아직 안 본 문항 하나(순수). 후보는 호출자가 평가원 · 공개 가능 · 보류 아님으로 좁혀 준다.
 * 같은 지문을 쓰는 문항 · 재평가용으로 남겨 둘 회차는 고르지 않는다. 최근 회차부터.
 */
export interface UnseenCandidate { itemRef: string; typeId: string | null; passageKey: string | null; held: number }
export function unseenPicker(
  candidates: readonly UnseenCandidate[],
  opts: { typeOf: (itemRef: string) => string | null; passageOf: (itemRef: string) => string | null; seen: ReadonlySet<string>; reservedExamIds: ReadonlySet<string> },
): (itemRef: string) => string | null {
  const pool = candidates
    .filter((c) => c.typeId !== null && !opts.seen.has(c.itemRef) && !opts.reservedExamIds.has(c.itemRef.split('#')[0] ?? ''))
    .sort((a, b) => b.held - a.held || a.itemRef.localeCompare(b.itemRef))
  const given = new Set<string>()
  return (src) => {
    const type = opts.typeOf(src)
    if (!type) return null
    const passage = opts.passageOf(src)
    const hit = pool.find((c) => c.typeId === type && c.itemRef !== src && !given.has(c.itemRef) && (passage === null || c.passageKey !== passage))
    if (!hit) return null
    given.add(hit.itemRef)
    return hit.itemRef
  }
}
