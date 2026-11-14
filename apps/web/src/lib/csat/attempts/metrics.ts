// apps/web/src/lib/csat/attempts/metrics.ts
//
// **판단 먼저의 도달 지표**(설계서 §1 · 지시문 A7) — 순수 함수. 입력은 이미 읽어 온 행들이고, 의존하는 모듈이 없다
// (조회 스크립트 `scripts/csat/item-answer-metrics.mjs` 가 Node 로 이 파일을 그대로 불러 쓴다).
//
// 세는 것은 **독립 첫 시도**뿐이다(뷰 `learning_first_attempts` 의 실효 도움 수준이 independent 인 줄).
// 합성 계정(synthetic)은 뺀다 — `includeSynthetic` 은 개발 확인용이다.
//
//   적용 정답률        = 원 문항에 독립 첫 판단이 있는 학습자의, 그 문항에서 출발한 적용 문항(phase transfer) 정답률
//   같은 오답 재선택률  = 원 문항을 틀린 뒤 적용 문항도 틀린 시도 가운데, 두 번 고른 오답의 계열(`csat_dx_option_trap.trap_key`)이 같은 비율
//                        (두 선지 모두 계열이 검수돼 있을 때만 분모에 든다 — 모르는 것을 「다름」 으로 세지 않는다)
//   재확인 정답률      = 원 문항에 독립 첫 판단이 있는 학습자의 재확인 문항(phase delayed) 정답률
//   건너뛰기 비율      = 건너뛴 열람 / (처음 판단 + 건너뛴 열람). 건너뛴 열람 = 해설을 먼저 본 극장 세션(viewed_first) 가운데
//                        그 학습자가 그 문항에 처음 판단을 남기지 않은 것 · 판단 먼저를 받는 문항 · 도입 시각 이후만
//   문항당 소요 시간    = 처음 판단(앱에서 고른 것)의 판단 소요 초 중앙값
// 모든 값에 **문항 수 · 학습자 수 · 시도 수**를 함께 낸다. 분모가 0 이면 비율은 null 이다(0% 가 아니다).

export interface MetricAttempt {
  userId: string
  itemRef: string
  phase: 'practice' | 'transfer' | 'delayed'
  isCorrect: boolean
  /** 실효 도움 수준이 independent 인 첫 시도인가 */
  independent: boolean
  synthetic: boolean
  choice: number
  origin: 'app' | 'exam'
  /** 적용 · 재확인이 출발한 원 문항 */
  src: string | null
  sec: number | null
  answeredAt: string
}

export interface MetricSession {
  userId: string
  itemRef: string
  /** 그 세션의 도움 수준 — viewed_first 면 해설을 먼저 본 열람 */
  helpLevel: string | null
  synthetic: boolean
  startedAt: string
}

/** `${itemRef}:${choice}` → 오답 계열 */
export type TrapIndex = ReadonlyMap<string, string>

export interface Ratio {
  /** 분모가 0 이면 null */
  rate: number | null
  hits: number
  attempts: number
  items: number
  learners: number
}

export interface ItemAnswerMetrics {
  /** 지표에 든 독립 첫 시도 수(단계별) */
  counted: { practice: number; transfer: number; delayed: number; learners: number; items: number }
  practiceAccuracy: Ratio
  transferAccuracy: Ratio
  sameTrapReselect: Ratio & { /** 계열을 몰라 분모에서 뺀 시도 수 */ unknownTrap: number }
  delayedAccuracy: Ratio
  skip: { rate: number | null; skipped: number; judged: number; items: number; learners: number }
  secPerItem: { median: number | null; attempts: number }
  /** 제외한 줄 수 — 왜 숫자가 작은지 알 수 있게 */
  excluded: { synthetic: number; notIndependent: number; noSourceAttempt: number }
}

