// apps/web/src/lib/play-content/sentences.ts
// 책 쪽 글을 문장·낱말로 나눈다(PLAY_TTS_DESIGN §15 재생 단위). 순수 함수.

export interface SentenceTiming { start: number; end: number }

/** 쪽 글 → 문장들. 마침표·물음표·느낌표(닫는 따옴표 포함) 뒤에서 끊는다. 빈 글은 []. */
export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const parts = clean.match(/[^.!?]+(?:[.!?]+["'”’)]*|$)/g) ?? [clean]
  return parts.map(part => part.trim()).filter(Boolean)
}

/** 문장 → 낱말 토큰(문장부호는 낱말에 붙여 둔다 — 화면에 그대로 보인다). */
export function sentenceWords(sentence: string): string[] {
  return sentence.split(/\s+/).filter(Boolean)
}

/** 화면 표시용 낱말에서 소리 찾기용 꼴(소문자, 앞뒤 문장부호 제거). */
export function wordKey(token: string): string {
  return token.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '')
}

/**
 * 지금 소리 위치(초)에서 불이 켜질 문장. 문장 시각(계약 판 2)이 없으면 쪽 소리가 도는 동안 모든 문장(-1 = 쪽 전체).
 * 시각이 있으면 그 구간에 든 문장, 없으면 null.
 */
export function activeSentence(timings: readonly SentenceTiming[] | null | undefined, seconds: number): number | null {
  if (!timings || !timings.length) return -1
  const i = timings.findIndex(t => seconds >= t.start && seconds < t.end)
  return i < 0 ? null : i
}

/** 따라 읽기 멈춤 길이(ms): 문장 길이 × 비율. 길이를 모르면 낱말 수로 어림(낱말당 0.45초). */
export function echoPauseMs(clipSeconds: number | null, words: number, ratio: number): number {
  const seconds = clipSeconds && Number.isFinite(clipSeconds) && clipSeconds > 0 ? clipSeconds : Math.max(1, words) * 0.45
  return Math.round(seconds * ratio * 1000)
}

/** 섬별 기본 방식(TTS §16): 섬 1~2 듣기, 3~4 같이 읽기, 5~6 혼자 읽기. */
export function defaultReadMode(island: number): 'listen' | 'together' | 'alone' {
  return island <= 2 ? 'listen' : island <= 4 ? 'together' : 'alone'
}
