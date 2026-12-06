// apps/web/src/components/library/books/__tests__/BookCast.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { BookCast } from '../BookCast'
import { getFilmBookPortraits } from '@/lib/library/film-book-cast'

const selection = vi.hoisted(() => ({ style: undefined as 'base' | 'film' | undefined }))
vi.mock('swr', () => ({ default: () => ({ data: selection.style }) }))

const odyssey = '081c63b7-c6f4-4c77-bf4f-fd55b08a734e'

describe('BookCast film portraits', () => {
  it('shows the four reviewed Odyssey film portraits when the stored choice is film', () => {
    selection.style = 'film'
    const html = renderToStaticMarkup(<BookCast bookId={odyssey} />)
    expect(html.match(/<img /g)).toHaveLength(4)
    expect(html.match(/src="\/reading-illustrations\/cast\/the-odyssey-film-2026\//g)).toHaveLength(4)
    expect(html).toContain('/reading-illustrations/cast/the-odyssey-film-2026/olympus-v1.webp')
  })

  it('uses the base portraits for the base choice and waits for an unresolved choice', () => {
    selection.style = 'base'
    expect(renderToStaticMarkup(<BookCast bookId={odyssey} />))
      .toContain('/reading-illustrations/cast/the-odyssey/odysseus.webp')
    selection.style = undefined
    const waiting = renderToStaticMarkup(<BookCast bookId={odyssey} />)
    expect(waiting).toContain('오디세우스')
    expect(waiting).not.toContain('<img ')
  })

  it.each([odyssey, '3ad17074-9702-47dc-9271-2c07508a429c', 'ac506006-6147-4d23-8dba-72698eb7e9ae', '4e5376a7-16e6-4591-ab7f-763b70b862ad'])(
    'keeps each reviewed film portrait inside its source sheet for %s', bookId => {
      for (const portrait of Object.values(getFilmBookPortraits(bookId)!)) {
        if (typeof portrait === 'string') continue
        const [left, top, size] = portrait.region
        const [width, height] = portrait.canvas
        expect(left).toBeGreaterThanOrEqual(0)
        expect(top).toBeGreaterThanOrEqual(0)
        expect(size).toBeGreaterThan(0)
        expect(left + size).toBeLessThanOrEqual(width)
        expect(top + size).toBeLessThanOrEqual(height)
      }
    },
  )
})
