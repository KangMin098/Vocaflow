// apps/web/src/components/csat/goal/v2/stagedRead.ts
//
// 꼭지 풀이의 단계 재생 — 지문 위 「볼 곳」 과 해설 나누기. 전부 순수 함수다(화면 · 채점과 무관).
//   · guideRegionOf: 판단 단계 → 지문에서 밝힐 곳. 유형 규칙으로 정할 수 있는 유형만(GUIDED_TYPES). 답을 알려 주지 않는다.
//   · splitExplanation: 해설 한 문단을 「정답 까닭 / 선지별 까닭」 으로 — 글자를 바꾸지 않고 자르기만 한다. 못 자르면 null.
//   · quoteRanges: 해설 속 큰따옴표 영어 인용이 지문에 글자 그대로 있으면 그 자리. 없으면 밝히지 않는다.
import type { DcpChoicePayload } from '@/lib/learner/dcp'

export type Range = readonly [number, number]

/** 지문 위에서 밝힐 곳 — passage: 지문 안 범위 · choices: 선지 · summary: 요약문 */
export interface GuideRegion { passage: Range[]; choices: boolean; summary: boolean }

/** 볼 곳을 유형 규칙으로 정할 수 있는 유형 — 나머지는 지금 방식(접힌 판단 순서) 그대로 */
export const GUIDED_TYPES = ['implication', 'blank', 'summary', 'content_match', 'irrelevant', 'order_choice'] as const

/** 문장 범위 — 마침표 · 물음표 · 느낌표(닫는 따옴표 · 괄호 포함) 뒤 공백에서 나눈다. 앞뒤 공백은 범위에 넣지 않는다 */
export function sentenceRanges(text: string): Range[] {
  const out: Range[] = []
  const re = /[.!?]["”’)\]]*(?=\s|$)/g
  let start = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length
    pushTrimmed(out, text, start, end)
    start = end
  }
  pushTrimmed(out, text, start, text.length)
  return out
}
function pushTrimmed(out: Range[], text: string, s: number, e: number) {
  while (s < e && /\s/.test(text[s]!)) s++
  while (e > s && /\s/.test(text[e - 1]!)) e--
  if (e > s) out.push([s, e])
}

const BLANK = /_{3,}|\(\s*_+\s*\)|\[\s*_+\s*\]/

/** 단계별 볼 곳. 이 문항에서 규칙의 전제(밑줄 · 빈칸 · 번호 문장 · 문단)가 지문에 없으면 null — 그 문항은 지금 방식으로 */
export function guideRegionsOf(type: string, p: Pick<DcpChoicePayload, 'passage' | 'underline' | 'summarySentence'>): [GuideRegion, GuideRegion, GuideRegion] | null {
  const text = p.passage
  const all: Range[] = [[0, text.length]]
  const sents = sentenceRanges(text)
  const around = (r: Range): Range[] => {
    const i = sents.findIndex(([s, e]) => s <= r[0] && r[1] <= e)
    if (i < 0) return []
    return [sents[i - 1], sents[i + 1]].filter((x): x is Range => !!x)
  }
  const sentenceOf = (r: Range): Range[] => sents.filter(([s, e]) => s <= r[0] && r[1] <= e)
  const R = (passage: Range[], choices = false, summary = false): GuideRegion => ({ passage, choices, summary })
  switch (type) {
    case 'implication': {
      const at = p.underline ? text.indexOf(p.underline) : -1
      if (!p.underline || at < 0) return null
      const u: Range = [at, at + p.underline.length]
      const ctx = around(u)
      if (ctx.length === 0) return null
      // 판단 3은 밑줄을 선지와 견주는 단계 — 밑줄은 또렷하게 둔다
      return [R([u]), R(ctx), R([u], true)]
    }
    case 'blank': {
      const m = BLANK.exec(text)
      if (!m) return null
      const b: Range = [m.index, m.index + m[0].length]
      const own = sentenceOf(b)
      const ctx = around(b)
      if (own.length === 0 || ctx.length === 0) return null
      // 판단 3도 빈칸 문장은 또렷하게 — 선지를 그 문장에 넣어 보는 단계
      return [R(own), R(ctx), R(own, true)]
    }
    case 'summary':
      if (!p.summarySentence) return null
      return [R([], false, true), R(all), R([], true, true)]
    case 'content_match':
      return [R([], true), R(all), R(all, true)]
    case 'irrelevant': {
      // 지문 = 도입 + ①~⑤ 문장(parseBankItem) — 도입은 첫 번호 앞
      const first = text.search(/[①②③④⑤]/)
      if (first <= 0) return null
      const intro: Range[] = []; pushTrimmed(intro, text, 0, first)
      const numbered: Range[] = []; pushTrimmed(numbered, text, first, text.length)
      if (intro.length === 0 || numbered.length === 0) return null
      return [R(intro), R(numbered), R(all)]
    }
    case 'order_choice': {
      // 지문 = 주어진 글 + 빈 줄 + (A) … (B) … (C) … — 주어진 글의 끝 → 각 문단의 첫 문장 → 전체
      const paras = paragraphRanges(text)
      if (paras.length < 4) return null
      const given = paras[0]!
      const lastOfGiven = sents.filter(([s, e]) => given[0] <= s && e <= given[1]).at(-1)
      const heads = paras.slice(1).map((pr) => sents.find(([s, e]) => pr[0] <= s && e <= pr[1])).filter((x): x is Range => !!x)
      if (!lastOfGiven || heads.length < 3) return null
      return [R([lastOfGiven]), R(heads), R(all)]
    }
    default:
      return null
  }
}

