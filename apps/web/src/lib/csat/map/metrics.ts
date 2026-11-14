// apps/web/src/lib/csat/map/metrics.ts
//
// **학습지도의 도달 지표**(설계 B1 §1 「도달을 재는 값」 · 지시문 B11) — 순수 함수. 입력은 이미 읽어 온 행들이고 의존하는 모듈이 없다
// (조회 스크립트 `scripts/csat/learning-map-metrics.mjs` 가 Node 로 이 파일을 그대로 불러 쓴다 — 경로 별칭 · 다른 모듈을 들이지 않는다).
//
//   목표까지 남은 점수 = 목표 점수 − 가장 최근 실제 응시의 원점수(0 미만이면 0). 목표와 기록이 모두 있는 학습자만.
//   회수한 배점        = 전에 독립으로 틀린 적 있는 유형의, **그 뒤에 처음 본** 문항에서 맞힌 정답표 배점의 합.
//                        기회(그런 문항 전부) · 맞힌 수 · 배점 모르는 문항 수를 함께 낸다.
//   재평가 변화        = 가장 최근 두 실제 응시에서, 두 시험에 모두 문항이 있는 학습 항목의 「n문항 중 m 맞음」을 학습자 전체로 더한 값.
//   항목 상태 분포      = 호출자가 계산해 준 학습자별 항목 상태를 세기만 한다(판정 함수는 앱 안에 있다 — 여기서 다시 판정하지 않는다).
// 세는 것은 독립 첫 시도와 본인이 입력한 실제 응시 답안뿐이다. 합성 계정은 뺀다(`includeSynthetic` 은 배선 확인용).
// 모든 값에 **문항 수 · 학습자 수**를 함께 낸다. 분모가 0 이면 비율 · 중앙값은 null 이다(0 이 아니다). 예측값은 만들지 않는다.

export interface MetricFact {
  itemRef: string
  /** csat_items.type_id — 모르면 null(유형 지표에서 빠진다) */
  typeId: string | null
  isCorrect: boolean
  answeredAt: string
  /** 정답표 배점 — 모르면 null */
  points: number | null
}

export interface MetricExam {
  id: string
  examId: string
  takenAt: string
  enteredAt: string
  raw: number | null
}

export interface MetricLearner {
  userId: string
  synthetic: boolean
  /** 저장된 최신 목표 점수(없으면 null) */
  goal: number | null
  /** 실제 응시 기록(다시 푼 기출 제외 — 호출자가 거른다) */
  exams: readonly MetricExam[]
  /** 문항별 첫 사실 재료 — 문항 화면의 독립 첫 풀이 + 실제 응시 답안(독해). 같은 문항이 여러 번이면 가장 이른 것만 쓴다 */
  facts: readonly MetricFact[]
  /** 항목 상태(앱이 계산한 것) — 없으면 분포에서 빠진다 */
  taskStatus?: Readonly<Record<string, string>>
}

export interface Tally { items: number; correct: number }

export interface MapMetrics {
  learners: { counted: number; excludedSynthetic: number }
  goalGap: {
    /** 목표와 실제 응시 기록이 모두 있는 학습자 */
    learners: number
    withGoalOnly: number
    withRecordOnly: number
    /** 남은 점수의 중앙값(학습자 0 이면 null) */
    medianRemaining: number | null
    /** 최근 기록이 목표 점수 이상인 학습자 */
    reached: number
  }
  recovered: {
    /** 맞힌 문항의 정답표 배점 합 */
    points: number
    /** 전에 틀린 유형의, 그 뒤 처음 본 문항 수(기회) */
    opportunities: number
    correct: number
    /** 맞혔지만 배점을 몰라 합에 못 넣은 문항 */
    unknownPoints: number
    learners: number
    types: number
  }
  reassess: {
    /** 실제 응시 기록이 둘 이상인 학습자 */
    learners: number
    samePaper: number
    /** 학습 항목별 — 두 시험에 모두 문항이 있는 학습자의 것만 더한다 */
    byTask: Record<string, { before: Tally; after: Tally; learners: number }>
  }
  /** 항목 → 상태 → 학습자 수 */
  status: { learners: number; byTask: Record<string, Record<string, number>> }
}

const t = (iso: string) => Date.parse(iso)
const examOf = (itemRef: string) => itemRef.split('#')[0] ?? ''

const median = (xs: number[]): number | null => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/** 문항마다 가장 이른 사실 하나, 이른 순 */
function firsts(facts: readonly MetricFact[]): MetricFact[] {
  const by = new Map<string, MetricFact>()
  for (const f of facts) {
    if (!Number.isFinite(t(f.answeredAt))) continue
    const cur = by.get(f.itemRef)
    if (!cur || t(f.answeredAt) < t(cur.answeredAt)) by.set(f.itemRef, f)
  }
  return [...by.values()].sort((a, b) => t(a.answeredAt) - t(b.answeredAt) || a.itemRef.localeCompare(b.itemRef))
}

