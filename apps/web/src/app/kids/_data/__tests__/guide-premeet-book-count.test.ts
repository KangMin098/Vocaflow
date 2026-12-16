// apps/web/src/app/kids/_data/__tests__/guide-premeet-book-count.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
import { premeetWords } from '../guide-server'

const pages = [{ image: '/p1.jpg' }, { image: '/p2.jpg' }]
const elements = (words: unknown[]) => ({ premeet: { words, names: [] } })

describe('premeetWords — 계약 판 5 §17 book_count', () => {
  it('reads a non-negative integer book_count; missing or bad values mean unknown (0, never reviewed)', () => {
    const out = premeetWords(elements([
      { word: 'cart', page: 1, layer: 'story', book_count: 4 },
      { word: 'loom', page: 2, layer: 'story', book_count: -1 },
      { word: 'sled', page: 1, layer: 'story' },
    ]), pages, 3)
    const byWord = Object.fromEntries(out.map(w => [w.word, w.bookCount]))
    expect(byWord).toEqual({ cart: 4, loom: 0, sled: 0 })
  })
})
