// apps/web/src/lib/play-device/__tests__/book-store.test.ts
import { describe, expect, it, vi } from 'vitest'
import { keepBook, storedBooks, touchIndex } from '../book-store'

function fakeCaches() {
  const store = new Map<string, Response>()
  const cache = {
    match: async (key: string) => store.get(key)?.clone(),
    put: async (key: string, res: Response) => { store.set(key, res) },
    delete: async (key: string) => store.delete(key),
  }
  return { store, caches: { open: async () => cache } as unknown as CacheStorage }
}
const fetchOf = (sizes: Record<string, number>) => vi.fn(async (src: string) => sizes[src] ? new Response(new Uint8Array(sizes[src])) : new Response(null, { status: 404 }))

describe('book-store (B5 보관 20권)', () => {
  it('touchIndex keeps the newest N and evicts clips no kept book uses', () => {
    const e = (id: string, srcs: string[]) => ({ bookId: id, srcs, bytes: 1 })
    const { index, evicted } = touchIndex({ books: [e('b', ['/s', '/b']), e('a', ['/s', '/a'])] }, e('c', ['/c']), 2)
    expect(index.books.map(b => b.bookId)).toEqual(['c', 'b'])
    expect(evicted).toEqual(['/a'])
  })
  it('stores verified clips once, measures bytes, and skips failures', async () => {
    const { caches } = fakeCaches()
    const fetch = fetchOf({ '/x.wav': 10, '/y.wav': 5 })
    const entry = await keepBook('b1', ['/x.wav', '/x.wav', '/y.wav', '/missing.wav', null], { caches, fetch })
    expect(entry).toEqual({ bookId: 'b1', srcs: ['/x.wav', '/y.wav'], bytes: 15 })
    await keepBook('b1', ['/x.wav'], { caches, fetch })
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(await storedBooks({ caches })).toEqual({ books: 1, bytes: 10 })
  })
  it('evicts the oldest book past the limit', async () => {
    const { caches, store } = fakeCaches()
    const fetch = fetchOf({ '/a': 1, '/b': 1, '/c': 1 })
    for (const id of ['a', 'b', 'c']) await keepBook(id, [`/${id}`], { caches, fetch, limit: 2 })
    expect(store.has('/a')).toBe(false)
    expect(store.has('/c')).toBe(true)
    expect((await storedBooks({ caches })).books).toBe(2)
  })
})
