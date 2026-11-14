// apps/web/src/lib/csat/attempts/apply-candidate.ts
//
// **적용 · 재확인 문항 고르기**(설계서 §3-4) — 순수 함수. 대조 뒤 같은 기준을 처음 보는 문항에 써 보게 한다.
//   ① 검수된 v3 비교 쌍의 상대 문항(같은 원리로 묶인 것) 우선
//   ② 없으면 같은 유형 · 비슷한 정답률 구간 · 다른 지문의 문항 — 화면에는 「같은 유형의 다른 문항」 으로 표기(같은 원리라고 말하지 않는다)
// 이미 본 문항(시도 · 정답/해설 노출 · 학습 세션)과 보류 문항 · 판단을 받지 않는 문항은 후보에서 뺀다.
// 정답률은 **구간**으로만 다룬다 — 숫자는 이 모듈 밖(화면 · 응답)으로 나가지 않는다.

/** 정답률 구간: 0 = 40% 미만 · 1 = 40~60% · 2 = 60~80% · 3 = 80% 이상. 통계가 없으면 null */
export type RateBand = 0 | 1 | 2 | 3

export function rateBand(correctRate: number | null | undefined): RateBand | null {
  if (correctRate == null || !Number.isFinite(correctRate) || correctRate < 0 || correctRate > 1) return null
  return correctRate < 0.4 ? 0 : correctRate < 0.6 ? 1 : correctRate < 0.8 ? 2 : 3
}

export interface ApplyPool {
  /** 원 문항 */
  current: { id: string; band: RateBand | null }
  /** 검수된 v3 비교 쌍의 상대 문항 id(공개 확인을 지난 것만 · 준 순서가 우선순위) */
  pairs: readonly string[]
  /** 같은 유형의 공개 문항(원 문항 포함 가능) — 준 순서가 동률일 때의 우선순위 */
  siblings: readonly { id: string; band: RateBand | null }[]
  /** 이미 본 문항 */
  seen: ReadonlySet<string>
  /** 보류 문항 */
  held: ReadonlySet<string>
  /** 판단 먼저를 받는 문항인가(공개 범위 · 판단 도구 없음) */
  eligible: (id: string) => boolean
}

export interface ApplyCandidate {
  id: string
  /** pair = 검수된 비교 쌍 · type = 같은 유형의 다른 문항 */
  kind: 'pair' | 'type'
}

const examOf = (id: string) => id.split('#')[0]
const noOf = (id: string) => Number(id.split('#')[1])
/** 한 지문에 문항이 여럿 달리는 자리(장문 41~42 · 43~45) */
const SETS: readonly (readonly [number, number])[] = [[41, 42], [43, 45]]

/** 같은 지문을 쓰는 문항인가 — 같은 회차의 장문 묶음 */
export function samePassage(a: string, b: string): boolean {
  if (examOf(a) !== examOf(b)) return false
  const na = noOf(a)
  const nb = noOf(b)
  if (na === nb) return true
  return SETS.some(([lo, hi]) => na >= lo && na <= hi && nb >= lo && nb <= hi)
}

export function pickApplyCandidate(p: ApplyPool): ApplyCandidate | null {
  const ok = (id: string) => id !== p.current.id && !p.seen.has(id) && !p.held.has(id) && !samePassage(id, p.current.id) && p.eligible(id)
  const pair = p.pairs.find(ok)
  if (pair) return { id: pair, kind: 'pair' }
  const rest = p.siblings.filter((s) => ok(s.id))
  if (!rest.length) return null
  // 구간 거리: 같은 구간 0 → 이웃 1 → … 어느 한쪽이 통계 없음이면 맨 뒤(그래도 후보다)
  const dist = (b: RateBand | null) => (b == null || p.current.band == null ? 9 : Math.abs(b - p.current.band))
  let best = rest[0]
  for (const s of rest) if (dist(s.band) < dist(best.band)) best = s
  return { id: best.id, kind: 'type' }
}
