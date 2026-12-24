// apps/web/src/lib/play-content/guide-dictation.ts
// 단계 E — 책 끝에서 고르면 하는 받아쓰는 활동 셋(PLAY_TTS_DESIGN §16 · TTS 지시 §E).
// 듣고 낱말 쓰기(글자 조각) · 듣고 문장 만들기(낱말 조각 차례) · 듣고 빈칸 채우기(낱말 셋 중 하나).
// 소리가 과제 그 자체라 처음 한 번 + 다시 듣기 GUIDE_FLOW.dictationReplays 번까지는 도움이 아니다. 그보다 더 들으면 도움 받아 함.
// 판정은 서버가 책 본문으로 다시 한다(클라이언트 값은 응답과 다시 들은 횟수만). 기기 음성 없음 — 쪽 낭독 클립만 쓴다.
import { GUIDE_FLOW } from './guide-flow'
import { normalizeQuotes } from './word-tokens'

export type GuideDictationKind = 'write-word' | 'build-sentence' | 'fill-blank'
export const GUIDE_DICTATION_KINDS: readonly GuideDictationKind[] = ['write-word', 'build-sentence', 'fill-blank']
/** 성장 받기 갈래: 셋 다 쓰기 */
export const DICTATION_RECEIPT_KIND: Record<GuideDictationKind, 'letter-tiles' | 'sentence-build' | 'spell-pick'> = {
  'write-word': 'letter-tiles', 'build-sentence': 'sentence-build', 'fill-blank': 'spell-pick',
}

export interface DictationRecord { kind: GuideDictationKind; page: number; firstResponse: string[]; correct: boolean; assisted: boolean; replays: number }

const WORD = /[A-Za-z]+(?:'[A-Za-z]+)?/g
// 겉 낱말 — 받아쓰기 조각은 글에 보이는 낱말 하나씩(don't 한 조각), 대소문자 유지. 굽은 따옴표는 곧은 ' 로(word-tokens 규칙).
export const wordsOf = (text: string): string[] => normalizeQuotes(text).match(WORD) ?? []

/** 받아쓰기 쪽: 낭독이 있고, 한 문장이며, 낱말 3~7개. 그중 가장 짧은 쪽(같으면 앞쪽). 없으면 -1. */
export function dictationPage(pages: readonly { text: string; audio: string | null }[]): number {
  let best = -1
  let bestLen = Infinity
  pages.forEach((page, index) => {
    const words = wordsOf(page.text)
    const sentences = (page.text.match(/[.!?]+/g) ?? []).length
    if (!page.audio || sentences > 1 || words.length < 3 || words.length > 7) return
    if (words.length < bestLen) { best = index; bestLen = words.length }
  })
  return best
}

interface DictationSource {
  text: string
  audio: string | null
  voice?: readonly { text: string; clear: { url: string } | null }[]
}

/** 화면과 서버가 같은 쪽·문장을 고른다. 판 2는 clear만, 이전 판은 한 문장 쪽 낭독만 쓴다. */
export function dictationSources(pages: readonly DictationSource[], twoVoice = false) {
  return pages.map(page => {
    if (!page.voice && !twoVoice) return { text: page.text, audio: page.audio }
    const clips = (page.voice ?? []).map(s => ({ text: s.text, audio: s.clear?.url ?? null }))
    return clips[dictationPage(clips)] ?? { text: page.text, audio: null }
  })
}

/** 비울 낱말: 세 글자 이상 중 가장 긴 것(같으면 뒤쪽 — 문장 끝 내용어가 많다). */
export function blankIndex(words: readonly string[]): number {
  let at = -1
  words.forEach((word, index) => { if (word.length >= 3 && (at < 0 || word.length >= words[at].length)) at = index })
  return at < 0 ? words.length - 1 : at
}

/** 정해진 차례로 섞는다(같은 책은 늘 같은 섞임 — 시계·난수 없음). 원래 차례와 같으면 한 칸 돌린다. */
export function shuffled<T>(items: readonly T[], seed: string): T[] {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) { h = Math.imul(h ^ i, 16777619) >>> 0; const j = h % (i + 1); [out[i], out[j]] = [out[j], out[i]] }
  if (out.length > 1 && out.every((item, i) => item === items[i])) out.push(out.shift()!)
  return out
}

export interface DictationTask { kind: GuideDictationKind; page: number; shown: (string | null)[]; tiles: string[] }

/** 화면에 줄 과제 — 답은 조각 속에 섞여 있을 뿐 따로 주지 않는다. 빈칸 보기는 같은 책의 다른 낱말 둘. */
export function dictationTask(kind: GuideDictationKind, pages: readonly { text: string; audio: string | null }[], page: number, seed: string): DictationTask | null {
  const words = wordsOf(pages[page]?.text ?? '')
  if (words.length < 3) return null
  const blank = blankIndex(words)
  const target = words[blank]
  if (kind === 'build-sentence') return { kind, page, shown: words.map(() => null), tiles: shuffled(words, seed + kind) }
  if (kind === 'write-word') return { kind, page, shown: words.map((word, i) => (i === blank ? null : word)), tiles: shuffled([...target.toLowerCase()], seed + kind) }
  const others = [...new Set(pages.flatMap(p => wordsOf(p.text)).filter(word => word.length >= 3 && word.toLowerCase() !== target.toLowerCase()))]
  const pick = shuffled(others, seed).slice(0, 2)
  if (pick.length < 2) return null
  return { kind, page, shown: words.map((word, i) => (i === blank ? null : word)), tiles: shuffled([target, ...pick], seed + kind) }
}

/** 서버 판정: 책 본문으로 정답을 다시 만들어 첫 응답과 견준다(대소문자 무시). */
export function judgeDictation(kind: GuideDictationKind, text: string, response: readonly string[]): boolean {
  const words = wordsOf(text)
  if (words.length < 3) return false
  const norm = (list: readonly string[]) => list.map(item => item.toLowerCase())
  const target = words[blankIndex(words)]
  if (kind === 'build-sentence') return norm(response).join(' ') === norm(words).join(' ')
  if (kind === 'write-word') return norm(response).join('') === target.toLowerCase()
  return response.length === 1 && response[0].toLowerCase() === target.toLowerCase()
}

/** 처음 한 번과 다시 듣기 dictationReplays 번까지는 도움이 아니다. */
export const dictationAssisted = (replays: number): boolean => replays > GUIDE_FLOW.dictationReplays
