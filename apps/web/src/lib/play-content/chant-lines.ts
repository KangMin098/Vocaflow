// apps/web/src/lib/play-content/chant-lines.ts
import { validReadAlong, type ReadAlongLine } from '@/components/kids/activities/readAlong'
import manifest from './chant-lines.json'

/** 낱말 묶음 → 챈트 가사(각 낱말 세 번 + 「a, b and c」). 낱말만 되풀이하고 'and' 만 잇는다(새 낱말을 가르치지 않는다). */
export function chantLyric(words: readonly string[]): string {
  if (words.length < 2) return ''
  const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)
  const repeat = words.map(word => `${cap(word)}, ${word}, ${word}!`).join(' ')
  const list = `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
  return `${repeat} ${cap(list)}!`
}

/** 공개 소리 경로: 묶음 낱말을 이은 이름(소문자·영숫자만). 모노 MP3(설치 음성 합성 → ffmpeg). */
export function chantAudio(words: readonly string[]): string {
  return `/kids/media/chants/${words.map(word => word.toLowerCase().replace(/[^a-z0-9]/g, '')).join('-')}.mp3`
}

type Entry = { text: string; cues: number[]; sha256: string }
const LINES = (manifest as { lines: Record<string, Entry> }).lines

/** 구운 소리와 정렬이 있고, 가사가 지금 묶음에서 다시 만든 가사와 같을 때만 돌려준다. */
export function chantLine(words: readonly string[], lines: Record<string, Entry> = LINES): { audio: string; line: ReadAlongLine } | null {
  const audio = chantAudio(words), entry = lines[audio]
  if (!entry || entry.text !== chantLyric(words)) return null
  const line = { text: entry.text, cues: entry.cues }
  return validReadAlong(line) ? { audio, line } : null
}
