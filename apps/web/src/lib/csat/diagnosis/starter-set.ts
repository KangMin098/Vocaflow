// apps/web/src/lib/csat/diagnosis/starter-set.ts
//
// 시작 묶음 — 시험 기록이 없는 학습자가 처음 푸는 평가원 6~8문항을 고르는 규칙(순수 · 설계 B1 §3-1).
// 응시자 정답률 구간이 서로 다른 문항을 섞는다: 쉬움 3 · 중간 3 · 어려움 2. 정답률은 **고르는 데만** 쓰고 결과에는 싣지 않는다.
//   · 재평가용으로 남겨 둘 회차(reservedExamIds)와 이미 본 문항(seenItemRefs)은 뺀다 — 호출자가 넣는다
//   · 장문(X-*)은 지문을 함께 쓰는 문항이 따라오므로 뺀다. 유형은 한 묶음에 한 번, 한 회차에서 최대 2문항
//   · 6문항을 못 채우면 short — 호출자는 모자란 묶음을 「준비 중」으로 둔다(억지로 채우지 않는다)
// 후보는 호출자가 평가원 · 공개 가능 문항으로 좁혀서 준다. 이 함수는 DB · 시계를 모른다.

export interface StarterCandidate {
  /** 문항 id(`2026#34`) */
  itemRef: string
  examId: string
  no: number
  typeId: string
  /** 시행 연 × 100 + 월 — 최근 회차 우선에 쓴다 */
  held: number
  /** 응시자 정답률 0~1(서버 전용 조회) */
  correctRate: number
}

export type StarterBand = 'easy' | 'mid' | 'hard'
export const STARTER_QUOTA: Record<StarterBand, number> = { easy: 3, mid: 3, hard: 2 }
export const STARTER_MIN = 6
const PER_EXAM = 2

export const starterBandOf = (rate: number): StarterBand => (rate >= 0.8 ? 'easy' : rate >= 0.55 ? 'mid' : 'hard')

export interface StarterSet {
  /** 푸는 순서(쉬운 구간부터) */
  items: { itemRef: string; typeId: string }[]
  /** 6문항을 채우지 못했다 */
  short: boolean
}

export function pickStarterSet(
  candidates: readonly StarterCandidate[],
  opts: { reservedExamIds: ReadonlySet<string>; seenItemRefs: ReadonlySet<string> },
): StarterSet {
  const pool = candidates
    .filter((c) => !opts.reservedExamIds.has(c.examId) && !opts.seenItemRefs.has(c.itemRef) && !c.typeId.startsWith('X-')
      && c.no >= 18 && Number.isFinite(c.correctRate) && c.correctRate >= 0 && c.correctRate <= 1)
    .sort((a, b) => b.held - a.held || a.examId.localeCompare(b.examId) || a.no - b.no)
  const usedTypes = new Set<string>()
  const perExam = new Map<string, number>()
  const picked: Record<StarterBand, StarterCandidate[]> = { easy: [], mid: [], hard: [] }
  for (const band of ['hard', 'mid', 'easy'] as const) {
    // 어려운 구간부터 뽑는다 — 후보가 가장 적은 구간이 유형을 먼저 가져가야 구간이 비지 않는다
    for (const c of pool) {
      if (picked[band].length >= STARTER_QUOTA[band]) break
      if (starterBandOf(c.correctRate) !== band || usedTypes.has(c.typeId) || (perExam.get(c.examId) ?? 0) >= PER_EXAM) continue
      picked[band].push(c)
      usedTypes.add(c.typeId)
      perExam.set(c.examId, (perExam.get(c.examId) ?? 0) + 1)
    }
  }
  const items = [...picked.easy, ...picked.mid, ...picked.hard].map((c) => ({ itemRef: c.itemRef, typeId: c.typeId }))
  return { items, short: items.length < STARTER_MIN }
}
