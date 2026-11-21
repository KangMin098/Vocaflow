// apps/web/src/lib/csat/map/v5/stall.ts
//
// 전망 중간 신호(S52 · NEXT_B 3) — 「채울 칸이 두 주기째 줄지 않음」. 순수 함수 · 스위치 CSAT_MAP_OUTLOOK_STALL=1 일 때만 compose 가 부른다(기본 꺼짐).
// 전망 규칙은 마지막 바퀴까지 「순조」 였다가 바로 「위험」 이 되곤 했다(긴 평가 고리). 그 사이에 「손볼 때」 의 사실 하나를 더한다 — 칸 상태 · 계획 · 판정은 그대로.
//
// 조건(모두 서야 말한다 — 하나라도 모자라면 null: 가짜 경고를 만들지 않는다)
//   1. 계획을 저장했다(planAsOf). 두 주기는 **가장 최근 응답지(b2)** 에서 14일씩 거슬러 잡는다(b0 = b2 − 28일 · b1 = b2 − 14일) — 「지금」 이 아니라
//      응답지에 묶으므로 새 응답지 없이 다시 열거나 날이 지나도 같은 값이다(재조회 · 시간 흐름이 경고를 만들거나 지우지 않는다). b0 이 계획을 세운 날 0시(UTC)보다 앞이면 이력 부족.
//      (S52 모의: 계획 날짜에서 14일씩 센 경계는 마지막 응답지를 한 주기 늦게 반영해 경고가 평균 한 바퀴 늦고 대부분 이미 「손볼 때」 일 때 섰다 — _f/B_DECISIONS_FOR_USER.md)
//   2. 두 주기 각각에 새 응답지가 한 장 이상 — 응답지가 없으면 칸이 줄 수 없다(그 경우는 관리 고리의 「점검 기다림 · 오래 쉼」 · S-2 가 말한다).
//   3. 채울 칸 수(그때까지의 응답지로 다시 센 gap.order 길이) c0 ≤ c1 ≤ c2 이고 c2 > 0 — 한 번이라도 줄었으면 말하지 않는다.
//   4. b2 까지의 점수 기록 가운데 최근 두 장이 모두 목표 등급 아래 — 한 장이라도 목표 이상이면 말하지 않는다(긴 평가 고리: 이미 목표에 닿은 학습자에게 뜨는 경고를 줄인다).

import type { Grade } from './definition'

export const STALL_CYCLE_DAYS = 14
const DAY = 86_400_000

export interface Stall {
  /** 주기 경계 b0 · b1 · b2(ISO) 의 채울 칸 수 */
  counts: [number, number, number]
  /** 첫 주기의 시작(b0 · 날짜) · 둘째 주기의 끝(b2 = 가장 최근 응답지 · 날짜) */
  since: string
  until: string
}

export interface StallInput {
  planAsOf: string | null
  asOf: string
  /** 이 기준의 응답지 시각 */
  sheetTimes: readonly string[]
  /** 점수 기록(응답지 · 점수만) — 등급이 없는 것은 세지 않는다 */
  scores: readonly { takenAt: string; grade: Grade | null }[]
  targetGrade: Grade
  /** 그 시각까지의 기록으로 다시 센 채울 칸 수 */
  countAt: (at: string) => number
}

export function stallOf(o: StallInput): Stall | null {
  if (!o.planAsOf) return null
  const anchor = Date.parse(`${o.planAsOf.slice(0, 10)}T00:00:00.000Z`)
  const now = Date.parse(o.asOf)
  if (!Number.isFinite(anchor) || !Number.isFinite(now)) return null
  const last = Math.max(...o.sheetTimes.map((x) => Date.parse(x)).filter((x) => Number.isFinite(x) && x <= now))
  if (!Number.isFinite(last)) return null
  const b = [last - 2 * STALL_CYCLE_DAYS * DAY, last - STALL_CYCLE_DAYS * DAY, last]
  if (b[0] < anchor) return null
  const t = (ms: number) => new Date(ms).toISOString()
  const inCycle = (from: number, to: number) => o.sheetTimes.some((s) => { const x = Date.parse(s); return x > from && x <= to })
  if (!inCycle(b[0], b[1]) || !inCycle(b[1], b[2])) return null
  const graded = o.scores.filter((s) => s.grade !== null && Date.parse(s.takenAt) <= b[2]).sort((x, y) => Date.parse(x.takenAt) - Date.parse(y.takenAt))
  const lastTwo = graded.slice(-2)
  if (lastTwo.length < 2 || lastTwo.some((s) => (s.grade as number) <= o.targetGrade)) return null
  const counts = b.map((ms) => o.countAt(t(ms))) as [number, number, number]
  if (counts[2] === 0 || counts[1] < counts[0] || counts[2] < counts[1]) return null
  return { counts, since: t(b[0]).slice(0, 10), until: t(b[2]).slice(0, 10) }
}

/** 화면의 말(관리 고리 한 줄) — 사실만: 두 주기 · 칸 수 · 최근 두 장 */
export const stallSays = (s: Stall) => `채울 칸이 두 주기째 줄지 않았어요(${s.since} ~ ${s.until} · ${s.counts.join(' → ')}칸) — 그동안 응답지를 넣었고 최근 두 장 모두 목표 등급 아래예요. 방법이나 분량을 손볼 때예요`
export const STALL_LEVERS = ['방법 바꾸기', '난도 낮추기', '계획 다시 세우기(분량 줄이기)'] as const
