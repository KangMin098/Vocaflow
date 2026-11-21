// apps/web/src/lib/csat/map/v5/bank-aux.ts
//
// 교재 풀이 칸 보조 한 줄(S66 ②㉡ · B_DECISIONS_FOR_USER §② · 모의 scripts/csat-goal-sim/aux-compare.mts) — 순수 함수.
//   규칙: 채울 칸마다 그 칸에 **정확히** 맞춘 교재(계획 줄의 fit 'exact' — 이웃 · 섞임 · fit 없는 옛 줄은 세지 않는다)를
//   최근 2주(asOf 에서 14일) 안에 푼 결과가 문항 ≥ 8 · 정답률 ≥ 0.75 이면 한 줄을 낸다.
//   자료 단위: bank_progress 의 꼭지별 (푼 문항 · 맞힘 · 마지막 풀이 시각) — 문항별 시각은 학습자 세션 함수로 닿지 않아,
//   마지막 풀이 시각이 창 안인 꼭지의 풀이를 통째로 센다(꼭지 = 2문항이라 창 경계의 오차는 꼭지 하나).
//   칸 상태 · 채울 칸 · 도달 · 계획의 어떤 계산값도 바꾸지 않는다 — 말만 더한다.

import type { LessonRow } from './bank'
import type { CellId } from './definition'
import type { PlanLine } from './plan'

export const BANK_AUX_MIN_ITEMS = 8
export const BANK_AUX_STABLE = 0.75
export const BANK_AUX_WINDOW_DAYS = 14
const DAY_MS = 86_400_000

export interface BankAux { n: number; right: number }

/** 칸 → 근거(문항 · 맞힘). 조건을 채운 칸만 키가 있다 */
export function bankAuxFor(cells: readonly CellId[], lines: readonly PlanLine[], lessons: Readonly<Record<string, LessonRow[]>>, asOf: string): Record<string, BankAux> {
  const end = Date.parse(asOf)
  if (!Number.isFinite(end)) return {}
  const start = end - BANK_AUX_WINDOW_DAYS * DAY_MS
  const out: Record<string, BankAux> = {}
  for (const cell of new Set(cells)) {
    const ids = new Set(lines.filter((l) => l.cell === cell && l.material === 'bank_product' && l.product?.fit === 'exact').map((l) => l.product!.id))
    let n = 0, right = 0
    for (const id of ids) {
      for (const r of lessons[id] ?? []) {
        const at = r.lastAt ? Date.parse(r.lastAt) : NaN
        if (!Number.isFinite(at) || at <= start || at > end) continue
        n += r.attempted
        right += Math.min(r.correct, r.attempted)
      }
    }
    if (n >= BANK_AUX_MIN_ITEMS && right / n >= BANK_AUX_STABLE) out[cell] = { n, right }
  }
  return out
}

/** 칸 아래 한 줄 */
export const bankAuxSays = (a: BankAux) => `교재에서는 이 칸을 안정적으로 맞히고 있어요(최근 2주 · ${a.n}문항 중 ${a.right}개) — 칸 상태는 다음 응답지로 확인해요`

/**
 * 꼭지를 마친 뒤 「다음 꼭지 풀기」 의 대상(B_RUN_SCREENS_SWEEP R8 남김 · 17:35 ⑤) — 같은 교재에서 차례상 이 꼭지 뒤의 아직 안 마친 · 열린 꼭지,
 * 없으면 앞쪽에 남은 안 마친 꼭지. 모두 마쳤으면 null. 진행 · 판정은 바꾸지 않는다(가는 길만).
 */
export function nextLessonOf(rows: LessonRow[], currentId: string): Pick<LessonRow, 'lessonId' | 'unitNo' | 'lessonNo'> | null {
  const open = [...rows].sort((a, b) => a.unitNo - b.unitNo || a.lessonNo - b.lessonNo)
  const at = open.findIndex((r) => r.lessonId === currentId)
  const left = (r: LessonRow) => !r.done && !r.closed && r.lessonId !== currentId
  const pick = open.slice(at + 1).find(left) ?? open.slice(0, Math.max(at, 0)).find(left) ?? null
  return pick ? { lessonId: pick.lessonId, unitNo: pick.unitNo, lessonNo: pick.lessonNo } : null
}
