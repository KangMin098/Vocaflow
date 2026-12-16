// apps/web/src/app/kids/_data/__tests__/word-memory.test.ts
import { describe, expect, it } from 'vitest'
import { EVER_KNOWN_SPACING_FROM, receiptEvidence, reviewWords, scoredWords, wordMemory, type WordEvidence } from '../word-memory'
import { computeGrowth, learnedWordList } from '@/lib/play-content/growth'
import type { KidsActivity } from '@/components/kids/contracts'

const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n, 1))
const word = (w: string) => ({ word: w, ko: w, audio: `/kids/media/${w}.wav` })
const listen = { id: 'a1', kind: 'listen', target: word('sun'), choices: [word('moon')], instruction: '', instructionAudio: '' } as unknown as KidsActivity
const chant = { id: 'a2', kind: 'chant', words: [word('sun')], instruction: '', instructionAudio: '' } as unknown as KidsActivity

describe('scoredWords / receiptEvidence', () => {
  it('scores only the target of a first-response activity, not the foils', () => {
    expect(scoredWords(listen)).toEqual(['sun'])
    expect(scoredWords(chant)).toEqual([])
  })
  it('ignores assisted and exposure receipts', () => {
    expect(receiptEvidence(listen, { correct: true, assisted: false }, day(0))).toEqual([{ word: 'sun', correct: true, at: day(0) }])
    expect(receiptEvidence(listen, { correct: true, assisted: true }, day(0))).toEqual([])
    expect(receiptEvidence(chant, { correct: null, assisted: false }, day(0))).toEqual([])
  })
})

describe('wordMemory / reviewWords', () => {
  const evidence: WordEvidence[] = [
    { word: 'sun', correct: true, at: day(0) },
    { word: 'moon', correct: false, at: day(0) },
  ]
  it('computes memory from evidence and never reads the future', () => {
    const memory = wordMemory([...evidence, { word: 'star', correct: true, at: day(30) }], day(1))
    expect([...memory.keys()].sort()).toEqual(['moon', 'sun'])
    expect(memory.get('moon')!.lapses + memory.get('moon')!.reviews).toBeGreaterThan(0)
  })
  it('brings a missed word back first and a just-learned word later', () => {
    expect(reviewWords(evidence, day(1)).map(m => m.word)[0]).toBe('moon')
    expect(reviewWords([{ word: 'sun', correct: true, at: day(0) }], day(0))).toEqual([])
    expect(reviewWords([{ word: 'sun', correct: true, at: day(0) }], day(60)).map(m => m.word)).toEqual(['sun'])
  })
  it('remembers that a word was once known even after it fades (cumulative, never shrinks with rest)', () => {
    const twice: WordEvidence[] = [{ word: 'sun', correct: true, at: day(0) }, { word: 'sun', correct: true, at: day(1) }]
    const fresh = wordMemory(twice, day(1)).get('sun')!
    expect(fresh.everKnown).toBe(true)
    const rested = wordMemory(twice, day(120)).get('sun')!
    expect(rested.retrievability).toBeLessThan(0.9)
    expect(rested.everKnown).toBe(true)
    expect(wordMemory([{ word: 'sun', correct: true, at: day(0) }], day(1)).get('sun')!.everKnown).toBe(false)
    expect(wordMemory([{ word: 'sun', correct: false, at: day(0) }, { word: 'sun', correct: false, at: day(1) }], day(1)).get('sun')!.everKnown).toBe(false)
  })
  it('is deterministic and respects the limit', () => {
    const many = ['a', 'b', 'c', 'd'].map(w => ({ word: w, correct: false, at: day(0) }))
    expect(reviewWords(many, day(5), 2)).toEqual(reviewWords(many, day(5), 2))
    expect(reviewWords(many, day(5), 2)).toHaveLength(2)
  })
})

describe('everKnown 간격 규칙 (Round 8)', () => {
  const after = (hours: number) => new Date(EVER_KNOWN_SPACING_FROM + 3600000 + hours * 3600000) // 컷오버 1시간 뒤부터
  const ok = (w: string, at: Date): WordEvidence => ({ word: w, correct: true, at })
  it('does not count back-to-back correct answers in one session as remembered', () => {
    const memory = wordMemory([ok('sun', after(0)), ok('sun', after(0.05)), ok('sun', after(0.1))], after(1)).get('sun')!
    expect(memory.reviews).toBe(3)
    expect(memory.everKnown).toBe(false)
  })
  it('counts a correct retrieval a day later (another session) as remembered', () => {
    expect(wordMemory([ok('sun', after(0)), ok('sun', after(24))], after(25)).get('sun')!.everKnown).toBe(true)
    // 8시간 경계: 그 이상이면 다른 회기
    expect(wordMemory([ok('sun', after(0)), ok('sun', after(8))], after(9)).get('sun')!.everKnown).toBe(true)
    expect(wordMemory([ok('sun', after(0)), ok('sun', after(7.9))], after(9)).get('sun')!.everKnown).toBe(false)
  })
  it('measures the gap from the immediately previous record (a same-session miss resets it) and needs a correct answer', () => {
    expect(wordMemory([ok('sun', after(0)), { word: 'sun', correct: false, at: after(24) }, ok('sun', after(24.1))], after(25)).get('sun')!.everKnown).toBe(false)
    expect(wordMemory([{ word: 'sun', correct: false, at: after(0) }, ok('sun', after(24))], after(25)).get('sun')!.everKnown).toBe(true)
    expect(wordMemory([ok('sun', after(0)), { word: 'sun', correct: false, at: after(24) }], after(25)).get('sun')!.everKnown).toBe(false)
  })
  it('keeps the old rule for evidence before the cutover — already earned memories are not taken away', () => {
    const before = new Date(EVER_KNOWN_SPACING_FROM - 2 * 3600000)
    const same = [ok('sun', before), ok('sun', new Date(before.getTime() + 60000))]
    expect(wordMemory(same, after(48)).get('sun')!.everKnown).toBe(true)
  })
  it('growth counts same-session repeats as neither known nor learned, and a spaced success as both', () => {
    const now = after(1)
    const memory = [...wordMemory([ok('sun', after(0)), ok('sun', after(0.1)), ok('moon', after(-30)), ok('moon', after(0))], now).values()]
    expect(computeGrowth([], memory, now).words).toMatchObject({ known: 1, learned: 1, fading: 0, met: 2 })
    expect(learnedWordList(memory)).toEqual(['moon'])
  })
})

