// apps/web/src/lib/reader/__tests__/book-showcase.test.ts
import { readerWebpEvidence } from './reader-delivery-evidence'
import { describe, expect, it } from 'vitest'
import { reviewedBookShowcase } from '../reviewed-book-illustrations'

const ANNE = '294e13f7-85c1-4281-aa54-2fbc35c1de42'
const UNPUBLISHED = 'unpublished-book'

describe('discovery artwork selection', () => {
  it('never exposes artwork for an empty or unpublished catalog', () => {
    expect(reviewedBookShowcase([])).toEqual([])
    expect(reviewedBookShowcase([UNPUBLISHED])).toEqual([])
  })

  it('returns only published book artwork and keeps chapter content private', () => {
    const images = reviewedBookShowcase([ANNE, UNPUBLISHED, ANNE])
    expect(images.length).toBeGreaterThan(0)
    expect(images.length).toBeLessThanOrEqual(2)
    for (const image of images) {
      expect(Object.keys(image).sort()).toEqual(['bookId', 'position', 'src'])
      expect(image.bookId).toBe(ANNE)
      expect(readerWebpEvidence(image.src.replace(/-720\.webp$/, ''), 720).bytes).toBeGreaterThan(0)
    }
    expect(new Set(images.map(image => image.src)).size).toBe(images.length)
  })

  it('keeps technical-book diagrams out of the story mural', () => {
    const CODE = 'e3691325-9f31-4265-9f6f-62568d27d4c8', AOSA = '9e5e497e-f7bd-47ec-820d-2a52003311a6'
    expect(reviewedBookShowcase([CODE, AOSA])).toEqual([])
    expect(reviewedBookShowcase([CODE, ANNE]).every(image => image.bookId === ANNE)).toBe(true)
  })
})
