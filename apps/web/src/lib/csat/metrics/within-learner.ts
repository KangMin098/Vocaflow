// apps/web/src/lib/csat/metrics/within-learner.ts
//
// **같은 학습자 안의 견줌**(B8) — 순수 함수. 학습자마다 「분석 뒤 적용 문항 정답률」 을
// 「그 유형 첫 만남(그 유형에서 처음 남긴 독립 첫 판단) 정답」 과 견준다. 학습자 사이 평균을 견주지 않는다.
//
//   단위 = (학습자, 유형). 그 학습자가 그 유형의 적용 문항(원 문항에 자기 독립 첫 판단이 있고 그 뒤에 한 것)을 풀었고
//          같은 유형 첫 만남이 있을 때만 든다. 첫 만남 = 그 유형 practice 독립 첫 시도 가운데 가장 이른 것.
//   첫 만남 정답률 = 첫 만남이 맞은 단위 / 단위
//   적용 정답률    = 그 단위들의 적용 시도 정답 / 적용 시도
// 합성 계정은 뺀다(includeSynthetic 은 배선 확인용). 분모 0 이면 null(0% 가 아니다).

import type { MetricAttempt } from '../attempts/metrics'

export interface WithinLearnerComparison {
  firstEncounter: { rate: number | null; hits: number; units: number }
  transfer: { rate: number | null; hits: number; attempts: number }
  /** 적용 − 첫 만남(비율 차, -1~1). 어느 쪽이든 null 이면 null */
  delta: number | null
  /** 단위 안에서 적용 정답률이 첫 만남보다 높은 · 같은 · 낮은 단위 수 */
  units: { better: number; same: number; worse: number }
  learners: number
  types: number
  /** 유형을 몰라 뺀 시도 수 */
  unknownType: number
}

export function compareWithinLearner(input: {
  attempts: readonly MetricAttempt[]
  typeOf: (itemRef: string) => string | null | undefined
  includeSynthetic?: boolean
}): WithinLearnerComparison {
  const base = input.attempts.filter((a) => a.independent && (input.includeSynthetic === true || !a.synthetic))
  const key = (u: string, x: string) => `${u}|${x}`
  const practice = base.filter((a) => a.phase === 'practice')
  const practiceByItem = new Map(practice.map((a) => [key(a.userId, a.itemRef), a]))
  let unknownType = 0

  // (학습자, 유형) 첫 만남
  const first = new Map<string, MetricAttempt>()
  for (const a of practice) {
    const t = input.typeOf(a.itemRef)
    if (!t) { unknownType++; continue }
    const k = key(a.userId, t)
    const cur = first.get(k)
    if (!cur || a.answeredAt < cur.answeredAt) first.set(k, a)
  }

  // (학습자, 유형) 적용 시도 — 원 문항에 그 학습자의 독립 첫 판단이 있고 그 뒤에 한 것만
  const transfer = new Map<string, MetricAttempt[]>()
  for (const a of base) {
    if (a.phase !== 'transfer' || !a.src) continue
    const src = practiceByItem.get(key(a.userId, a.src))
    if (!src || src.answeredAt > a.answeredAt) continue
    const t = input.typeOf(a.itemRef) ?? input.typeOf(a.src)
    if (!t) { unknownType++; continue }
    const k = key(a.userId, t)
    transfer.set(k, [...(transfer.get(k) ?? []), a])
  }

  let fHits = 0
  let tHits = 0
  let tAttempts = 0
  const units = { better: 0, same: 0, worse: 0 }
  const learners = new Set<string>()
  const types = new Set<string>()
  for (const [k, rows] of transfer) {
    const f = first.get(k)
    if (!f) continue
    const [u, t] = k.split('|')
    learners.add(u)
    types.add(t)
    const hits = rows.filter((a) => a.isCorrect).length
    if (f.isCorrect) fHits++
    tHits += hits
    tAttempts += rows.length
    const unitRate = hits / rows.length
    const firstRate = f.isCorrect ? 1 : 0
    if (unitRate > firstRate) units.better++
    else if (unitRate < firstRate) units.worse++
    else units.same++
  }
  const n = units.better + units.same + units.worse
  const fRate = n ? fHits / n : null
  const tRate = tAttempts ? tHits / tAttempts : null
  return {
    firstEncounter: { rate: fRate, hits: fHits, units: n },
    transfer: { rate: tRate, hits: tHits, attempts: tAttempts },
    delta: fRate == null || tRate == null ? null : tRate - fRate,
    units,
    learners: learners.size,
    types: types.size,
    unknownType,
  }
}
