// apps/web/src/lib/curriculum/excerpt.ts
// 단계 카드의 「이 칸에서 읽히는 글 한 토막」(4차 판정 §0-4-3) — 순수 함수. DB·시계를 읽지 않는다.
// 본문 앞에서 문장 단위로 약 maxWords 낱말을 자르고, 낱말마다 사전 칸(shared_dictionary.v_level)을 붙인다.
// 아는 낱말 = 사전 칸 ≤ 그 칸. 사전에 없는 낱말(고유명사·숫자 등)은 표시하지 않고 비율에서도 뺀다(추정하지 않는다).

export interface ExcerptToken {
  text: string
  /** 낱말이면 소문자 표제 후보, 문장부호·공백이면 null */
  key: string | null
}

export interface MarkedToken {
  text: string
  state: 'known' | 'new' | 'plain'
}

export interface RungExcerpt {
  level: number
  title: string
  tokens: MarkedToken[]
  /** 사전에 있는 낱말 중 아는 낱말 % — 셀 낱말이 없으면 null */
  knownPct: number | null
}

const WORD = /[A-Za-z]+(?:['’][A-Za-z]+)?/g

/** 본문 앞에서 문장 끝을 지켜 약 maxWords 낱말까지 자른다. */
export function cutExcerpt(body: string, maxWords = 40): string {
  const text = body.replace(/\s+/g, ' ').trim()
  if (text === '') return ''
  const sentences = text.match(/[^.!?]+[.!?]+["'’”)]*\s*|[^.!?]+$/g) ?? [text]
  let out = ''
  let words = 0
  for (const s of sentences) {
    const n = (s.match(WORD) ?? []).length
    if (words > 0 && words + n > maxWords) break
    out += s
    words += n
    if (words >= maxWords) break
  }
  if (words > maxWords * 1.5) {
    // 첫 문장이 너무 길면 낱말 수로 자른다
    const parts = out.split(' ')
    out = parts.slice(0, maxWords).join(' ') + ' …'
  }
  return out.trim()
}

export function tokenize(text: string): ExcerptToken[] {
  const out: ExcerptToken[] = []
  let last = 0
  for (const m of text.matchAll(WORD)) {
    const i = m.index ?? 0
    if (i > last) out.push({ text: text.slice(last, i), key: null })
    out.push({ text: m[0], key: m[0].toLowerCase().replace(/’/g, "'") })
    last = i + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last), key: null })
  return out
}

/** 사전 칸 표(소문자 낱말 → v_level)로 낱말에 아는/새 낱말 표시를 붙인다. */
export function markExcerpt(
  level: number,
  title: string,
  tokens: ExcerptToken[],
  dict: ReadonlyMap<string, number>,
): RungExcerpt {
  let counted = 0
  let known = 0
  const marked = tokens.map((t): MarkedToken => {
    if (t.key === null) return { text: t.text, state: 'plain' }
    const v = dict.get(t.key)
    if (v === undefined) return { text: t.text, state: 'plain' }
    counted += 1
    if (v <= level) {
      known += 1
      return { text: t.text, state: 'known' }
    }
    return { text: t.text, state: 'new' }
  })
  return { level, title, tokens: marked, knownPct: counted === 0 ? null : Math.round((known / counted) * 100) }
}

/** 본문을 문장으로 나눈다(공백 정리). */
export function splitSentences(body: string): string[] {
  const text = body.replace(/\s+/g, ' ').trim()
  if (text === '') return []
  return (text.match(/[^.!?]+[.!?]+["'’”)]*\s*|[^.!?]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean)
}

export interface PickOptions {
  minWords?: number
  maxWords?: number
  lo?: number
  hi?: number
  maxNew?: number
}

/**
 * 그 칸의 자가 보이는 토막 고르기(5차 판정 §0-5-1) — 연속 문장 40~60낱말, 커버리지 93~97%, 새 낱말 1~3개.
 * 조건에 맞는 창이 없으면 95%·새 낱말 2개에 가장 가까운 창(실제 % 그대로). 창이 하나도 없으면 첫 문서 앞부분.
 */
export function pickExcerpt(
  level: number,
  docs: readonly { title: string; body: string }[],
  dict: ReadonlyMap<string, number>,
  opts: PickOptions = {},
): RungExcerpt | null {
  const { minWords = 40, maxWords = 60, lo = 93, hi = 97, maxNew = 3 } = opts
  let best: { score: number; ex: RungExcerpt } | null = null
  for (const doc of docs) {
    const sents = splitSentences(doc.body)
    for (let a = 0; a < sents.length; a++) {
      let text = ''
      let words = 0
      for (let b = a; b < sents.length; b++) {
        text = text ? `${text} ${sents[b]}` : sents[b]!
        words += (sents[b]!.match(WORD) ?? []).length
        if (words > maxWords) break
        if (words < minWords) continue
        const ex = markExcerpt(level, doc.title, tokenize(text), dict)
        if (ex.knownPct === null) continue
        const nNew = ex.tokens.filter((t) => t.state === 'new').length
        const fits = ex.knownPct >= lo && ex.knownPct <= hi && nNew >= 1 && nNew <= maxNew
        const score = (fits ? 0 : 1000) + Math.abs(ex.knownPct - (lo + hi) / 2) + Math.abs(nNew - 2) * 2
        if (!best || score < best.score) best = { score, ex }
      }
      if (best && best.score < 1000 && best.score <= 2) return best.ex
    }
  }
  if (best) return best.ex
  const first = docs.find((d) => d.body.trim() !== '')
  return first ? markExcerpt(level, first.title, tokenize(cutExcerpt(first.body, maxWords)), dict) : null
}
