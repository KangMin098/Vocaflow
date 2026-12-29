// lib/play-content/voice.ts
import index from './voice-g1.json'
import wordIndex from './voice-g1-words.json'
import { sfxEnabled } from './sfx'
import { checkProductionAudio, isProductionNodeEnv } from '@/lib/play-factory/audio-provenance'
import { OPENAI_VOICE, openaiOverride, type OpenaiVoiceIndex } from './voice-openai'

/**
 * everyEn Play 원어 음성 voice-g1(Gemini TTS · scripts/kids/voice/cast.json).
 * 받아쓰기 검증을 통과한 클립만 색인에 있고, 없는 소리는 원래 녹음을 그대로 쓴다.
 */
type VoiceIndex = { swap: Record<string, string>; cheers: Record<string, string[]>; guide?: Record<string, string>; word?: Record<string, string>; sha256?: Record<string, string> }
type WordIndex = { revision?: string; word?: Record<string, string>; sha256?: Record<string, string> }

/**
 * 낱말 색인은 따로 만든 voice-g1-words.json(scripts/kids/voice/queue/word-index.mjs)에서 함께 읽는다.
 * 같은 판(revision)일 때만 합치고, voice-g1.json 에 같은 키가 있으면 그쪽이 먼저다.
 */
export function withWordIndex(base: VoiceIndex & { revision?: string }, words: WordIndex): VoiceIndex {
  if (!words.word || !Object.keys(words.word).length || words.revision !== base.revision) return base
  return { ...base, word: { ...words.word, ...(base.word ?? {}) }, sha256: { ...(words.sha256 ?? {}), ...(base.sha256 ?? {}) } }
}
/**
 * 소리 길 결정(PLAY_M7_DECISIONS 맨 위 · R34) — 운영(NODE_ENV production)에서는 Gemini 로 만든 색인을 쓰지 않는다.
 * 색인에 운영 소리 관문(checkProductionAudio)에 걸리는 클립이 하나라도 있으면 빈 색인 — 원래 녹음 · 글자로 돌아간다.
 * 개발 · 시험 환경은 그대로 쓴다.
 */
export function voiceForEnv<T extends VoiceIndex & { revision?: string }>(voice: T, nodeEnv: string | undefined): VoiceIndex & { revision?: string } {
  if (!isProductionNodeEnv(nodeEnv) || checkProductionAudio(voice, 'prod', 'read').ok) return voice
  return { revision: voice.revision, swap: {}, cheers: {} }
}
const VOICE = voiceForEnv(withWordIndex(index as unknown as VoiceIndex & { revision?: string }, wordIndex as WordIndex), process.env.NODE_ENV)

/**
 * 틀 주소: 37차 OpenAI cedar 색인(voice-openai.ts)이 먼저 — 그 클립 주소, 일부러 조용한 자리는 ''(틀 것 없음 · Gemini 로 돌아가지 않는다).
 * 색인 밖이면 voice-g1 swap, 그것도 없으면 원래 경로.
 */
export function voiceSrc(src: string, voice: VoiceIndex = VOICE, openai: OpenaiVoiceIndex = OPENAI_VOICE): string {
  const o = openaiOverride(src, openai)
  if (o === 'silent') return ''
  if (o) return o.url
  return voice.swap[src] ?? src
}

/**
 * 책별 이끎 소리(guide/<bookId>-open 꼴 · GuideVoice 의 값). 원래 녹음이 없는 새 소리라
 * 바꿔 끼우지 않고 색인 guide 에서 바로 찾는다. 검증 통과한 클립이 없으면 null(소리 없이 글로).
 */
export function guideClipSrc(id: string | undefined, voice: VoiceIndex = VOICE): string | null {
  return (id && voice.guide?.[id]) || null
}

/** 낱말 클립(계약 판 3 §7: word/<w> · word/<w>@<bookId>). 색인 word 에 없으면 null — 글자만. */
export function wordClipSrc(id: string | undefined, voice: VoiceIndex = VOICE, openai: OpenaiVoiceIndex = OPENAI_VOICE): string | null {
  const src = (id && voice.word?.[id]) || null
  // 37차에서 받아 적기를 못 넘은 낱말(조용한 자리)은 단추 소리도 없다 — 옛 Gemini 클립을 틀지 않는다.
  return src && openaiOverride(src, openai) === 'silent' ? null : src
}

/**
 * 들으며 읽기에서 누른 낱말의 클립(28차): 그 책 판 word/<기본형>@<bookId> → 공용 색인 word/<쓰인 꼴>(소문자) → word/<기본형>.
 * 공용 색인(voice-g1-words.json)은 쓰인 꼴 키라 「sees」 는 sees 클립을, 없으면 see 클립을 튼다. 셋 다 없으면 null.
 */
export function pressWordClip(lemma: string, surface: string, bookId: string, lookup: (id: string) => string | null = id => wordClipSrc(id)): string | null {
  const plain = surface.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z']/g, '')
  return lookup(`word/${lemma}@${bookId}`) ?? (plain ? lookup(`word/${plain}`) : null) ?? lookup(`word/${lemma}`)
}

/**
 * 수 이어 세기 클립(계약 판 5 §15): 색인 clips['count/1-<n>'] 이 있으면 /kids/media/<revision>/count/1-<n>.wav, 없으면 null(글자만).
 * n 번째를 누르면 1부터 n 까지 이어 센 소리를 튼다.
 */
export function countClipSrc(n: number, voice: VoiceIndex = VOICE): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 20) return null
  const v = voice as VoiceIndex & { revision?: string; clips?: Record<string, unknown> }
  const id = `count/1-${n}`
  return v.clips?.[id] && v.revision ? `/kids/media/${v.revision}/${id}.wav` : null
}

/** 해시 대조용 색인(계약 판 3 §7 sha256 맵 · 생성 기록 clips[id].sha256) */
export function voiceHashIndex(voice: VoiceIndex = VOICE): { sha256?: Record<string, string>; clips?: Record<string, { sha256?: string }> } {
  const v = voice as VoiceIndex & { sha256?: Record<string, string>; clips?: Record<string, { sha256?: string }> }
  return { sha256: v.sha256, clips: v.clips }
}

export type CheerMoment = 'finish' | 'best' | 'combo' | 'gift'
/** 순간마다 응원 목소리를 돌아가며 고른다(같은 말만 반복하지 않게). */
export function cheerSrc(moment: CheerMoment, turn: number, voice: VoiceIndex = VOICE): string | null {
  const list = voice.cheers[moment]
  return list?.length ? list[turn % list.length] : null
}

const turns: Partial<Record<CheerMoment, number>> = {}
let cheering: HTMLAudioElement | null = null
/** 핍의 영어 응원 한마디. 효과음 끄기를 따르고, 낱말 소리를 끊지 않게 따로 재생한다. */
export function playCheer(moment: CheerMoment): void {
  if (typeof window === 'undefined' || !sfxEnabled()) return
  const turn = turns[moment] ?? 0
  const src = cheerSrc(moment, turn)
  if (!src) return
  turns[moment] = turn + 1
  try { cheering?.pause(); cheering = new Audio(src); cheering.volume = 0.85; void cheering.play().catch(() => {}) } catch { /* 소리 실패는 놀이를 막지 않는다 */ }
}
