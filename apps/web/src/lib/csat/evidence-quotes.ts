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

const numOf = (c: string) => CIRCLED.indexOf(c as (typeof CIRCLED)[number]) + 1

/** 번호 묶음 글자(「②·③」 「①~③」 「2번」) → 번호들 */
function numsOf(group: string): number[] {
  const out: number[] = []
  const range = /^([①②③④⑤])\s*[~∼]\s*([①②③④⑤])$/.exec(group.trim())
  if (range) { for (let n = numOf(range[1]!); n <= numOf(range[2]!); n++) out.push(n); return out }
  for (const x of group.matchAll(/[①②③④⑤]|[1-5](?=\s*번)/g)) {
    const n = /[1-5]/.test(x[0]) ? Number(x[0]) : numOf(x[0])
    if (!out.includes(n)) out.push(n)
  }
  return out
}

/** 문장 머리의 선지 번호 — 「②는」 「②·③은」 「①~③은」 「④ 'stronger'는」 「2번」. 뒤가 글자 · 조사 · 빈칸 · 쉼표여야 한다 */
const LEAD = /^(?:(?:가장\s*(?:매력적인|헷갈리는|그럴듯한)\s*)?(?:오답\s*(?:인\s*)?)?)(?:[①②③④⑤](?:\s*(?:[·,、~∼]|와|과|및)\s*[①②③④⑤])*(?:\s*번)?|[1-5]\s*번)(?=[은는도의이가과와,\s]|$)/

/** 해설 글 안에서 정답 번호를 읽는다 — 「정답 ③」 「정답은 ⑤번」 「③이 정답」 꼴만. 둘 이상이 다르게 읽히면 null */
export function answerNumberOf(text: string): number | null {
  const found = new Set<number>()
  for (const m of text.matchAll(/정답\s*(?:은|는)?\s*[:：]?\s*([①②③④⑤]|[1-5](?=\s*번))/g)) found.add(/[1-5]/.test(m[1]!) ? Number(m[1]) : numOf(m[1]!))
  // 「③이 정답」 · 「③이 제목으로 알맞다」 · 「⑤가 요지로 적절하다」 · 「②가 가장 알맞다」 (「가장 매력적인 오답」 은 아니다)
  for (const m of text.matchAll(/([①②③④⑤]|[1-5](?=\s*번))\s*(?:번)?\s*(?:이|가)\s*(?:정답|(?:글의\s*)?(?:제목|주제|요지|주장|목적|심경|의미|뜻)(?:으로|로)?\s*(?:가장\s*)?(?:알맞|적절)|(?:가장\s*)?(?:알맞|적절))/g)) found.add(/[1-5]/.test(m[1]!) ? Number(m[1]) : numOf(m[1]!))
  // 「③이 주제다」 · 「⑤가 요지이다」 · 「① 이 주장이다」 (문장 끝 — 「…라면」 처럼 이어지는 것은 아니다)
  for (const m of text.matchAll(/([①②③④⑤])\s*(?:이|가)\s*(?:글의\s*)?(?:제목|주제|요지|주장|목적|심경)(?:이)?다(?=[.\s]|$)/g)) found.add(numOf(m[1]!))
  // 「따라서 ③.」
  for (const m of text.matchAll(/따라서\s*([①②③④⑤])\s*[.。]/g)) found.add(numOf(m[1]!))
  return found.size === 1 ? [...found][0]! : null
}

/** 조각 안에서 쉼표 · 가운뎃점 뒤에 이어지는 번호(「…없고, ③은」) — 같은 조각이 그 번호도 다룬다 */
function innerNumsOf(piece: string): number[] {
  const out: number[] = []
  for (const m of piece.matchAll(/[,·、]\s*([①②③④⑤])(?=\s*(?:번\s*)?[은는도의이가과와,\s'"‘“])/g)) {
    const n = numOf(m[1]!)
    if (!out.includes(n)) out.push(n)
  }
  return out
}

/** 조각 목록(첫 조각 = 정답 까닭) → 번호별 조각. 같은 번호가 떨어진 조각에 나오면 null, 붙어 있으면 이어 붙인다 */
function choicesOf(text: string, starts: number[], nums: number[][]): Record<number, string> | null {
  const at = new Map<number, number[]>()
  nums.forEach((ns, i) => { for (const n of ns) at.set(n, [...(at.get(n) ?? []), i]) })
  const choices: Record<number, string> = {}
  for (const [n, idx] of at) {
    for (let k = 1; k < idx.length; k++) if (idx[k] !== idx[k - 1]! + 1) return null
    const s = starts[idx[0]!]!, e = idx[idx.length - 1]! + 1 < starts.length ? starts[idx[idx.length - 1]! + 1]! : text.length
    choices[n] = text.slice(s, e).trim()
  }
  return choices
}

/** 문장 시작 자리(0 과 . ? ! 다음 빈칸 뒤) */
function sentenceStarts(text: string): number[] {
  const out = [0]
  for (const m of text.matchAll(/[.?!。]["”'’)]*\s+/g)) {
    const at = m.index! + m[0].length
    if (at < text.length) out.push(at)
  }
  return out
}

/** 표지 없는 해설 — 문장 머리의 선지 번호로 자른다(「…①이 정답이다. ②는 … ③은 …」) */
function splitBySentence(text: string): SplitExplanation | null {
  const answerN = answerNumberOf(text)
  const starts: number[] = []
  const nums: number[][] = []
  for (const s of sentenceStarts(text)) {
    const m = LEAD.exec(text.slice(s))
    if (!m) continue
    const lead = numsOf(m[0])
    if (lead.length === 0) continue
    if (answerN === null) return null // 정답 번호를 못 읽으면 선지 조각을 정할 수 없다 — 자르지 않는다
    if (lead.length === 1 && lead[0] === answerN) {
      if (starts.length) return null // 선지 조각 뒤의 정답 문장 — 정답 까닭 쪽에 붙일 수 없다
      continue // 정답 번호로 시작하는 문장은 정답 까닭 쪽
    }
    starts.push(s)
    nums.push(lead)
  }
  if (starts.length === 0) return null
  const answer = text.slice(0, starts[0])
  if (!answer.trim()) return null
  const pieces = starts.map((s, i) => text.slice(s, i + 1 < starts.length ? starts[i + 1] : text.length))
  const all = nums.map((ns, i) => [...new Set([...ns, ...innerNumsOf(pieces[i]!)])].filter((n) => n !== answerN))
  const choices = choicesOf(text, starts, all)
  if (!choices || Object.keys(choices).length === 0) return null
  return { answer: answer.trim(), marker: '', choices, pieces: [answer, ...pieces] }
}

export function splitExplanation(text: string | null | undefined): SplitExplanation | null {
  if (!text) return null
  const mm = MARKER.exec(text)
  if (!mm) return splitBySentence(text)
  if (mm.index === 0) return null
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
  const pieces: string[] = [answer, mm[0]]
  for (let i = 0; i < groups.length; i++) pieces.push(rest.slice(groups[i]!.at, i + 1 < groups.length ? groups[i + 1]!.at : rest.length))
  // 같은 번호가 붙은 조각에 이어 나오면 하나로 · 떨어져 나오면 어느 쪽이 그 선지의 까닭인지 정할 수 없다(null)
  const choices = choicesOf(rest, groups.map((g) => g.at), groups.map((g) => g.nums))
  if (!choices) return null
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
