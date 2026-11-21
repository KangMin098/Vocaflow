// apps/web/src/lib/csat/goal-sim/policy.ts
//
// 2주 점검의 「칸 판정」 안(S38) — **가상 학습자 도구 안에서만** 쓰는 감싸기. 제품의 계산(composeGoalReach · judgeCheckpoint)은 그대로 부르고,
// 화면이 낸 점검 하나를 안마다 다른 응답지 묶음으로 **다시 판정**만 한다. 합성 · AI 모형이며 실제 학습자가 아니다.
//   안 0  now      — 지금: 그 칸의 주기 시작(과 계획한 날 다음 날) 뒤에 넣은 응답지만 · 3문항 미만이면 「자료 부족」
//   안 1  window   — 누적 창: 그 칸 판정에 최근 응답지 K 회를 합친다(주기와 무관) · 새 것에 무게를 더 준다(한 회 뒤로 갈 때마다 × decay)
//   안 2  every4   — 점검 간격 4주: 계획 주기는 2주 그대로 · 칸 판정은 그 칸 점검 두 번에 한 번(4주 치 응답지로) · 그 사이 점검은 「미룸」
//   안 3  twoLayer — 두 층: 2주마다는 실행 점검(칸 상태는 그대로 · 판정하지 않음) · 칸 판정은 마지막 판정 뒤로 그 칸 문항이 3개 모였을 때만
//   안 1+3          — 두 층 + 누적 창(마지막 판정 뒤의 응답지 ∪ 최근 K 회)
// 판정 규칙(3문항 · 0.75)은 정본 그대로다. 「자료 부족」 은 안 0 · 1 · 2 에서만 나온다 — 안 3 은 같은 처지를 「모으는 중」 으로 센다(판정이 아니다).

import type { CheckResult } from '@/lib/csat/map/v5/check'
import { judgeCheckpoint } from '@/lib/csat/map/v5/input-only'
import type { LearnerRecord } from '@/lib/csat/map/v5/cells'
import { MIN_ITEMS, STABLE_RATE, type CellId } from '@/lib/csat/map/v5/definition'
import type { MethodId } from '@/lib/csat/map/v5/plan'

export type PolicyId = 'now' | 'window2' | 'window3' | 'every4' | 'twoLayer' | 'twoLayerWindow3'
export interface CheckPolicy { id: PolicyId; label: string; window?: number; decay?: number; every4?: boolean; twoLayer?: boolean }
export const POLICIES: readonly CheckPolicy[] = [
  { id: 'now', label: '안 0 · 지금(2주 · 그 사이 응답지만)' },
  { id: 'window2', label: '안 1 · 누적 창 2회', window: 2, decay: 0.5 },
  { id: 'window3', label: '안 1 · 누적 창 3회', window: 3, decay: 0.5 },
  { id: 'every4', label: '안 2 · 칸 판정 4주 간격', every4: true },
  { id: 'twoLayer', label: '안 3 · 두 층(실행 점검 2주 · 칸 판정은 3문항이 모이면)', twoLayer: true },
  { id: 'twoLayerWindow3', label: '안 1 + 안 3 · 두 층 + 누적 창 3회', twoLayer: true, window: 3, decay: 0.5 },
]
export const policyOf = (id: string): CheckPolicy => { const p = POLICIES.find((x) => x.id === id); if (!p) throw new Error(`안을 모른다: ${id}`); return p }

/** 다시 판정한 결과 — deferred(안 2 의 미룬 점검) · collecting(안 3 의 모으는 중)은 판정이 아니다 */
export type PolicyOutcome = 'filled' | 'not_filled' | 'insufficient' | 'deferred' | 'collecting'
export interface PolicyJudgment { outcome: PolicyOutcome; n: number; rate: number | null; proposals: CheckResult['proposals'] }

/** 한 학습자 안에서 칸마다 이어 가는 상태 — 안 2 의 점검 번호 · 안 3 의 「마지막 판정 시각」 */
export interface PolicyState { count: Record<string, number>; judgedAt: Record<string, string> }
export const newPolicyState = (): PolicyState => ({ count: {}, judgedAt: {} })

