// apps/web/src/lib/play-content/__tests__/story-meet.test.ts
import { describe, expect, it } from 'vitest'
import { exploreEvidence, ladderNext, planStoryMeet, sceneChoices, STORY_MEET, type StoryMeetWord } from '../story-meet'

const w = (word: string, over: Partial<StoryMeetWord> = {}): StoryMeetWord => ({ word, gatePassed: true, abstract: false, bookCount: 1, sound: `${word}.mp3`, picture: `${word}.png`, ...over })

describe('story meet (STEM L6)', () => {
  it('never sends a word that failed the gate, is known, or has neither picture nor abstract scene', () => {
    const plan = planStoryMeet([w('loom'), w('shuttle', { gatePassed: false }), w('cat'), w('idea', { picture: null }), w('kind', { picture: null, abstract: true })], new Set(['cat']), 0)
    expect(plan.meet.map(m => m.word)).toEqual(['loom', 'kind'])
  })
  it('caps at 8 per book and never above the daily new-word cap', () => {
    const many = Array.from({ length: 11 }, (_, i) => w(`w${i}`))
    expect(planStoryMeet(many, new Set(), 0).meet).toHaveLength(8)
    const late = planStoryMeet(many, new Set(), STORY_MEET.dailyNewCap - 3)
    expect(late.meet).toHaveLength(3)
    expect(late.heldForCap).toBe(8)
    expect(planStoryMeet(many, new Set(), 40).meet).toHaveLength(0)
    expect(planStoryMeet(many, new Set(), 4, 2).meet).toHaveLength(4)
    expect(planStoryMeet(many, new Set(), 4, 3).meet).toHaveLength(8)
  })
  it('puts only words in 3+ books into spaced review', () => {
    expect(planStoryMeet([w('Loom', { bookCount: 3 }), w('shuttle', { bookCount: 2 })], new Set(), 0).review).toEqual(['loom'])
  })
  it('ladder: 1600 first, then every 500', () => {
    expect(ladderNext(0)).toBe(1600)
    expect(ladderNext(1599)).toBe(1600)
    expect(ladderNext(1600)).toBe(2100)
    expect(ladderNext(2350)).toBe(2600)
  })
  it('scene choices include the scene page and one other', () => {
    expect(sceneChoices(2, 5)).toEqual([2, 3])
    expect(sceneChoices(4, 5)).toEqual([4, 3])
    expect(sceneChoices(0, 1)).toBeNull()
  })
  it('explore unit: step 1 unscored, step 2 scored but not independent, 3–5 independent only when right without help', () => {
    expect(exploreEvidence(1, { correct: true, assisted: false })).toEqual({ scored: false, correct: null, independent: false })
    expect(exploreEvidence(2, { correct: true, assisted: false }).independent).toBe(false)
    expect(exploreEvidence(3, { correct: true, assisted: false }).independent).toBe(true)
    expect(exploreEvidence(5, { correct: true, assisted: true }).independent).toBe(false)
  })
})

describe('reading parts', () => {
  it('splits at page boundaries by the island band limit', async () => {
    const { readingParts } = await import('../story-meet')
    expect(readingParts([100, 100, 100], 1)).toEqual([0, 1, 2])
    expect(readingParts([60, 60, 60], 1)).toEqual([0, 2])
    expect(readingParts([60, 60, 60], 5)).toEqual([0])
    expect(readingParts([400], 3)).toEqual([0])
  })
})