/** 빈 줄로 나눈 문단의 범위 */
export function paragraphRanges(text: string): Range[] {
  const out: Range[] = []
  const re = /\r?\n\s*\r?\n/g
  let start = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) { pushTrimmed(out, text, start, m.index); start = m.index + m[0].length }
  pushTrimmed(out, text, start, text.length)
  return out
}

const CIRCLED = ['①', '②', '③', '④', '⑤'] as const
export const circled = (n: number) => CIRCLED[n - 1] ?? String(n)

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

/** 해설 속 큰따옴표 인용 가운데 지문에 글자 그대로 있는 것의 범위(첫 자리). 영어 글자가 없거나 지문에 없으면 뺀다 */
export function quoteRanges(explanation: string | null | undefined, passage: string): Range[] {
  if (!explanation) return []
  const out: Range[] = []
  // 큰따옴표(" " · “ ”)와 작은따옴표(' ' · ‘ ’) — 작은따옴표는 영어 낱말 속 아포스트로피(it's)와 헷갈리지 않게
  // 여는 따옴표 앞이 글자가 아니고 닫는 따옴표 뒤가 글자가 아닐 때만 인용으로 본다
  for (const m of explanation.matchAll(/"([^"]+)"|“([^”]+)”|‘([^’]+)’|(?<![A-Za-z0-9])'([^'\n]+?)'(?![A-Za-z0-9])/g)) {
    const q = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? '').trim()
    if (q.length < 2 || !/[A-Za-z]/.test(q)) continue
    // 낱말 중간에 걸린 것은 빼고(‘state’ 가 restating 안에 걸리지 않게) 낱말 경계에서 맞는 첫 자리
    let at = passage.indexOf(q)
    while (at >= 0 && (/[A-Za-z]/.test(passage[at - 1] ?? '') || /[A-Za-z]/.test(passage[at + q.length] ?? ''))) at = passage.indexOf(q, at + 1)
    if (at >= 0 && !out.some(([s]) => s === at)) out.push([at, at + q.length])
  }
  return out.sort((a, b) => a[0] - b[0])
}

/** 지문을 조각으로 — 밝힐 범위(lit) · 밑줄(underline) 경계에서 자른다. lit 가 null 이면 전부 보통(흐림 없음) */
export interface Piece { text: string; lit: boolean; under: boolean }
export function piecesOf(text: string, lit: Range[] | null, underline: Range | null): Piece[] {
  const cuts = new Set<number>([0, text.length])
  for (const [s, e] of lit ?? []) { cuts.add(s); cuts.add(e) }
  if (underline) { cuts.add(underline[0]); cuts.add(underline[1]) }
  const pts = [...cuts].filter((x) => x >= 0 && x <= text.length).sort((a, b) => a - b)
  const out: Piece[] = []
  for (let i = 0; i + 1 < pts.length; i++) {
    const [s, e] = [pts[i]!, pts[i + 1]!]
    if (e <= s) continue
    const isLit = lit === null ? true : lit.some(([a, b]) => a <= s && e <= b)
    const under = !!underline && underline[0] <= s && e <= underline[1]
    const prev = out.at(-1)
    if (prev && prev.lit === isLit && prev.under === under) prev.text += text.slice(s, e)
    else out.push({ text: text.slice(s, e), lit: isLit, under })
  }
  return out
}
