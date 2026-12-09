// apps/web/src/components/kids/activities/readAlong.ts
// 책 낭독 따라 읽기: 정렬 데이터(문장 + 낱말별 시작 초)가 있는 쪽만 하이라이트한다. 추정 정렬은 만들지 않는다.
export type ReadAlongLine = { text: string; cues: readonly { wordIndex: number; at: number }[] }

/** 시작 초가 0 이상·오름차순이고 낱말 번호가 쪽 낱말 안에 있으며, 그 낱말이 문장에 실제로 있을 때만 유효. */
export function validReadAlong(line: ReadAlongLine, words: readonly { word: string }[]): boolean {
  if (typeof line.text !== 'string' || !line.text.trim() || line.text.length > 200 || !Array.isArray(line.cues) || !line.cues.length) return false
  const tokens = new Set(lineTokens(line.text).map(token => token.key))
  return line.cues.every((cue, index) => Number.isInteger(cue.wordIndex) && cue.wordIndex >= 0 && cue.wordIndex < words.length
    && Number.isFinite(cue.at) && cue.at >= 0 && (index === 0 || cue.at > line.cues[index - 1].at)
    && tokens.has(words[cue.wordIndex].word.toLowerCase()))
}

/** 재생 위치(초)에 해당하는 낱말 번호. 첫 시작 전이면 null. */
export function activeCue(cues: ReadAlongLine['cues'], seconds: number): number | null {
  let active: number | null = null
  for (const cue of cues) { if (cue.at <= seconds) active = cue.wordIndex; else break }
  return active
}

/** 문장을 낱말 토큰으로(구두점은 붙은 채 보이되 비교 키에서는 뺀다). */
export function lineTokens(text: string): { text: string; key: string }[] {
  return text.split(/\s+/).filter(Boolean).map(token => ({ text: token, key: token.toLowerCase().replace(/[^a-z']/g, '') }))
}
