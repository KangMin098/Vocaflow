// apps/web/src/app/kids/_data/word-memory.ts
// Play "다시 만나기": 활동 첫 응답 기록을 FSRS 로 다시 계산해 잊을 때가 된 낱말을 고른다.
// 기억 상태는 저장하지 않고 매번 계산한다(memory_state 컬럼 금지). 도움받은 응답·노출 활동은 넣지 않는다.
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card } from 'ts-fsrs'
import { VOCAFLOW_DEFAULT_PARAMS } from '@/lib/srs/fsrs'
import type { KidsActivity } from '@/components/kids/contracts'
import { isPreShuffle } from '@/lib/play-content/pre-shuffle'

export type WordEvidence = { word: string; correct: boolean; at: Date }
/**
 * everKnown: 한 번이라도 「기억」 기준을 넘은 적이 있다 — 쉬어도 꺼지지 않는 누적 기억.
 * EVER_KNOWN_SPACING_FROM 이후 증거: 바로 앞 기록과 EVER_KNOWN_GAP_MS(8시간) 넘게 떨어진 다른 회기에서 다시 맞혔을 때만(간격 둔 재인출).
 * 그 전 증거: 옛 기준(두 번 넘게 만나 맞힌 그 순간) — 이미 쌓인 기억을 빼앗지 않는다.
 */
export type WordMemory = { word: string; retrievability: number; due: Date; reviews: number; lapses: number; everKnown: boolean; /** FSRS 안정도(일) — 62차 말벗 자람(명단 grows_when) */ stability?: number }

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

/**
 * 활동 영수증 하나 → 낱말 증거. 도움받음·노출(correct=null)은 증거가 아니다.
 * shuffleSince: 「섞기 전」 기준 시각(pre-shuffle.ts) — 그 앞의 섞는 종류 첫 응답은 정답 자리만 외워도 맞았으므로 복습 근거가 아니다.
 */
export function receiptEvidence(activity: KidsActivity, response: { correct?: unknown; assisted?: unknown }, at: Date, shuffleSince: Date | null = null): WordEvidence[] {
  if (response.assisted !== false || typeof response.correct !== 'boolean') return []
  if (isPreShuffle(activity.kind, at, shuffleSince)) return []
  const correct = response.correct
  return [...new Set(scoredWords(activity))].map(word => ({ word, correct, at }))
}

// 일 단위 아이 학습: 결정적 계산(fuzz 끔) + everyEN 기본 파라미터.
const scheduler = fsrs(generatorParameters({ ...VOCAFLOW_DEFAULT_PARAMS, enable_fuzz: false }))

/** 간격 규칙 컷오버(UTC 2026-12-13 0시). 이전 증거는 옛 규칙으로 판정해 이미 쌓인 everKnown 을 지킨다. */
export const EVER_KNOWN_SPACING_FROM = Date.UTC(2026, 11, 13)
/** 「다른 회기」 최소 간격. 한 코스 안에서 같은 낱말을 연달아 맞힌 것(작업기억)은 기억 증거가 아니다 — 코스 낱말의 절반 넘게가 반복 등장한다. */
export const EVER_KNOWN_GAP_MS = 8 * 3600000

export function wordMemory(evidence: readonly WordEvidence[], now: Date): Map<string, WordMemory> {
  const cards = new Map<string, Card>()
  const last = new Map<string, number>()
  const ever = new Set<string>()
  for (const item of [...evidence].sort((a, b) => a.at.getTime() - b.at.getTime())) {
    if (item.at.getTime() > now.getTime()) continue
    const card: Card = cards.get(item.word) ?? (createEmptyCard(item.at) as Card)
    const next = scheduler.next(card, item.at, item.correct ? Rating.Good : Rating.Again).card
    cards.set(item.word, next)
    const previous = last.get(item.word)
    last.set(item.word, item.at.getTime())
    if (!item.correct) continue
    if (item.at.getTime() < EVER_KNOWN_SPACING_FROM) {
      // 옛 규칙: 맞힌 바로 그 순간은 떠올릴 가능성이 1 이다 → 두 번 넘게 만났으면 그때 「기억」 기준을 넘었다.
      if (next.reps >= 2) ever.add(item.word)
    } else if (previous !== undefined && item.at.getTime() - previous >= EVER_KNOWN_GAP_MS) {
      // 간격 규칙: 바로 앞 기록(맞힘·틀림 무관)과 8시간 넘게 떨어진 다른 회기에서 다시 떠올렸다.
      ever.add(item.word)
    }
  }
  const result = new Map<string, WordMemory>()
  for (const [word, card] of cards) {
    const retrievability = scheduler.get_retrievability(card, now, false)
    result.set(word, { word, retrievability, due: card.due, reviews: card.reps, lapses: card.lapses, everKnown: ever.has(word), stability: card.stability })
  }
  return result
}

