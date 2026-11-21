// apps/web/src/lib/csat/attempts/loop-summary.ts
//
// 「이 문항에서 얻은 것」 카드(B1 · CSAT_ANALYSIS_V2)의 재료 — 순수 함수. 시계는 `now` 인자로만 받는다.
// 재확인 간격(설계서 §3-4 · 초기 간격): 틀림 1일 · 맞았으나 근거 불일치 3일 · 맞고 근거 일치 7일.
// 맞았지만 근거 문장을 짚지 않았거나 견줄 수 없으면(evidenceMatch = null) 일치를 확인하지 못했으므로 3일로 둔다.

export interface RecheckInput {
  isCorrect: boolean
  evidenceMatch: boolean | null
}

export function recheckIntervalDays(o: RecheckInput): 1 | 3 | 7 {
  if (!o.isCorrect) return 1
  return o.evidenceMatch === true ? 7 : 3
}

/** now 에서 간격만큼 뒤 날짜(달력 날 기준 · 시각은 now 그대로) */
export function recheckDate(o: RecheckInput, now: Date): Date {
  const d = new Date(now.getTime())
  d.setDate(d.getDate() + recheckIntervalDays(o))
  return d
}

/** 「11월 23일(월)」 꼴 — 학습자 말 */
export function formatRecheckDay(d: Date): string {
  const wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()]
  return `${d.getMonth() + 1}월 ${d.getDate()}일(${wd})`
}

export interface LoopSummaryInput {
  /** 판단 결과 — 건너뛰었으면 null */
  outcome: (RecheckInput & { choice: number }) | null
  /** 내가 고른 선지가 끌린 까닭 한 줄(오답 블록의 「왜 끌리나」 첫 문단) — 없으면 null */
  temptingLine: string | null
  /** 정답 근거 문장 번호(0부터) */
  answerSentences: number[]
  /** 기준 한 줄(criterion.statement) — 없으면 null */
  criterion: string | null
  now: Date
}

export interface LoopSummary {
  /** null = 아직 없음 */
  why: { choice: number; correct: boolean; line: string | null } | null
  where: string | null
  criterion: string | null
  recheck: { days: 1 | 3 | 7; date: string } | null
}

const trimLine = (t: string) => {
  const s = t.replace(/\*\*(.+?)\*\*/g, '$1').trim()
  return s.length > 90 ? `${s.slice(0, 89)}…` : s
}

export function loopSummary(i: LoopSummaryInput): LoopSummary {
  const o = i.outcome
  const where = i.answerSentences.length ? `${[...i.answerSentences].sort((a, b) => a - b).map((n) => n + 1).join(' · ')}번째 문장` : null
  return {
    why: o ? { choice: o.choice, correct: o.isCorrect, line: !o.isCorrect && i.temptingLine?.trim() ? trimLine(i.temptingLine) : null } : null,
    where,
    criterion: i.criterion?.trim() ? i.criterion.trim() : null,
    recheck: o ? { days: recheckIntervalDays(o), date: formatRecheckDay(recheckDate(o, i.now)) } : null,
  }
}
