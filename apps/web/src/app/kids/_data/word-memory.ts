// apps/web/src/app/kids/_data/word-memory.ts
// Play "다시 만나기": 활동 첫 응답 기록을 FSRS 로 다시 계산해 잊을 때가 된 낱말을 고른다.
// 기억 상태는 저장하지 않고 매번 계산한다(memory_state 컬럼 금지). 도움받은 응답·노출 활동은 넣지 않는다.
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card } from 'ts-fsrs'
import { VOCAFLOW_DEFAULT_PARAMS } from '@/lib/srs/fsrs'
import type { KidsActivity } from '@/components/kids/contracts'

export type WordEvidence = { word: string; correct: boolean; at: Date }
/** everKnown: 한 번이라도 「기억」 기준(두 번 넘게 만나 맞힌 그 순간 떠올릴 가능성 90% 이상)을 넘은 적이 있다 — 쉬어도 꺼지지 않는 누적 기억. */
export type WordMemory = { word: string; retrievability: number; due: Date; reviews: number; lapses: number; everKnown: boolean }

/** 첫 응답이 그 낱말을 아는지 직접 보여 주는 활동만. 소리 비교·대소문자는 낱말 기억이 아니다. */
export function scoredWords(activity: KidsActivity): string[] {
  switch (activity.kind) {
    case 'listen': case 'listen-find': case 'listen-move': case 'word-find': case 'listen-color':
    case 'initial': case 'final': case 'missing-letter': case 'letter-tiles': case 'spell-pick': case 'read-pick': case 'sentence-blank': case 'word-change':
      return [activity.target.word]
    case 'listen-order': case 'picture-match': case 'word-bingo':
      return activity.sequence.map(word => word.word)
    case 'read-match':
      return activity.words.map(word => word.word)
    default:
      return []
  }
}

/** 활동 영수증 하나 → 낱말 증거. 도움받음·노출(correct=null)은 증거가 아니다. */
export function receiptEvidence(activity: KidsActivity, response: { correct?: unknown; assisted?: unknown }, at: Date): WordEvidence[] {
  if (response.assisted !== false || typeof response.correct !== 'boolean') return []
  const correct = response.correct
  return [...new Set(scoredWords(activity))].map(word => ({ word, correct, at }))
}

// 일 단위 아이 학습: 결정적 계산(fuzz 끔) + everyEN 기본 파라미터.
const scheduler = fsrs(generatorParameters({ ...VOCAFLOW_DEFAULT_PARAMS, enable_fuzz: false }))

export function wordMemory(evidence: readonly WordEvidence[], now: Date): Map<string, WordMemory> {
  const cards = new Map<string, Card>()
  const ever = new Set<string>()
  for (const item of [...evidence].sort((a, b) => a.at.getTime() - b.at.getTime())) {
    if (item.at.getTime() > now.getTime()) continue
    const card: Card = cards.get(item.word) ?? (createEmptyCard(item.at) as Card)
    const next = scheduler.next(card, item.at, item.correct ? Rating.Good : Rating.Again).card
    cards.set(item.word, next)
    // 맞힌 바로 그 순간은 떠올릴 가능성이 1 이다 → 두 번 넘게 만났으면 그때 「기억」 기준을 넘었다.
    if (item.correct && next.reps >= 2) ever.add(item.word)
  }
  const result = new Map<string, WordMemory>()
  for (const [word, card] of cards) {
    const retrievability = scheduler.get_retrievability(card, now, false)
    result.set(word, { word, retrievability, due: card.due, reviews: card.reps, lapses: card.lapses, everKnown: ever.has(word) })
  }
  return result
}

/** 오늘 다시 만날 낱말: 예정일이 지났거나 기억 확률이 목표(0.85) 아래. 가장 잊기 쉬운 순. */
export function reviewWords(evidence: readonly WordEvidence[], now: Date, limit = 2): WordMemory[] {
  const target = VOCAFLOW_DEFAULT_PARAMS.request_retention ?? 0.85
  return [...wordMemory(evidence, now).values()]
    .filter(memory => memory.due.getTime() <= now.getTime() || memory.retrievability < target)
    .sort((a, b) => a.retrievability - b.retrievability || a.word.localeCompare(b.word))
    .slice(0, limit)
}

/** 보기 수 조절: 잊어 가는 낱말은 2개(성공 경험), 자리 잡은 낱말은 4개(더 어려운 인출), 그 사이는 3개. */
export function reviewChoiceCount(memory: Pick<WordMemory, 'retrievability' | 'reviews' | 'lapses'>): 2 | 3 | 4 {
  if (memory.retrievability < 0.6 || memory.lapses > 0) return 2
  if (memory.retrievability >= 0.8 && memory.reviews >= 2) return 4
  return 3
}
