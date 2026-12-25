// apps/web/src/components/csat/bundle/caption-sentences.ts
//
// 자막은 한 번에 한 문장(지시문 9 §2) — 큐의 말 토막을 문장으로 나누고, 문장마다 보일 시간(큐 길이를 글자 수로 나눔)을 붙인다.
// 「 」 속말 안의 마침표에서는 자르지 않는다. 영어 토막은 그 자리의 한국어 문장에 붙는다.

export interface CaptionSeg {
  lang: string
  text: string
  /** 화면에 보일 글자가 소리 글자와 다르면 이것을 쓴다 */
  show?: string
}

export interface CaptionSentence {
  segs: CaptionSeg[]
  /** 이 문장이 띠에 머무는 시간(ms) */
  ms: number
}

/** 한국어 글을 문장 끝(. ? ! …)에서 자른다 — 「 」 안은 자르지 않는다. 끝 문장이 아닌 조각은 다음 토막과 이어진다. */
function splitKo(text: string): { pieces: string[]; open: boolean } {
  const pieces: string[] = []
  let depth = 0
  let buf = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    buf += ch
    if (ch === '「') depth++
    else if (ch === '」') depth = Math.max(0, depth - 1)
    else if (depth === 0 && /[.?!…]/.test(ch)) {
      const next = text[i + 1]
      if (next === undefined || /\s/.test(next)) {
        pieces.push(buf)
        buf = ''
      }
    }
  }
  const open = buf.trim().length > 0
  if (open) pieces.push(buf)
  return { pieces, open }
}

export function captionSentences(segments: readonly CaptionSeg[], totalMs: number): CaptionSentence[] {
  const out: CaptionSeg[][] = [[]]
  for (const g of segments) {
    if (g.lang === 'en-US') {
      out[out.length - 1].push(g)
      continue
    }
    const { pieces, open } = splitKo(g.show ?? g.text)
    pieces.forEach((p, k) => {
      const t = p.trim()
      if (t) out[out.length - 1].push({ lang: g.lang, text: t })
      const closed = k < pieces.length - 1 || !open
      if (closed && out[out.length - 1].length) out.push([])
    })
  }
  const sentences = out.filter((s) => s.length)
  const weight = (s: CaptionSeg[]) => Math.max(1, s.reduce((n, g) => n + g.text.length, 0))
  const sum = sentences.reduce((n, s) => n + weight(s), 0)
  return sentences.map((segs) => ({ segs, ms: sum ? (Math.max(0, totalMs) * weight(segs)) / sum : 0 }))
}
