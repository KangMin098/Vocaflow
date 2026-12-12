// lib/play-content/voice.ts
import index from './voice-g1.json'
import { sfxEnabled } from './sfx'

/**
 * everyEn Play 원어 음성 voice-g1(Gemini TTS · scripts/kids/voice/cast.json).
 * 받아쓰기 검증을 통과한 클립만 색인에 있고, 없는 소리는 원래 녹음을 그대로 쓴다.
 */
type VoiceIndex = { swap: Record<string, string>; cheers: Record<string, string[]> }
const VOICE = index as unknown as VoiceIndex

export function voiceSrc(src: string, voice: VoiceIndex = VOICE): string {
  return voice.swap[src] ?? src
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