export function computeMapMetrics(input: {
  learners: readonly MetricLearner[]
  /** 유형 → 학습 항목(대응표 · 보류 항목 제외는 호출자가 한다). 없는 유형은 항목 지표에서 빠진다 */
  taskOfType: Readonly<Record<string, string>>
  includeSynthetic?: boolean
}): MapMetrics {
  const all = input.learners
  const learners = input.includeSynthetic ? all : all.filter((l) => !l.synthetic)

  // ── 목표까지 남은 점수
  const remaining: number[] = []
  let withGoalOnly = 0
  let withRecordOnly = 0
  let reached = 0
  const latestOf = (l: MetricLearner) => [...l.exams].filter((e) => e.raw !== null).sort((a, b) => b.takenAt.localeCompare(a.takenAt) || b.enteredAt.localeCompare(a.enteredAt))[0] ?? null
  for (const l of learners) {
    const latest = latestOf(l)
    if (l.goal !== null && latest) {
      const gap = Math.max(0, l.goal - (latest.raw as number))
      remaining.push(gap)
      if (gap === 0) reached += 1
    } else if (l.goal !== null) withGoalOnly += 1
    else if (latest) withRecordOnly += 1
  }

  // ── 회수한 배점
  const recovered = { points: 0, opportunities: 0, correct: 0, unknownPoints: 0 }
  const recoveredLearners = new Set<string>()
  const recoveredTypes = new Set<string>()
  for (const l of learners) {
    const wrongSince = new Map<string, number>()
    for (const f of firsts(l.facts)) {
      if (!f.typeId) continue
      const at = t(f.answeredAt)
      const since = wrongSince.get(f.typeId)
      // 같은 시각에 푼 문항(한 회차의 답안)은 「그 뒤」가 아니다
      if (since !== undefined && at > since) {
        recovered.opportunities += 1
        if (f.isCorrect) {
          recovered.correct += 1
          if (f.points === null) recovered.unknownPoints += 1
          else recovered.points += f.points
          recoveredLearners.add(l.userId)
          recoveredTypes.add(f.typeId)
        }
      }
      if (!f.isCorrect && since === undefined) wrongSince.set(f.typeId, at)
    }
  }

  // ── 재평가 변화
  const byTask: MapMetrics['reassess']['byTask'] = {}
  let reassessLearners = 0
  let samePaper = 0
  for (const l of learners) {
    const rowsOf = (e: MetricExam) => l.facts.filter((f) => examOf(f.itemRef) === e.examId && f.answeredAt === e.enteredAt)
    const used = l.exams.map((e) => ({ e, rows: rowsOf(e) })).filter((x) => x.rows.length > 0)
      .sort((a, b) => a.e.takenAt.localeCompare(b.e.takenAt) || a.e.enteredAt.localeCompare(b.e.enteredAt) || a.e.id.localeCompare(b.e.id))
    const latest = used.at(-1)
    const prev = used.at(-2)
    if (!latest || !prev) continue
    reassessLearners += 1
    if (latest.e.examId === prev.e.examId) samePaper += 1
    const tally = (rows: readonly MetricFact[]) => {
      const out = new Map<string, Tally>()
      for (const r of rows) {
        const task = r.typeId ? input.taskOfType[r.typeId] : undefined
        if (!task) continue
        const cur = out.get(task) ?? { items: 0, correct: 0 }
        out.set(task, { items: cur.items + 1, correct: cur.correct + (r.isCorrect ? 1 : 0) })
      }
      return out
    }
    const before = tally(prev.rows)
    const after = tally(latest.rows)
    for (const [task, b] of before) {
      const a = after.get(task)
      if (!a) continue
      const cur = byTask[task] ?? { before: { items: 0, correct: 0 }, after: { items: 0, correct: 0 }, learners: 0 }
      byTask[task] = {
        before: { items: cur.before.items + b.items, correct: cur.before.correct + b.correct },
        after: { items: cur.after.items + a.items, correct: cur.after.correct + a.correct },
        learners: cur.learners + 1,
      }
    }
  }

  // ── 항목 상태 분포
  const status: MapMetrics['status'] = { learners: 0, byTask: {} }
  for (const l of learners) {
    if (!l.taskStatus) continue
    status.learners += 1
    for (const [task, s] of Object.entries(l.taskStatus)) {
      const row = (status.byTask[task] ??= {})
      row[s] = (row[s] ?? 0) + 1
    }
  }

  return {
    learners: { counted: learners.length, excludedSynthetic: all.length - learners.length },
    goalGap: { learners: remaining.length, withGoalOnly, withRecordOnly, medianRemaining: median(remaining), reached },
    recovered: { ...recovered, learners: recoveredLearners.size, types: recoveredTypes.size },
    reassess: { learners: reassessLearners, samePaper, byTask },
    status,
  }
}
