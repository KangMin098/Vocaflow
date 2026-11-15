// apps/web/src/lib/csat/map/v5/short-check.ts
//
// 「짧은 확인」 뼈대(설계서 §0-보2 · 정본 §2-7) — 순수 함수. 왜 틀리는지 알아보는 5~10분 도구의 **자리와 말하는 방식**만 정한다.
//   · 시험이 아니다. 결과는 **1층 칸 상태에 넣지 않는다**(칸 상태의 재료는 입력한 응답지뿐).
//   · 안내가 「판단할 자료 부족」 인 칸에서 제안하고 학습자가 고른다. 건너뛰어도 계획은 선다.
//   · 결과는 점수 · 등급이 아니라 **기준 대비 사실 + 오차 폭**으로 말한다. 사람을 평가하는 말을 쓰지 않는다.
//   · 방법을 한 주기(2주) 한 뒤 같은 확인을 다시 권한다.
// 확인 문항(재료)은 아직 연결되지 않았다 — 도구 자리는 「준비 중」 이다. 재료 연결과 저장은 승인 뒤(4단계).

import { parseCell, taskOf, type CellId } from './definition'
import { BASELINE } from './plan'

export type CheckToolId = 'vocab_check' | 'sentence_check' | 'speed_check' | 'designed_items'
export interface CheckTool {
  id: CheckToolId
  label: string
  /** 걸리는 시간(분) — 안내용 어림 */
  minutes: number
  /** 무엇을 보는가 */
  looksAt: string
  /** 결과를 어떤 기준에 견주어 말하는가 */
  saysAgainst: string
  /** 재료 상태 — none = 없음 · partial = 일부 있음 · pilot = 시범분만. 어느 쪽이든 아직 화면에 연결되지 않았다 */
  material: 'none' | 'partial' | 'pilot'
}
export const CHECK_TOOLS: readonly CheckTool[] = [
  { id: 'vocab_check', label: '어휘 확인', minutes: 5, looksAt: '자주 나오는 정도가 다른 낱말들의 뜻을 아는지', saysAgainst: '고른 낱말 가운데 뜻을 아는 개수', material: 'none' },
  { id: 'sentence_check', label: '문장 확인', minutes: 5, looksAt: '기출 문장의 뜻을 제대로 잡는지', saysAgainst: '이 칸 수준의 문장 가운데 뜻을 고른 개수', material: 'partial' },
  { id: 'speed_check', label: '읽기 속도 확인', minutes: 6, looksAt: '기출 수준의 글을 읽는 데 걸리는 시간과 내용 확인', saysAgainst: '분당 읽은 낱말 수', material: 'none' },
  { id: 'designed_items', label: '어긋나는 방식 확인', minutes: 10, looksAt: '고른 답이 어떤 방식으로 어긋나는지', saysAgainst: '같은 방식으로 어긋난 문항 수', material: 'pilot' },
]
export const checkToolOf = (id: CheckToolId): CheckTool => CHECK_TOOLS.find((t) => t.id === id)!

/** 이 칸에서 제안할 수 있는 도구 — 네 도구는 모두 독해용이다. 듣기 칸에는 지금 제안할 도구가 없다(듣기 기초는 음원 문제로 보류) */
export function toolsForCell(cell: CellId): CheckTool[] {
  const p = parseCell(cell)
  return p && taskOf(p.task).section === 'reading' ? [...CHECK_TOOLS] : []
}
/** 제안할 때인가 — 안내가 「판단할 자료 부족」 이고 이 칸에 쓸 도구가 있다. 제안일 뿐이다(고르지 않아도 된다) */
export const offersShortCheck = (g: { cell: CellId; lacking: boolean }): boolean => g.lacking && toolsForCell(g.cell).length > 0

// ── 결과(재료가 연결되면 쓰는 모양 — 저장 구조 제안과 같은 칸) ──
export type CheckObserved =
  /** 몇 개 가운데 몇 개(어휘 · 문장 · 설계형) */
  | { kind: 'count'; n: number; k: number }
  /** 읽기 속도 — 글마다의 분당 낱말 수와 내용 확인 */
  | { kind: 'speed'; wpm: number[]; comprehension: { n: number; k: number } }
export interface ShortCheckResult {
  tool: CheckToolId
  /** 재료 판본 — 어떤 문항 묶음으로 확인했는가 */
  materialRev: string
  cell: CellId | null
  /** 실제로 한 때 · 입력된 때 */
  takenAt: string
  enteredAt: string
  observed: CheckObserved
}

/** 비율의 오차 폭(윌슨 구간 95%) — 문항 수가 적을수록 넓다. 0~1 */
export function ratioRange(k: number, n: number): [number, number] | null {
  if (!(n > 0) || k < 0 || k > n) return null
  const z = 1.96, p = k / n, d = 1 + (z * z) / n
  const mid = (p + (z * z) / (2 * n)) / d, half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d
  return [Math.max(0, mid - half), Math.min(1, mid + half)]
}
const pct = (x: number) => Math.round(x * 100)

export interface CheckSays { fact: string; range: string | null }
/** 결과를 말하는 문장 — 기준 대비 사실과 오차 폭. 점수 · 등급 · 사람을 평가하는 말은 없다 */
export function resultSays(r: ShortCheckResult): CheckSays {
  const o = r.observed
  if (o.kind === 'speed') {
    if (o.wpm.length === 0) return { fact: '읽은 글이 없어 속도를 말할 수 없어요', range: null }
    const mean = Math.round(o.wpm.reduce((s, x) => s + x, 0) / o.wpm.length)
    return {
      fact: `글 ${o.wpm.length}개를 분당 약 ${mean}낱말로 읽었어요(내용 확인 ${o.comprehension.n}문항 중 ${o.comprehension.k})`,
      range: o.wpm.length > 1 ? `글마다 분당 ${Math.round(Math.min(...o.wpm))}~${Math.round(Math.max(...o.wpm))}낱말이었어요` : '글 하나로 잰 값이라 달라질 수 있어요',
    }
  }
  const unit = r.tool === 'vocab_check' ? '낱말' : r.tool === 'sentence_check' ? '문장' : '문항'
  const fact = r.tool === 'designed_items' ? `${o.n}문항 가운데 ${o.k}문항에서 고른 답이 같은 방식으로 어긋났어요` : `${unit} ${o.n}개 가운데 ${o.k}개의 뜻을 골랐어요`
  const range = ratioRange(o.k, o.n)
  return { fact, range: range ? `${unit} ${o.n}개로 본 것이라 약 ${pct(range[0])}~${pct(range[1])}% 사이로 봐요` : null }
}

const DAY = 86_400_000
/** 같은 확인을 다시 권하는 날 — 방법을 한 주기(2주) 한 뒤 */
export const recheckOn = (takenAt: string): string => new Date(Date.parse(takenAt) + BASELINE.weeksPerCell * 7 * DAY).toISOString().slice(0, 10)
export const recheckDue = (takenAt: string, asOf: string): boolean => asOf.slice(0, 10) >= recheckOn(takenAt)

/** 화면 흐름(뼈대) — 제안 → 고르기 → 확인(도구 자리) → 결과 → 방법 고르기 → 2주 뒤 다시. 어느 단계에서든 건너뛸 수 있다 */
export const CHECK_FLOW = ['offer', 'pick', 'tool', 'result', 'method', 'recheck'] as const
export type CheckFlowStep = (typeof CHECK_FLOW)[number]
