// apps/web/src/lib/reader/__tests__/book-showcase.test.ts
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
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
      expect(existsSync(resolve('public', image.src.slice(1)))).toBe(true)
    }
    expect(new Set(images.map(image => image.src)).size).toBe(images.length)
  })
})
