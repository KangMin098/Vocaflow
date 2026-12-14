// apps/web/src/lib/play-content/__tests__/island3-readers.draft.test.ts
import { describe, expect, it } from 'vitest'
import { ISLAND3_READER_DRAFTS as L11, toBookMaterials } from '../island3-readers.draft'
import { ISLAND3_READER_DRAFTS_12_15 } from '../island3-readers-12-15.draft'
import { CURRICULUM_UNITS, wordsIntroducedThrough } from '../curriculum-plan'
import { bookCoverage, bookWordBases } from '../book-reads'
import { COVERAGE, GRADUATION, materialReadiness } from '../motto'

const pic = (word: string) => ({ image: `/x/${word}.webp`, imageAlt: word })
const ISLAND3_READER_DRAFTS = [...L11, ...ISLAND3_READER_DRAFTS_12_15]

describe('island 3 reader drafts (levels 11–15)', () => {
  it('covers each teach unit once with its planned reader title', () => {
    const units = CURRICULUM_UNITS.filter(u => u.levelOrder >= 11 && u.levelOrder <= 15 && u.kind === 'teach')
    expect(units).toHaveLength(25)
    expect(ISLAND3_READER_DRAFTS.map(d => d.unitId)).toEqual(units.map(u => u.id))
    for (const d of ISLAND3_READER_DRAFTS) expect(d.title).toBe(units.find(u => u.id === d.unitId)!.reader!.title)
  })
  it('uses the unit focus words and keeps question/retell/pattern shapes', () => {
    for (const d of ISLAND3_READER_DRAFTS) {
      const unit = CURRICULUM_UNITS.find(u => u.id === d.unitId)!
      const used = new Set(d.pages.flatMap(p => p.words))
      expect(unit.newWords.filter(w => used.has(w)).length).toBeGreaterThanOrEqual(3)
      expect(d.questions).toHaveLength(GRADUATION.questions)
      for (const q of d.questions) expect(new Set([q.answer, ...q.others]).size).toBe(q.others.length + 1)
      expect(d.retell).toHaveLength(GRADUATION.retellPictures)
      for (const p of d.patterns) expect(p.frame).toContain('___')
    }
  })
  it('without narration stays not-central; with pictures and audio only narration is missing', () => {
    for (const d of ISLAND3_READER_DRAFTS) {
      expect(materialReadiness(toBookMaterials(d, () => null, () => null)).missing).toEqual(['narration', 'questions', 'retell'])
      const full = materialReadiness(toBookMaterials(d, pic, i => `/a/q${i}.wav`))
      expect(full).toMatchObject({ central: false, today: false, missing: ['narration'] })
    }
  })
})

describe('island 3 reader drafts — today-book fit', () => {
  it('every draft reaches COVERAGE.independent (and so today) with only the words taught through its level', () => {
    for (const d of ISLAND3_READER_DRAFTS) {
      const level = CURRICULUM_UNITS.find(u => u.id === d.unitId)!.levelOrder
      const coverage = bookCoverage({ pages: d.pages.map(p => ({ text: p.text })) } as never, [...wordsIntroducedThrough(level), 'pip'], new Date('2026-12-14T00:00:00Z'))
      expect(coverage, d.unitId).toBeGreaterThanOrEqual(COVERAGE.independent)
    }
  })
  it('bookWordBases maps -s, -es and -ies endings to base candidates', () => {
    expect(bookWordBases('tries')).toContain('try')
    expect(bookWordBases('goes')).toContain('go')
    expect(bookWordBases('cats')).toContain('cat')
    expect(bookWordBases('is')).toEqual(['is'])
  })
})
