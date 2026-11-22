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
  /** 기준 한 줄 — 담았으면 내 말로 고친 문장, 아니면 이 문항의 기준 문장(criterion.statement) · 자료가 없으면 null */
  criterion: string | null
  /** 기준을 담았는가 — 생략하면 담은 것으로 본다(기준 문장만 넘기던 호출부) */
  criterionKept?: boolean
  now: Date
}

export interface LoopSummary {
  /** null = 아직 없음 */
  /** line = 끌린 까닭 전체 · short = 한 문장 요약(「①을 고른 까닭: …」) */
  why: { choice: number; correct: boolean; line: string | null; short: string | null } | null
  where: string | null
  criterion: string | null
  criterionKept: boolean
  recheck: { days: 1 | 3 | 7; date: string } | null
}

const trimLine = (t: string) => {
  const s = t.replace(/\*\*(.+?)\*\*/g, '$1').trim()
  return s
}

const SHORT_MAX = 70
const CUT_WINDOW = 100

/** 끌린 까닭 한 문장 — 첫 문장, 길면 앞쪽의 자연스러운 이음 끝(「…서,」 「…고,」 · 쉼표)에서 끊는다. 끊을 곳이 없으면 첫 문장 그대로 */
export function temptingShort(line: string): string {
  const s = trimLine(line).replace(/\s+/g, ' ')
  const m = s.match(/^.+?[.!?](?=\s|$)/)
  const first = (m ? m[0] : s).trim()
  if (first.length <= SHORT_MAX) return first
  const head = first.slice(0, CUT_WINDOW)
  const joins = [...head.matchAll(/(?:서|고|며|면|니|지만|는데),\s/g)]
  const cut = joins.length ? joins[joins.length - 1]! : null
  if (cut && cut.index != null && cut.index >= 12) return head.slice(0, cut.index + cut[0].length - 2).trim()
  const comma = head.lastIndexOf(', ')
  if (comma >= 20) return head.slice(0, comma).trim()
  return first
}

export function loopSummary(i: LoopSummaryInput): LoopSummary {
  const o = i.outcome
  const where = i.answerSentences.length ? `${[...i.answerSentences].sort((a, b) => a - b).map((n) => n + 1).join(' · ')}번째 문장` : null
  return {
    why: o ? (() => {
      const line = !o.isCorrect && i.temptingLine?.trim() ? trimLine(i.temptingLine) : null
      return { choice: o.choice, correct: o.isCorrect, line, short: line ? temptingShort(line) : null }
    })() : null,
    where,
    criterion: i.criterion?.trim() ? i.criterion.trim() : null,
    criterionKept: i.criterion?.trim() ? i.criterionKept ?? true : false,
    recheck: o ? { days: recheckIntervalDays(o), date: formatRecheckDay(recheckDate(o, i.now)) } : null,
  }
}