const KST_OFFSET_MS = 9 * 3600000
/** now 가 속한 한국 날짜의 0시(UTC 시각). */
export function kstDayStartOf(now: Date): Date {
  const local = new Date(now.getTime() + KST_OFFSET_MS)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - KST_OFFSET_MS)
}

/**
 * 오늘 처음 만난 낱말 수: 기록상 첫 만남이 오늘인 낱말 ∪ 오늘 책 앞에서 미리 만난 낱말(이미 만난 적 있는 낱말은 빼고). 하루 새 낱말 상한의 newToday.
 */
export function newWordsToday(evidence: readonly WordEvidence[], metToday: readonly string[], now: Date): number {
  const start = kstDayStartOf(now).getTime()
  const first = new Map<string, number>()
  for (const item of evidence) { const key = item.word.toLowerCase(); const t = item.at.getTime(); if (!first.has(key) || t < first.get(key)!) first.set(key, t) }
  const fresh = new Set([...first].filter(([, t]) => t >= start).map(([word]) => word))
  for (const word of metToday) { const key = word.toLowerCase(); if (!first.has(key) || first.get(key)! >= start) fresh.add(key) }
  return fresh.size
}

/** 다시 만나기 하루 묶음: 밀린 낱말이 적으면 2개, 밀릴수록 늘려(밀린 수의 1/5, 올림) 최대 REVIEW_DAILY_MAX. 새 낱말이 하루 12개까지 들어와도 복습이 영영 밀리지 않게 한다. */
export const REVIEW_DAILY_MIN = 2
export const REVIEW_DAILY_MAX = 8
export function reviewDailyLimit(backlog: number): number {
  return Math.min(REVIEW_DAILY_MAX, Math.max(REVIEW_DAILY_MIN, Math.ceil(Math.max(0, backlog) / 5)))
}

/** 오늘 다시 만날 낱말: 예정일이 지났거나 기억 확률이 목표(0.85) 아래. 가장 잊기 쉬운 순. */
export function reviewWords(evidence: readonly WordEvidence[], now: Date, limit?: number): WordMemory[] {
  const target = VOCAFLOW_DEFAULT_PARAMS.request_retention ?? 0.85
  const due = [...wordMemory(evidence, now).values()]
    .filter(memory => memory.due.getTime() <= now.getTime() || memory.retrievability < target)
    .sort((a, b) => a.retrievability - b.retrievability || a.word.localeCompare(b.word))
  return due.slice(0, limit ?? reviewDailyLimit(due.length))
}

/**
 * 미리 만난 낱말(발행 책 3권 이상 · STEM §3.4) 중 다시 만나기에 처음 올릴 것: 그림 보기가 있고(pool) 아직 기억 증거가 없으며
 * 오늘(한국 날짜) 전에 만난 낱말 — 만난 날 바로 다시 묻지 않는다. 먼저 만난 순, room 개까지.
 */
export function metReviewDue(metReview: ReadonlyMap<string, Date>, evidence: readonly WordEvidence[], pool: ReadonlySet<string>, now: Date, room: number): string[] {
  if (room <= 0) return []
  const seen = new Set(evidence.map(item => item.word.toLowerCase()))
  const start = kstDayStartOf(now).getTime()
  return [...metReview].filter(([word, at]) => pool.has(word) && !seen.has(word) && at.getTime() < start)
    .sort((a, b) => a[1].getTime() - b[1].getTime() || a[0].localeCompare(b[0])).slice(0, room).map(([word]) => word)
}

/**
 * 장면으로 다시 만날 낱말(S5): 그림 낱말이 없는(pool 밖) 미리 만난 낱말 중
 * 처음(장면 증거 없음 · 오늘 전에 만남)이거나 장면 증거로 계산한 복습 차례가 온 것. 먼저 만난 순, room 개까지.
 */
export function sceneReviewDue(metReview: ReadonlyMap<string, Date>, sceneEvidence: readonly WordEvidence[], pool: ReadonlySet<string>, now: Date, room: number): string[] {
  if (room <= 0) return []
  const outside = new Map([...metReview].filter(([word]) => !pool.has(word)))
  const first = metReviewDue(outside, sceneEvidence, new Set(outside.keys()), now, room)
  const again = reviewWords(sceneEvidence.filter(item => outside.has(item.word)), now, room).map(memory => memory.word)
  return [...new Set([...again, ...first])].slice(0, room)
}

/** 보기 수 조절: 잊어 가는 낱말은 2개(성공 경험), 자리 잡은 낱말은 4개(더 어려운 인출), 그 사이는 3개. */
export function reviewChoiceCount(memory: Pick<WordMemory, 'retrievability' | 'reviews' | 'lapses'>): 2 | 3 | 4 {
  if (memory.retrievability < 0.6 || memory.lapses > 0) return 2
  if (memory.retrievability >= 0.8 && memory.reviews >= 2) return 4
  return 3
}
