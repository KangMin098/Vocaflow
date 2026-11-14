// apps/web/src/lib/csat/attempts/paper-ranges.ts
//
// 문장 번호(골격 · 0부터) → 학습자 기기 문제지 글자 위의 범위. 판단 칸에서 짚은 문장과 대조에서 고른 선지의 근거 문장을
// 원문 열에 표시하는 데 쓴다(설계서 §3-1 · §3-2 「원문이 있으면 원문 위」). 순수 함수.
// 서버가 가진 것은 문장 **길이**뿐이라 글자를 비교하지 않고 길이열 정렬(`reflow/align.ts` · DECISIONS D4)로 잇는다.
// 문제지가 없거나 대응을 못 찾으면 빈 배열 — 화면은 문장 막대와 번호만으로 동작한다.
import { splitSentences } from '@/lib/csat/passage-skeleton'
import { skeletonToReflow } from '@/lib/csat/reflow/align'

export interface PaperRange { start: number; end: number }

export function paperSentenceRanges(passage: string | null | undefined, skeletonChars: readonly number[], sentences: readonly number[]): PaperRange[] {
  if (!passage || !skeletonChars.length || !sentences.length) return []
  const bounds = splitSentences(passage)
  if (!bounds.length) return []
  const map = skeletonToReflow([...skeletonChars], bounds.map((b) => b.end - b.start))
  const picked = new Set<number>()
  for (const k of sentences) for (const j of map[k] ?? []) picked.add(j)
  return [...picked].sort((a, b) => a - b).map((j) => ({ start: bounds[j].start, end: bounds[j].end }))
}