const DAY = 86_400_000
const exams = (records: readonly LearnerRecord[], asOf: string) => records.filter((r) => r.kind === 'exam' && Date.parse(r.takenAt) <= Date.parse(asOf)).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
const itemsIn = (r: LearnerRecord, cell: CellId) => r.items.filter((it) => it.task && it.level && !it.seenBefore && `${it.task}-D${it.level}` === cell)

/**
 * 점검 하나를 안대로 다시 판정한다.
 * since = 화면이 낸 그 점검의 시작(주기 시작 · 계획한 날 다음 날) · asOf = 점검을 보는 시각.
 * 학습자의 다음 행동(제안의 첫 것)은 제품의 judgeCheckpoint 가 같은 응답지 묶음(무게 없이)으로 낸 제안을 쓴다 — 무게 때문에 결과가 달라지면 「같은 방법 유지」 로 둔다(가정).
 */
export function judgeByPolicy(p: CheckPolicy, st: PolicyState, x: { cell: CellId; since: string; asOf: string; records: readonly LearnerRecord[]; method: MethodId; methodHistory: MethodId[]; product: CheckResult }): PolicyJudgment {
  const { cell, since, asOf } = x
  if (p.id === 'now') return { outcome: x.product.outcome as PolicyOutcome, n: (x.product as { newItems?: [number, number] }).newItems?.[1] ?? 0, rate: null, proposals: x.product.proposals }
  const all = exams(x.records, asOf)
  let pool: LearnerRecord[]
  if (p.every4) {
    st.count[cell] = (st.count[cell] ?? 0) + 1
    if (st.count[cell] % 2 === 1) return { outcome: 'deferred', n: 0, rate: null, proposals: [] }
    const from = Date.parse(since) - 14 * DAY
    pool = all.filter((r) => Date.parse(r.takenAt) >= from)
  } else if (p.twoLayer) {
    // 모으는 시작 = 마지막 판정 시각 · 아직 판정이 없으면 그 칸의 첫 점검 시작 — 주기가 바뀌어도 이어서 모은다
    st.judgedAt[cell] ??= since
    const from = Date.parse(st.judgedAt[cell])
    const after = all.filter((r) => Date.parse(r.takenAt) >= from)
    pool = p.window ? [...new Set([...after, ...all.slice(-p.window)])].sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt)) : after
  } else {
    pool = all.slice(-(p.window ?? 1))
  }
  // 새 것에 무게 — 가장 최근 응답지 1 · 한 회 앞은 × decay …
  let n = 0, wN = 0, wC = 0
  pool.forEach((r, i) => {
    const w = Math.pow(p.decay ?? 1, pool.length - 1 - i)
    for (const it of itemsIn(r, cell)) { n++; wN += w; if (it.correct && it.mark === 'none') wC += w }
  })
  if (n < MIN_ITEMS) return { outcome: p.twoLayer ? 'collecting' : 'insufficient', n, rate: null, proposals: p.twoLayer ? [] : x.product.outcome === 'insufficient' ? x.product.proposals : [] }
  const rate = wC / wN
  const outcome: PolicyOutcome = rate >= STABLE_RATE ? 'filled' : 'not_filled'
  if (p.twoLayer) st.judgedAt[cell] = asOf
  // 제안 — 같은 묶음을 제품 판정에 넣어 받는다(무게 없음)
  const plain = judgeCheckpoint({ cell, since: '1970-01-01T00:00:00.000Z', asOf, records: pool, before: STUB, after: STUB, method: x.method, methodHistory: x.methodHistory })
  return { outcome, n, rate, proposals: plain.outcome === outcome ? plain.proposals : [] }
}
// judgeCheckpoint 는 before/after 를 화면 표시용으로만 옮겨 적는다 — 판정에는 쓰지 않는다
const STUB = { state: 'insufficient', n: 0, correct: 0 } as never
