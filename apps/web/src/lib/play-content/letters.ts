// apps/web/src/lib/play-content/letters.ts
// 글자 섬 알파벳 표 — 26자마다 이름 소리(letter-x.wav)와 「글자. 낱말, 낱말, 낱말.」 낱말 소리(letter-x-words.wav).
// 낱소리(음소)는 TTS 로 믿을 수 없어 첫소리가 같은 쉬운 낱말 세 개로 들려준다. x 는 끝소리(box·fox·six).
// 원본: scripts/kids/letters/media.json · 생성: scripts/kids/letters/generate-letter-audio.ps1 (순수 데이터)

export type LetterKey =
  | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j' | 'k' | 'l' | 'm'
  | 'n' | 'o' | 'p' | 'q' | 'r' | 's' | 't' | 'u' | 'v' | 'w' | 'x' | 'y' | 'z'

export interface LetterEntry {
  letter: LetterKey
  upper: string
  lower: string
  nameAudio: string
  wordsAudio: string
  keywords: readonly [string, string, string]
}

export const LETTERS: readonly LetterEntry[] = [
  { letter: 'a', upper: 'A', lower: 'a', nameAudio: '/kids/media/letters/letter-a.wav', wordsAudio: '/kids/media/letters/letter-a-words.wav', keywords: ['apple', 'ant', 'animal'] },
  { letter: 'b', upper: 'B', lower: 'b', nameAudio: '/kids/media/letters/letter-b.wav', wordsAudio: '/kids/media/letters/letter-b-words.wav', keywords: ['bag', 'bed', 'bus'] },
  { letter: 'c', upper: 'C', lower: 'c', nameAudio: '/kids/media/letters/letter-c.wav', wordsAudio: '/kids/media/letters/letter-c-words.wav', keywords: ['cat', 'cup', 'cap'] },
  { letter: 'd', upper: 'D', lower: 'd', nameAudio: '/kids/media/letters/letter-d.wav', wordsAudio: '/kids/media/letters/letter-d-words.wav', keywords: ['dog', 'duck', 'desk'] },
  { letter: 'e', upper: 'E', lower: 'e', nameAudio: '/kids/media/letters/letter-e.wav', wordsAudio: '/kids/media/letters/letter-e-words.wav', keywords: ['egg', 'elephant', 'end'] },
  { letter: 'f', upper: 'F', lower: 'f', nameAudio: '/kids/media/letters/letter-f.wav', wordsAudio: '/kids/media/letters/letter-f-words.wav', keywords: ['fish', 'fan', 'fox'] },
  { letter: 'g', upper: 'G', lower: 'g', nameAudio: '/kids/media/letters/letter-g.wav', wordsAudio: '/kids/media/letters/letter-g-words.wav', keywords: ['game', 'gift', 'good'] },
  { letter: 'h', upper: 'H', lower: 'h', nameAudio: '/kids/media/letters/letter-h.wav', wordsAudio: '/kids/media/letters/letter-h-words.wav', keywords: ['hat', 'hen', 'hot'] },
  { letter: 'i', upper: 'I', lower: 'i', nameAudio: '/kids/media/letters/letter-i.wav', wordsAudio: '/kids/media/letters/letter-i-words.wav', keywords: ['in', 'ink', 'insect'] },
  { letter: 'j', upper: 'J', lower: 'j', nameAudio: '/kids/media/letters/letter-j.wav', wordsAudio: '/kids/media/letters/letter-j-words.wav', keywords: ['jam', 'jump', 'juice'] },
  { letter: 'k', upper: 'K', lower: 'k', nameAudio: '/kids/media/letters/letter-k.wav', wordsAudio: '/kids/media/letters/letter-k-words.wav', keywords: ['kid', 'king', 'kite'] },
  { letter: 'l', upper: 'L', lower: 'l', nameAudio: '/kids/media/letters/letter-l.wav', wordsAudio: '/kids/media/letters/letter-l-words.wav', keywords: ['lion', 'leg', 'lamp'] },
  { letter: 'm', upper: 'M', lower: 'm', nameAudio: '/kids/media/letters/letter-m.wav', wordsAudio: '/kids/media/letters/letter-m-words.wav', keywords: ['moon', 'map', 'milk'] },
  { letter: 'n', upper: 'N', lower: 'n', nameAudio: '/kids/media/letters/letter-n.wav', wordsAudio: '/kids/media/letters/letter-n-words.wav', keywords: ['nose', 'net', 'nut'] },
  { letter: 'o', upper: 'O', lower: 'o', nameAudio: '/kids/media/letters/letter-o.wav', wordsAudio: '/kids/media/letters/letter-o-words.wav', keywords: ['ox', 'octopus', 'on'] },
  { letter: 'p', upper: 'P', lower: 'p', nameAudio: '/kids/media/letters/letter-p.wav', wordsAudio: '/kids/media/letters/letter-p-words.wav', keywords: ['pig', 'pen', 'pot'] },
  { letter: 'q', upper: 'Q', lower: 'q', nameAudio: '/kids/media/letters/letter-q.wav', wordsAudio: '/kids/media/letters/letter-q-words.wav', keywords: ['queen', 'quick', 'quiet'] },
  { letter: 'r', upper: 'R', lower: 'r', nameAudio: '/kids/media/letters/letter-r.wav', wordsAudio: '/kids/media/letters/letter-r-words.wav', keywords: ['red', 'run', 'rabbit'] },
  { letter: 's', upper: 'S', lower: 's', nameAudio: '/kids/media/letters/letter-s.wav', wordsAudio: '/kids/media/letters/letter-s-words.wav', keywords: ['sun', 'sock', 'sit'] },
  { letter: 't', upper: 'T', lower: 't', nameAudio: '/kids/media/letters/letter-t.wav', wordsAudio: '/kids/media/letters/letter-t-words.wav', keywords: ['top', 'ten', 'tiger'] },
  { letter: 'u', upper: 'U', lower: 'u', nameAudio: '/kids/media/letters/letter-u.wav', wordsAudio: '/kids/media/letters/letter-u-words.wav', keywords: ['up', 'umbrella', 'under'] },
  { letter: 'v', upper: 'V', lower: 'v', nameAudio: '/kids/media/letters/letter-v.wav', wordsAudio: '/kids/media/letters/letter-v-words.wav', keywords: ['van', 'vest', 'violin'] },
  { letter: 'w', upper: 'W', lower: 'w', nameAudio: '/kids/media/letters/letter-w.wav', wordsAudio: '/kids/media/letters/letter-w-words.wav', keywords: ['web', 'wet', 'window'] },
  { letter: 'x', upper: 'X', lower: 'x', nameAudio: '/kids/media/letters/letter-x.wav', wordsAudio: '/kids/media/letters/letter-x-words.wav', keywords: ['box', 'fox', 'six'] },
  { letter: 'y', upper: 'Y', lower: 'y', nameAudio: '/kids/media/letters/letter-y.wav', wordsAudio: '/kids/media/letters/letter-y-words.wav', keywords: ['yes', 'yellow', 'yo-yo'] },
  { letter: 'z', upper: 'Z', lower: 'z', nameAudio: '/kids/media/letters/letter-z.wav', wordsAudio: '/kids/media/letters/letter-z-words.wav', keywords: ['zoo', 'zero', 'zebra'] },
]
