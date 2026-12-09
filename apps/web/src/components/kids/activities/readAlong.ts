// apps/web/src/components/kids/activities/readAlong.ts
// 책 낭독 따라 읽기: 정렬 데이터(문장 + 낱말마다 시작 초)가 있는 쪽만 하이라이트한다. 추정 정렬은 만들지 않는다.
// 데이터는 scripts/kids/book-cues.mts 가 낭독을 같은 음성으로 다시 합성해 공개 파일과 바이트가 같을 때만 만든다.
export type ReadAlongLine = { text: string; cues: readonly number[] }

/** 문장을 낱말 토큰으로(구두점은 붙은 채 보이되 비교 키에서는 뺀다). */
export function lineTokens(text: string): { text: string; key: string }[] {
  return text.split(/\s+/).filter(Boolean).map(token => ({ text: token, key: token.toLowerCase().replace(/[^a-z0-9']/g, '') }))
}

/** 토큰마다 시작 초가 하나씩, 0 이상·오름차순일 때만 유효. */
export function validReadAlong(line: ReadAlongLine): boolean {
  if (typeof line?.text !== 'string' || !line.text.trim() || line.text.length > 600 || !Array.isArray(line.cues)) return false
  if (line.cues.length !== lineTokens(line.text).length) return false
  return line.cues.every((at, index) => Number.isFinite(at) && at >= 0 && (index === 0 || at > line.cues[index - 1]))
}

/** 재생 위치(초)에 읽고 있는 토큰 번호. 첫 시작 전이면 null. */
export function activeToken(cues: readonly number[], seconds: number): number | null {
  let active: number | null = null
  for (let index = 0; index < cues.length; index++) { if (cues[index] <= seconds) active = index; else break }
  return active
}