const ratio = (rows: readonly MetricAttempt[], hit: (a: MetricAttempt) => boolean): Ratio => {
  const hits = rows.filter(hit).length
  return {
    rate: rows.length ? hits / rows.length : null,
    hits,
    attempts: rows.length,
    items: new Set(rows.map((a) => a.itemRef)).size,
    learners: new Set(rows.map((a) => a.userId)).size,
  }
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null
  const s = xs.slice().sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export function computeItemAnswerMetrics(input: {
  attempts: readonly MetricAttempt[]
  sessions: readonly MetricSession[]
  traps: TrapIndex
  /** 판단 먼저를 받는 문항인가(건너뛰기 분모용 — 평가원 · 판단 도구 없음) */
  judgeable: (itemRef: string) => boolean
  /** 판단 먼저 도입 시각(ISO) — 이 앞의 열람은 건너뛰기로 세지 않는다 */
  since: string
  includeSynthetic?: boolean
}): ItemAnswerMetrics {
  const keep = (synthetic: boolean) => input.includeSynthetic === true || !synthetic
  const all = input.attempts
  const base = all.filter((a) => keep(a.synthetic) && a.independent)
  const practice = base.filter((a) => a.phase === 'practice')
  const key = (u: string, i: string) => `${u}|${i}`
  const practiceByKey = new Map(practice.map((a) => [key(a.userId, a.itemRef), a]))
  // 적용 · 재확인은 원 문항에 그 학습자의 독립 첫 판단이 있고 그 뒤에 한 것만
  const linked = (phase: 'transfer' | 'delayed') => base.filter((a) => {
    if (a.phase !== phase || !a.src) return false
    const src = practiceByKey.get(key(a.userId, a.src))
    return Boolean(src && src.answeredAt <= a.answeredAt)
  })
  const transfer = linked('transfer')
  const delayed = linked('delayed')
  const unlinked = base.filter((a) => a.phase !== 'practice').length - transfer.length - delayed.length

  // 같은 오답 재선택 — 원 문항도 틀리고 적용 문항도 틀린 시도
  const bothWrong = transfer.filter((a) => !a.isCorrect && practiceByKey.get(key(a.userId, a.src as string))?.isCorrect === false)
  let unknownTrap = 0
  const known: MetricAttempt[] = []
  let same = 0
  for (const a of bothWrong) {
    const src = practiceByKey.get(key(a.userId, a.src as string)) as MetricAttempt
    const t1 = input.traps.get(`${src.itemRef}:${src.choice}`)
    const t2 = input.traps.get(`${a.itemRef}:${a.choice}`)
    if (!t1 || !t2) { unknownTrap++; continue }
    known.push(a)
    if (t1 === t2) same++
  }

  // 건너뛰기 — 해설을 먼저 본 세션 가운데 그 문항에 처음 판단이 없는 (학습자, 문항). 한 쌍은 한 번만 센다
  const skippedPairs = new Set<string>()
  for (const s of input.sessions) {
    if (!keep(s.synthetic) || s.helpLevel !== 'viewed_first' || s.startedAt < input.since || !input.judgeable(s.itemRef)) continue
    if (practiceByKey.has(key(s.userId, s.itemRef))) continue
    skippedPairs.add(key(s.userId, s.itemRef))
  }
  const judgedPairs = practice.filter((a) => a.answeredAt >= input.since && input.judgeable(a.itemRef))
  const skipPairs = [...skippedPairs]
  const skipDen = judgedPairs.length + skipPairs.length

  const secs = practice.filter((a) => a.origin === 'app' && typeof a.sec === 'number').map((a) => a.sec as number)
  return {
    counted: { practice: practice.length, transfer: transfer.length, delayed: delayed.length, learners: new Set(base.map((a) => a.userId)).size, items: new Set(base.map((a) => a.itemRef)).size },
    practiceAccuracy: ratio(practice, (a) => a.isCorrect),
    transferAccuracy: ratio(transfer, (a) => a.isCorrect),
    sameTrapReselect: { rate: known.length ? same / known.length : null, hits: same, attempts: known.length, items: new Set(known.map((a) => a.itemRef)).size, learners: new Set(known.map((a) => a.userId)).size, unknownTrap },
    delayedAccuracy: ratio(delayed, (a) => a.isCorrect),
    skip: {
      rate: skipDen ? skipPairs.length / skipDen : null,
      skipped: skipPairs.length,
      judged: judgedPairs.length,
      items: new Set([...skipPairs.map((k) => k.split('|')[1]), ...judgedPairs.map((a) => a.itemRef)]).size,
      learners: new Set([...skipPairs.map((k) => k.split('|')[0]), ...judgedPairs.map((a) => a.userId)]).size,
    },
    secPerItem: { median: median(secs), attempts: secs.length },
    excluded: {
      synthetic: input.includeSynthetic === true ? 0 : all.filter((a) => a.synthetic).length,
      notIndependent: all.filter((a) => keep(a.synthetic) && !a.independent).length,
      noSourceAttempt: unlinked,
    },
  }
}
