// apps/web/src/lib/csat/evidence-quotes.ts
// 해설 자르기 · 해설 속 영어 인용의 지문 위치 — 화면(stagedRead · StagedChoice)과 자료 스크립트
// (scripts/textbook/evidence-quotes-derive.mjs)가 같이 쓰는 한 곳. 복사하지 않는다.
// 순수 함수만 둔다(경로 별칭 · 브라우저 · DB 없음) — tsx 로 스크립트에서 바로 읽힌다.
// LLM 을 쓰지 않는다. 문장을 고치거나 지어내지 않는다: 해설의 조각(substring)과 지문에 글자 그대로 있는 구절만.

export type Range = readonly [number, number]

const CIRCLED = ['①', '②', '③', '④', '⑤'] as const

/** 해설을 정답 까닭 · 선지별 까닭으로 — 원문의 조각(substring)만 돌려준다. 이어 붙이면 원문이 된다(마커 「오답:」 포함) */
export interface SplitExplanation {
  /** 「오답」 표지 앞 — 정답의 까닭 */
  answer: string
  /** 「오답:」 표지 그 글자 그대로 */
  marker: string
  /** 선지 번호 → 그 선지를 다룬 조각(여러 번호를 함께 다룬 조각은 그 번호들이 같은 조각을 가리킨다) */
  choices: Record<number, string>
  /** 조각 순서대로(원문 재조립 · 테스트용) */
  pieces: string[]
}

const MARKER = /오답\s*[:：]\s*|오답(?=\s*[①②③④⑤])\s*/

export function splitExplanation(text: string | null | undefined): SplitExplanation | null {
  if (!text) return null
  const mm = MARKER.exec(text)
  if (!mm || mm.index === 0) return null
  const answer = text.slice(0, mm.index)
  if (!answer.trim()) return null
  const restAt = mm.index + mm[0].length
  const rest = text.slice(restAt)
  // 번호 묶음(①·② 처럼 이어진 번호) — 앞이 비었거나 문장 · 구 끝이면 새 조각의 시작
  const groups: { at: number; nums: number[] }[] = []
  const re = /[①②③④⑤](?:\s*[·,、와과및]\s*[①②③④⑤])*/g
  let m: RegExpExecArray | null
  while ((m = re.exec(rest))) {
    const before = rest.slice(0, m.index).trimEnd()
    if (before === '' || /[.。!?;,·)]$/.test(before)) groups.push({ at: m.index, nums: [...m[0].matchAll(/[①②③④⑤]/g)].map((x) => CIRCLED.indexOf(x[0] as (typeof CIRCLED)[number]) + 1) })
  }
  if (groups.length === 0 || groups[0]!.at !== 0) return null
  const choices: Record<number, string> = {}
  const pieces: string[] = [answer, mm[0]]
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]!
    const piece = rest.slice(g.at, i + 1 < groups.length ? groups[i + 1]!.at : rest.length)
    pieces.push(piece)
    for (const n of g.nums) {
      if (choices[n] !== undefined) return null // 같은 번호를 두 조각이 다루면 어느 쪽이 그 선지의 까닭인지 정할 수 없다
      choices[n] = piece.trim()
    }
  }
  return { answer: answer.trim(), marker: mm[0], choices, pieces }
}

/** 해설 속 따옴표 인용 가운데 지문에 글자 그대로(낱말 경계) 있는 것 — 구절과 첫 자리 */
export function quoteMatches(explanation: string | null | undefined, passage: string): { quote: string; start: number; end: number }[] {
  if (!explanation) return []
  const out: { quote: string; start: number; end: number }[] = []
  // 큰따옴표(" " · “ ”)와 작은따옴표(' ' · ‘ ’) — 작은따옴표는 영어 낱말 속 아포스트로피(it's)와 헷갈리지 않게
  // 여는 따옴표 앞이 글자가 아니고 닫는 따옴표 뒤가 글자가 아닐 때만 인용으로 본다
  for (const m of explanation.matchAll(/"([^"]+)"|“([^”]+)”|‘([^’]+)’|(?<![A-Za-z0-9])'([^'\n]+?)'(?![A-Za-z0-9])/g)) {
    const q = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? '').trim()
    if (q.length < 2 || !/[A-Za-z]/.test(q)) continue
    // 낱말 중간에 걸린 것은 빼고(‘state’ 가 restating 안에 걸리지 않게) 낱말 경계에서 맞는 첫 자리
    let at = passage.indexOf(q)
    while (at >= 0 && (/[A-Za-z]/.test(passage[at - 1] ?? '') || /[A-Za-z]/.test(passage[at + q.length] ?? ''))) at = passage.indexOf(q, at + 1)
    if (at >= 0 && !out.some((x) => x.start === at)) out.push({ quote: q, start: at, end: at + q.length })
  }
  return out.sort((a, b) => a.start - b.start)
}

/** 해설 속 인용의 지문 범위(첫 자리) */
export function quoteRanges(explanation: string | null | undefined, passage: string): Range[] {
  return quoteMatches(explanation, passage).map((x) => [x.start, x.end] as const)
}

/** answer_key.evidence_quotes 한 줄 — choice null = 정답의 까닭 쪽, 1~5 = 그 선지를 다룬 해설 조각 쪽 */
export interface EvidenceQuote { quote: string; choice: number | null; start: number; end: number }

/** 해설과 지문에서 근거 구절 목록을 뽑는다 — 해설을 자를 수 있으면 조각별, 못 자르면 전체를 정답 까닭으로 */
export function evidenceQuotesOf(explanation: string | null | undefined, passage: string): EvidenceQuote[] {
  if (!explanation || !passage) return []
  const split = splitExplanation(explanation)
  const out: EvidenceQuote[] = []
  const add = (text: string, choice: number | null) => {
    for (const m of quoteMatches(text, passage)) if (!out.some((x) => x.start === m.start && x.choice === choice)) out.push({ ...m, choice })
  }
  if (!split) add(explanation, null)
  else {
    add(split.answer, null)
    for (const [n, piece] of Object.entries(split.choices)) add(piece, Number(n))
  }
  return out.sort((a, b) => (a.choice ?? 0) - (b.choice ?? 0) || a.start - b.start)
}

/** 저장된 evidence_quotes 를 믿기 전에 다시 잰다 — 지문의 그 자리에 그 글자가 그대로 있는 줄만. 아니면 버린다 */
export function readEvidenceQuotes(raw: unknown, passage: string): EvidenceQuote[] | null {
  if (!Array.isArray(raw)) return null
  const out: EvidenceQuote[] = []
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue
    const r = x as Record<string, unknown>
    const choice = r.choice === null ? null : Number(r.choice)
    if (typeof r.quote !== 'string' || !Number.isInteger(r.start) || !Number.isInteger(r.end)) continue
    if (choice !== null && !(Number.isInteger(choice) && choice >= 1 && choice <= 5)) continue
    if (passage.slice(r.start as number, r.end as number) !== r.quote) continue
    out.push({ quote: r.quote, choice, start: r.start as number, end: r.end as number })
  }
  return out
}
