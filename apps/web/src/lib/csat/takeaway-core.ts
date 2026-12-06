// apps/web/src/lib/csat/takeaway-core.ts
//
// 가져갈 한 줄 — 타입 · 순수 함수만(원장 import 없음). 한 줄 자료는 서버(`./takeaway`)가 공개 뒤 reveal.ledger.takeaway 로 넘긴다.

export interface TakeawayDecoy {
  text: string
  /** 틀린 조각을 골랐을 때 강의 자막이 말하는 한 문장 */
  why: string
}

export interface TakeawayFill {
  /** 비울 두 곳 — [본질 마디 안 낱말, 방법 마디 안 낱말] · 한 줄 안에 한 번씩만 나오는 글자 */
  holes: [string, string]
  decoys: TakeawayDecoy[]
}

/** 원장에서 온 유형 기준 — 화면이 「가져갈 한 줄」 옆에 보여 줄 수 있는 칸 */
export interface TakeawayCriteria {
  essence: string
  entry: string
  steps: string[]
  lureAsks: string[]
}

export interface Takeaway {
  core: string
  method: string
  line: string
  but: string
  /** 조건 갈래 맺음(검수 세션 19:45 KST ㉮) — 조건 갈래로 푼 문항의 transform 끝 = `core` + ' ' + `but` */
  conditionLine: string
  /** 조건 갈래별 맺음(원장 takeaway.branches) — 문항 fit.condition(= when)이 맞으면 그 줄이 맺음. `line` = core + ' ' + but_line */
  branchLines: TakeawayBranch[]
  /** 오답은 이 물음으로 — 유형 오답 물음 1위 한 문장 */
  ask: string
  fill?: TakeawayFill
  criteria?: TakeawayCriteria
}

export interface TakeawayBranch {
  when: string
  line: string
}

/**
 * 문항 맺음 — 조건 밖으로 푼 문항은 그 조건(fit.condition) 갈래의 줄, 갈래 줄이 없으면 기본 조건 줄, 그 밖은 한 줄.
 */
export function endingLineFor(t: Takeaway, fit: { fit?: string | null; condition?: string | null } | null | undefined): string {
  if (fit?.fit !== '조건 밖') return t.line
  return t.branchLines.find((b) => b.when === fit.condition)?.line ?? t.conditionLine
}

/** 문항 맺음으로 받을 수 있는 줄 전부 */
export function endingLines(t: Takeaway): string[] {
  return [t.line, t.conditionLine, ...t.branchLines.map((b) => b.line)]
}

export type LinePart = { kind: 'text'; text: string } | { kind: 'hole'; text: string; n: number }

/**
 * 한 줄을 글자 · 빈칸 조각으로 나눈다. `holes` 중 비울 것만(`open` 순번) 빈칸이 되고 나머지는 글자로 남는다.
 * 빈칸 글자가 줄에 없으면 그 빈칸은 건너뛴다(빈 장면이 되지 않게 — 회귀가 자료 쪽을 막는다).
 */
export function lineParts(line: string, holes: readonly string[], open: readonly number[] = holes.map((_, i) => i)): LinePart[] {
  const spots = open
    .map((n) => ({ n, text: holes[n], at: holes[n] ? line.indexOf(holes[n]) : -1 }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at)
  const out: LinePart[] = []
  let i = 0
  for (const s of spots) {
    if (s.at < i) continue
    if (s.at > i) out.push({ kind: 'text', text: line.slice(i, s.at) })
    out.push({ kind: 'hole', text: s.text, n: s.n })
    i = s.at + s.text.length
  }
  if (i < line.length) out.push({ kind: 'text', text: line.slice(i) })
  return out
}

/** 「내 기준」 저장 태그의 씨앗 — 같은 유형이면 문항이 달라도 같은 줄로 모인다(출처 · 사례만 늘어난다) */
export function takeawayTagSeed(typeId: string, t: Takeaway): string {
  return `takeaway|${typeId}|${t.line}`
}
