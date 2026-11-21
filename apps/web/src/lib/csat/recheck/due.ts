// apps/web/src/lib/csat/recheck/due.ts
//
// **오늘 다시 볼 것**(B4 · 설계서 §3-4) — 서버 시도 기록(`item-answer`)만으로 계산한다(저장하지 않는다 · 순수 함수).
//   예정일: 처음 판단(practice) 뒤 틀림 1일 · 맞았으나 근거 불일치 3일 · 맞고 일치 7일(`reviewIntervalDays`).
//   재확인(delayed)을 틀렸으면 그 시각부터 다시 1일. 재확인을 맞혔으면 목록에서 빠진다.
//   시계는 주입한다(`now`). 한 유형이 연속되지 않게 섞는다.
import { reviewIntervalDays, type ItemAnswer } from '../attempts/item-answer'
import { toItemSlug } from '../item-slug'

const DAY = 86_400_000
const ms = (iso: string) => Date.parse(iso)

export interface RecheckDue {
  itemRef: string
  typeId: string
  dueAt: string
  /** 처음 판단의 결과 — 까닭 한 줄에 쓴다 */
  reason: 'wrong' | 'evidence' | 'kept'
  href: string
}

export interface RecheckMark {
  itemRef: string
  correct: boolean
  at: string
}

/** 원 문항 하나의 재확인 예정 — 없으면 null(시도 없음 · 이미 재확인 맞힘) */
export function recheckDueOf(itemRef: string, attempts: readonly ItemAnswer[]): { dueAt: number; reason: RecheckDue['reason'] } | null {
  const own = attempts.find((a) => a.itemRef === itemRef && a.phase === 'practice')
  if (!own || !Number.isFinite(ms(own.answeredAt))) return null
  const rechecks = attempts.filter((a) => a.src === itemRef && a.phase === 'delayed' && Number.isFinite(ms(a.answeredAt)))
  if (rechecks.some((a) => a.isCorrect)) return null
  const reason: RecheckDue['reason'] = !own.isCorrect ? 'wrong' : own.evidenceMatch === true ? 'kept' : 'evidence'
  const lastMiss = rechecks.reduce((m, a) => Math.max(m, ms(a.answeredAt)), -Infinity)
  if (lastMiss > -Infinity) return { dueAt: lastMiss + DAY, reason }
  return { dueAt: ms(own.answeredAt) + reviewIntervalDays(own) * DAY, reason }
}

/** 한 유형이 이어지지 않게 섞는다 — 남은 수가 가장 많은 유형을 앞 유형과 다르게 고른다(같으면 원래 순서). 불가능할 때만 잇는다 */
export function interleaveByType<T extends { typeId: string }>(xs: readonly T[]): T[] {
  const queues = new Map<string, T[]>()
  for (const x of xs) queues.set(x.typeId, [...(queues.get(x.typeId) ?? []), x])
  const order = [...queues.keys()]
  const out: T[] = []
  let last: string | null = null
  while (out.length < xs.length) {
    let pick: string | null = null
    for (const k of order) {
      const n = queues.get(k)!.length
      if (!n || k === last) continue
      if (pick === null || n > queues.get(pick)!.length) pick = k
    }
    if (pick === null) pick = last! // 남은 것이 한 유형뿐
    out.push(queues.get(pick)!.shift()!)
    last = pick
  }
  return out
}

/** 오늘 다시 볼 것 — 예정이 `now` 이하인 원 문항, 오래 밀린 것부터 모은 뒤 유형을 섞는다 */
export function recheckToday(attempts: readonly ItemAnswer[], typeOf: (itemRef: string) => string | null | undefined, now: Date): RecheckDue[] {
  const t = now.getTime()
  const refs = [...new Set(attempts.filter((a) => a.phase === 'practice').map((a) => a.itemRef))]
  const due: RecheckDue[] = []
  for (const itemRef of refs) {
    const d = recheckDueOf(itemRef, attempts)
    if (!d || d.dueAt > t) continue
    due.push({ itemRef, typeId: typeOf(itemRef) ?? '', dueAt: new Date(d.dueAt).toISOString(), reason: d.reason, href: `/csat/item/${toItemSlug(itemRef)}?phase=delayed` })
  }
  due.sort((a, b) => ms(a.dueAt) - ms(b.dueAt) || a.itemRef.localeCompare(b.itemRef))
  return interleaveByType(due)
}

/** 마친 재확인의 맞음/틀림 흐름 — 시각 순, 최근 `limit` 개 */
export function recheckTrail(attempts: readonly ItemAnswer[], limit = 20): RecheckMark[] {
  return attempts
    .filter((a) => a.phase === 'delayed' && Number.isFinite(ms(a.answeredAt)))
    .sort((a, b) => ms(a.answeredAt) - ms(b.answeredAt))
    .slice(-limit)
    .map((a) => ({ itemRef: a.src ?? a.itemRef, correct: a.isCorrect, at: a.answeredAt }))
}
