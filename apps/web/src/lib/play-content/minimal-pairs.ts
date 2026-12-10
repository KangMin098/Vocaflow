// apps/web/src/lib/play-content/minimal-pairs.ts
// 소리 짝 귀 훈련(최소대립쌍): 한 소리만 다른 두 낱말 중 들은 낱말의 그림을 고른다 — 음가 단위 듣기(PLAY_GROWTH_DESIGN §9-2).
// 발음 점수 대신, 정답이 분명한 「듣고 구별하기」로 말하기의 기초(소리 인식)를 키운다.
// 이미 검수된 낱말 소리만 쓴다(새 녹음 없음). 한국어 화자가 자주 헷갈리는 r/l·f/p·b/v 짝은 소리 일괄 작업 때 추가.
import type { KidsActivity, KidsWord } from '@/components/kids/contracts'
import { PLAY_WORDS } from './words'

/** [낱말, 낱말, 다른 소리] — 다른 소리는 결과 화면에서 어디가 달랐는지 보여 주는 데 쓴다. */
export const MINIMAL_PAIRS: readonly (readonly [string, string, string])[] = [
  ['cat', 'hat', 'c / h'], ['hat', 'hot', 'a / o'], ['bag', 'big', 'a / i'], ['bed', 'red', 'b / r'],
  ['dad', 'sad', 'd / s'], ['run', 'sun', 'r / s'], ['sit', 'six', 't / x'],
]

function seed(text: string): number { let h = 0; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }

/** 놀이 묶음: 짝마다 한 문항, 들려줄 낱말·보기 순서는 고정 난수(같은 판은 늘 같다). 소리·그림이 없는 짝은 뺀다. */
export function minimalPairPractice(id: string, instructionAudio: string, limit = 5, words: Readonly<Record<string, KidsWord>> = PLAY_WORDS): KidsActivity[] {
  return MINIMAL_PAIRS.flatMap(([a, b], index): KidsActivity[] => {
    const left = words[a], right = words[b]
    if (!left?.audio || !right?.audio) return []
    const flip = seed(a + b) % 2 === 1
    const target = flip ? right : left
    const choices = seed(b + a) % 2 === 1 ? [left, right] : [right, left]
    return [{ id: `${id}-${index}`, kind: 'listen-find', instruction: '잘 듣고 들린 낱말의 그림을 골라요. 한 소리만 달라요!', instructionAudio, target, choices }]
  }).slice(0, limit)
}
