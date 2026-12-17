// apps/web/src/app/kids/_data/__tests__/stem-view.test.ts
import { describe, expect, it, vi } from 'vitest'
import fixture from '@/lib/play-factory/__fixtures__/handoff/exploration-unit.json'
import { judgeStem, reviewedTrial, stemGuardian, stemView } from '../stem-view-server'

vi.mock('server-only', () => ({}))
const meta = fixture.curation_metadata
const trial = () => reviewedTrial(meta, fixture.bookId, 18, true)!
const answer = { revision: 3, wonder: 9, find: [13, 17, 18], really: [18], writing: meta.play_stem_unit.steps.say_write.options }

describe('개발 탐험 유닛', () => {
  it('requires the development child, matching book, available pages, current reviews and similarity', () => {
    expect(trial()).toBeTruthy()
    expect(reviewedTrial(meta, fixture.bookId, 18, false)).toBeNull()
    expect(reviewedTrial(meta, 'other', 18, true)).toBeNull()
    expect(reviewedTrial(meta, fixture.bookId, 17, true)).toBeNull()
    for (const patch of [{ contentRevision: 4 }, { reviews: [] }, { status: 'published' }, { similarityCheck: null }]) {
      expect(reviewedTrial({ play_stem_unit: { ...meta.play_stem_unit, ...patch } }, fixture.bookId, 18, true)).toBeNull()
    }
  })
  it('keeps the answer, evidence and parent material off the child payload', () => {
    const view = stemView(trial())
    expect(view.find.choices).toEqual([17, 13, 18])
    expect(JSON.stringify(view)).not.toMatch(/answer|pages|actor|review|reason|evidence|parent|The water was in a tank/)
  })
  it('checks sequence, evidence and allowed writing without scoring the prediction or storing free text', () => {
    const m = judgeStem(trial(), answer)!
    expect(m).toMatchObject({ changed: null, findCorrect: true, reallyCorrect: true, writingMatched: true })
    expect(JSON.stringify(m)).not.toContain('water')
    expect(judgeStem(trial(), { ...answer, wonder: 18, find: [18, 13, 17], really: [9], writing: ['One', 'Two', 'Three'] }))
      .toMatchObject({ changed: null, findCorrect: false, reallyCorrect: false, writingMatched: false })
    expect(stemGuardian(trial(), m).skills).toEqual(['predict', 'sequence'])
    expect(stemGuardian(trial(), m).thoughts).toHaveLength(2)
  })
  it('rejects duplicates, unknown options and stale submissions', () => {
    for (const patch of [{ revision: 1 }, { wonder: 13 }, { find: [13, 13, 17] }, { really: [20] }, { writing: [] }])
      expect(judgeStem(trial(), { ...answer, ...patch })).toBeNull()
  })
  it('compares like-for-like picture choices only', () => {
    const u = structuredClone(trial())
    u.steps.find_out = { en: 'Pick again.', options: [9, 17, 18], pages: [18], answer: 18 }
    expect(judgeStem(u, { ...answer, find: [9] })?.changed).toBe(false)
    expect(judgeStem(u, { ...answer, find: [18] })?.changed).toBe(true)
  })
})
