// apps/web/src/lib/play-content/case-match.ts
// 대·소문자 짝(설계 7-4 W3): 큰 글자를 보고 소리를 들은 뒤 같은 작은 글자를 고른다(쓰기의 기초 — 글자 모양 짝짓기).
// 이미 검수된 글자 소리(public/kids/media/curriculum/letter-*.wav)가 있는 글자만 쓴다. 놀이터 연습이라 기록하지 않는다.
import type { KidsActivity } from '@/components/kids/contracts'

export const CASE_LETTERS = ['b', 'c', 'd', 'e', 'f', 'g', 'h', 'm', 'n', 'o', 'p', 'r', 's', 't', 'y'] as const
const audio = (letter: string) => `/kids/media/curriculum/letter-${letter}.wav`

/** 판마다 정답 1 + 모양이 헷갈리는 글자를 먼저 섞은 보기 3(b·d·p, m·n, h·n 등). 같은 판은 늘 같다. */
const LOOKALIKE: Readonly<Record<string, string>> = { b: 'd', d: 'b', p: 'b', m: 'n', n: 'h', h: 'n', c: 'o', o: 'c', e: 'c', f: 't', t: 'f', g: 'y', y: 'g', r: 'n', s: 'c' }
export function caseMatchPractice(id: string, instructionAudio: string, limit = 5, letters: readonly string[] = CASE_LETTERS): KidsActivity[] {
  return letters.slice(0, limit).map((answer, index) => {
    const near = LOOKALIKE[answer]
    const rest = letters.filter(letter => letter !== answer && letter !== near)
    const picks = [answer, ...(near && letters.includes(near) ? [near] : []), ...Array.from({ length: 3 }, (_, k) => rest[(index * 3 + k) % rest.length])]
    const unique = [...new Set(picks)].slice(0, 3)
    const shift = index % unique.length
    const order = [...unique.slice(shift), ...unique.slice(0, shift)]
    return { id: `${id}-${index}`, kind: 'case-match', instruction: '큰 글자와 짝인 작은 글자를 골라요.', instructionAudio, letter: answer.toUpperCase(), letterAudio: audio(answer), choices: order.map(letter => ({ letter, audio: audio(letter) })), answer }
  })
}
