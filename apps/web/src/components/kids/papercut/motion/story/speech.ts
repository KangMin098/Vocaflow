// apps/web/src/components/kids/papercut/motion/story/speech.ts
import sounds from './speech.json'

// 24 kHz PCM에서 50 ms마다 읽은 실효값을 해당 녹음 최고치의 0~9로 맞춘다.
export type Voice = { key: string; seconds: number; energy?: string; clip: string }
export type Playback = { clip: string; currentTime: number; playing: boolean }
export const storyVoice = (text: string): Voice | undefined => (sounds.story as Record<string, Voice>)[text]
export const habitVoice = (word: string): Voice | undefined => (sounds.habits as Record<string, Voice>)[word]
export function mouthOpen(voice: Voice | undefined, playback: Playback | undefined) {
  if (!voice || !playback?.playing || voice.clip !== playback.clip) return false
  const t = playback.currentTime
  if (!(t>=0 && t<voice.seconds)) return false
  return voice.energy ? Number(voice.energy[Math.floor(t*20)]) >= 2 : t % .23 < .13
}
