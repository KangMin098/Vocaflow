// apps/web/src/lib/play-content/__tests__/reviewed-story-art.test.ts
import { describe, expect, it } from 'vitest'
import { reviewedBookImage, reviewedStoryImage } from '../reviewed-story-art'
import reviewed from '../reviewed-story-art.generated.json'

describe('reviewed local story art', () => {
  it('maps all reviewed pages only when the original story and sentence agree', () => {
    for (const [id, pages] of Object.entries(reviewed)) for (const [page, data] of pages.entries()) {
      const original = `https://media.invalid/own-stories/${id}/immutable-${page}.webp`
      expect(reviewedStoryImage(original, page, data.text)).toBe(data.src)
      expect(reviewedStoryImage(original, page, 'A different sentence.')).toBe(original)
    }
  })
  it('does not replace unknown, malformed, out-of-range or unrelated book content', () => {
    const src = '/books/other/p1.webp'
    for (const page of [-1, 0.5, 999, NaN]) expect(reviewedStoryImage(src, page, 'I see the sun.')).toBe(src)
    expect(reviewedStoryImage('/own-stories/unit-fit-unknown/hash.webp', 0, 'I see the sun.')).toContain('unknown')
  })
  it('resolves display choices without mutating their answer identity', () => {
    const [id, rows] = Object.entries(reviewed)[0]
    const pages = rows.map((row, index) => ({ image: `/own-stories/${id}/hash-${index}.webp`, text: row.text }))
    const before = JSON.stringify(pages)
    expect(reviewedBookImage(pages, pages[0].image)).toBe(rows[0].src)
    expect(JSON.stringify(pages)).toBe(before)
    expect(reviewedBookImage(pages, '/another-cover.webp')).toBe('/another-cover.webp')
  })
})
