// apps/web/src/lib/csat/method/process.ts
//
// PROCESS_V2 학습자 과정의 순수 규칙 — 들머리 갈래 → 원장 걸음 순번 · 걸음(비계) 규칙 §6 ①②③ · 숙달 산입.
//   · 들머리: 원장 `entry.branches` 를 위에서부터 묻고 처음 「예」인 갈래의 `then` 걸음을 따른다. 모두 「아니요」면 `otherwise`.
//     갈래도 otherwise 도 없으면 원장 method 전부를 순서대로(§7 「기준 v2.2 뒤」).
//   · 비계(§6): ① 공부 문항 = 걸음 전부(full) · ② 같은 유형 셋째 문항부터 = 접힘(folded) · ③ 전이 = 없음(none).
//   · 숙달 산입: 걸음을 받은 시도는 넣지 않는다 — 걸음 없이 낸 첫 시도만(③ · ② 에서 펼치지 않고 낸 시도).
import type { TypeCriteria } from './ledger'

export type ScaffoldMode = 'full' | 'folded' | 'none'
export type BranchAnswer = 'yes' | 'no'

/** §6 ①②③ — 공부 문항 순번(같은 유형 안 0부터)과 역할로 비계 모드를 정한다 */
export function scaffoldModeOf(o: { role: 'study' | 'transfer'; studyIndex: number }): ScaffoldMode {
  if (o.role === 'transfer') return 'none'
  return o.studyIndex < 2 ? 'full' : 'folded'
}

/** 걸음을 받았나 — full 은 처음부터 걸음이 보이므로 받음, folded 는 펼쳤을 때만 */
export function scaffoldReceived(mode: ScaffoldMode, expanded: boolean): boolean {
  return mode === 'full' || (mode === 'folded' && expanded)
}

/** 숙달 산입 = 걸음을 받지 않은 시도만 */
export function countsTowardMastery(mode: ScaffoldMode, expanded: boolean): boolean {
  return !scaffoldReceived(mode, expanded)
}

export interface EntryResolution {
  /** 다음에 물을 갈래 순번(모두 정해졌으면 null) */
  nextAsk: number | null
  /** 정해진 걸음(원장 method 순번) — 아직 묻는 중이면 null */
  methodIdx: number[] | null
  /** 「예」로 정해진 갈래 순번(otherwise · 갈래 없음이면 null) */
  branch: number | null
}

const valid = (c: TypeCriteria, xs: number[]) => xs.filter((i, k) => i < c.method.length && xs.indexOf(i) === k)

/** 지금까지 답한 갈래 물음으로 다음 물음 또는 따를 걸음을 정한다 */
export function resolveEntry(c: TypeCriteria, answers: readonly BranchAnswer[]): EntryResolution {
  for (let i = 0; i < c.branches.length; i++) {
    const a = answers[i]
    if (a == null) return { nextAsk: i, methodIdx: null, branch: null }
    if (a === 'yes') return { nextAsk: null, methodIdx: valid(c, c.branches[i].then), branch: i }
  }
  const other = valid(c, c.otherwise)
  return { nextAsk: null, methodIdx: other.length ? other : c.method.map((_, i) => i), branch: null }
}

/** 한 걸음에서 짚을 수 있는 문장 수 상한(PROCESS_V2 §2.A A2 「1~2문장」) */
export const MAX_STEP_PICKS = 2

/** 짚기 토글 — 이미 짚은 문장이면 풀고, 상한이면 가장 먼저 짚은 것을 밀어낸다 */
export function togglePick(picks: readonly number[], n: number, max = MAX_STEP_PICKS): number[] {
  if (picks.includes(n)) return picks.filter((x) => x !== n)
  const next = [...picks, n]
  return next.length > max ? next.slice(next.length - max) : next
}
