// apps/web/src/components/csat/theater/paper-lure.ts
// 대조 지문 위 「내가 끌린 구절」 자리 — 분석 자료(끌린 까닭)에 인용된 영어 구절을 지문에서 찾아 그 부분 문자열만 점선으로.
//   못 찾으면 끌린 선지가 기대는 문장 전체. 정답 근거와 겹치는 자리는 빼고(근거 초록이 우선), 겹침 우선순위는 ItemPaper.toneParts 가 지킨다.

export interface TextRange { start: number; end: number }

/** 한국어 설명 안의 영어 인용 구절(두 낱말 이상) — 긴 것부터 */
export function englishPhrases(text: string): string[] {
  const found = text.match(/[A-Za-z][A-Za-z'’-]*(?:[ ,]+[A-Za-z][A-Za-z'’-]*)+/g) ?? []
  const clean = found.map((s) => s.replace(/[ ,]+$/, '').trim()).filter((s) => s.split(/\s+/).length >= 2)
  return [...new Set(clean)].sort((a, b) => b.length - a.length)
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** 구절을 지문에서 찾는다 — 대소문자 · 줄바꿈/공백 차이는 무시 */
export function findPhrase(passage: string, phrase: string): TextRange[] {
  const words = phrase.split(/[\s,]+/).filter(Boolean).map(escape)
  if (!words.length) return []
  const re = new RegExp(`(?<![A-Za-z])${words.join('[\\s,]+')}(?![A-Za-z])`, 'gi')
  return [...passage.matchAll(re)].map((m) => ({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }))
}

const overlaps = (a: TextRange, b: TextRange) => a.start < b.end && b.start < a.end

/** 범위들에서 빼기 범위를 잘라 낸다 */
export function subtractRanges(ranges: readonly TextRange[], cut: readonly TextRange[]): TextRange[] {
  let out = [...ranges]
  for (const c of cut) {
    out = out.flatMap((r) => (!overlaps(r, c) ? [r] : [
      ...(r.start < c.start ? [{ start: r.start, end: c.start }] : []),
      ...(r.end > c.end ? [{ start: c.end, end: r.end }] : []),
    ]))
  }
  return out
}

/**
 * 끌린 구절 자리 — 영어 인용 구절 중 정답 근거 밖에서 찾히는 가장 긴 것(끌린 선지 문장 안 우선).
 * 못 찾으면 끌린 선지 문장 전체(정답 근거와 겹치는 부분은 뺀다).
 */
export function lureRanges(o: { passage: string | null | undefined; tempting: readonly string[]; lureSentences: readonly TextRange[]; answer: readonly TextRange[] }): TextRange[] {
  const passage = o.passage ?? ''
  if (passage) {
    const hits = englishPhrases(o.tempting.join(' '))
      .flatMap((p) => findPhrase(passage, p))
      .filter((r) => !o.answer.some((a) => overlaps(a, r)))
    if (hits.length) {
      const inLure = hits.filter((r) => o.lureSentences.some((s) => s.start <= r.start && s.end >= r.end))
      const pool = inLure.length ? inLure : hits
      return [pool.reduce((best, r) => (r.end - r.start > best.end - best.start ? r : best))]
    }
  }
  return subtractRanges(o.lureSentences, o.answer)
}