describe('reviewChoiceCount', () => {
  it('gives fading words two pictures and settled words four', async () => {
    const { reviewChoiceCount } = await import('../word-memory')
    expect(reviewChoiceCount({ retrievability: 0.5, reviews: 3, lapses: 0 })).toBe(2)
    expect(reviewChoiceCount({ retrievability: 0.9, reviews: 1, lapses: 1 })).toBe(2)
    expect(reviewChoiceCount({ retrievability: 0.7, reviews: 3, lapses: 0 })).toBe(3)
    expect(reviewChoiceCount({ retrievability: 0.82, reviews: 2, lapses: 0 })).toBe(4)
  })
  it('daily review grows with the backlog: 2 when few are due, up to 8', async () => {
    const { reviewDailyLimit } = await import('../word-memory')
    expect([0, 3, 10, 11, 25, 40, 400].map(reviewDailyLimit)).toEqual([2, 2, 2, 3, 5, 8, 8])
  })
})

describe('newWordsToday (STEM §3.4 하루 새 낱말)', () => {
  it('첫 만남이 오늘인 낱말 + 오늘 미리 만난 낱말(전에 만난 것 제외), 한국 날짜 기준', async () => {
    const { newWordsToday } = await import('../word-memory')
    const now = new Date('2026-12-16T03:00:00Z') // KST 12:00
    const ev = [
      { word: 'sun', correct: true, at: new Date('2026-12-10T01:00:00Z') },
      { word: 'sun', correct: true, at: new Date('2026-12-16T01:00:00Z') },
      { word: 'moon', correct: false, at: new Date('2026-12-15T16:00:00Z') }, // KST 12-16 01:00
      { word: 'star', correct: true, at: new Date('2026-12-15T14:00:00Z') }, // KST 12-15 23:00
    ]
    expect(newWordsToday(ev, ['loom', 'sun', 'Moon'], now)).toBe(2) // moon, loom
  })
})

describe('S5 미리 만난 낱말 다시 만나기', () => {
  it('그림 있고 증거 없고 오늘 전에 만난 낱말만, 먼저 만난 순으로 자리만큼', async () => {
    const { metReviewDue } = await import('../word-memory')
    const now = new Date('2026-12-16T03:00:00Z') // KST 12:00
    const met = new Map([['loom', new Date('2026-12-14T01:00:00Z')], ['kite', new Date('2026-12-13T01:00:00Z')], ['cat', new Date('2026-12-12T01:00:00Z')], ['sun', new Date('2026-12-15T16:00:00Z')], ['zzz', new Date('2026-12-10T00:00:00Z')]])
    const pool = new Set(['loom', 'kite', 'cat', 'sun'])
    const evidence = [{ word: 'cat', correct: true, at: new Date('2026-12-12T02:00:00Z') }]
    expect(metReviewDue(met, evidence, pool, now, 5)).toEqual(['kite', 'loom']) // cat 증거 있음 · sun 오늘(KST) · zzz 그림 없음
    expect(metReviewDue(met, evidence, pool, now, 1)).toEqual(['kite'])
    expect(metReviewDue(met, evidence, pool, now, 0)).toEqual([])
  })
})

describe('S5 장면으로 다시 만나기', () => {
  it('그림 낱말 밖의 미리 만난 낱말 — 처음은 오늘 전 만난 것, 다음은 장면 증거의 복습 차례', async () => {
    const { sceneReviewDue } = await import('../word-memory')
    const now = new Date('2026-12-16T03:00:00Z')
    const met = new Map([['only', new Date('2026-12-14T01:00:00Z')], ['asked', new Date('2026-12-13T01:00:00Z')], ['bed', new Date('2026-12-12T01:00:00Z')], ['today', new Date('2026-12-15T16:00:00Z')]])
    const pool = new Set(['bed'])
    expect(sceneReviewDue(met, [], pool, now, 5)).toEqual(['asked', 'only']) // bed 는 그림 낱말 · today 는 오늘 만남
    // asked 를 어제 틀렸다 → 다시 차례(먼저), only 는 처음
    const ev = [{ word: 'asked', correct: false, at: new Date('2026-12-15T01:00:00Z') }]
    expect(sceneReviewDue(met, ev, pool, now, 5)).toEqual(['asked', 'only'])
    expect(sceneReviewDue(met, ev, pool, now, 1)).toEqual(['asked'])
    expect(sceneReviewDue(met, ev, pool, now, 0)).toEqual([])
  })
})

