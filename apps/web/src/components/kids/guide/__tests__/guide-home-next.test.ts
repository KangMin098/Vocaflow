// apps/web/src/components/kids/guide/__tests__/guide-home-next.test.ts
import { describe, expect, it } from 'vitest'
import { GUIDE_MAIL_SHOWN, nextGuideBook, type GuideMailView } from '../GuideHomeShelf'
import type { GuideBook } from '../guide-types'

const book = (id: string) => ({ id, guide: {} }) as unknown as GuideBook
const mail = (bookId: string): GuideMailView => ({ bookId, readAt: '2026-12-15T00:00:00.000Z', title: bookId, en: '', pipKo: '', done: false })

describe('nextGuideBook', () => {
  it('skips every read book even past the shown mail cards', () => {
    const books = Array.from({ length: 10 }, (_, i) => book(`b${i}`))
    const read = books.slice(0, 9).map(b => mail(b.id))
    expect(read.length).toBeGreaterThan(GUIDE_MAIL_SHOWN)
    expect(nextGuideBook(books, read)?.id).toBe('b9')
    expect(nextGuideBook(books, books.map(b => mail(b.id)))).toBeNull()
  })
})
