// apps/web/src/lib/play-device/__tests__/book-store.test.ts
import { describe, expect, it, vi } from 'vitest'
import { bookClipKey, hasBook, keepBook, storedBooks, touchIndex, verifyAndKeep } from '../book-store'
import { sha256Hex } from '../clip-verify'

function fakeCaches() {
  const store = new Map<string, Response>()
  const cache = {
    match: async (key: string) => store.get(key)?.clone(),
    put: async (key: string, res: Response) => { store.set(key, res) },
    delete: async (key: string) => store.delete(key),
  }
  return { store, caches: { open: async () => cache } as unknown as CacheStorage }
}
const buf = (n: number) => new Uint8Array(n).buffer as ArrayBuffer

describe('book-store (B5 보관 20권)', () => {
  it('touchIndex keeps the newest N and evicts clips no kept book uses', () => {
    const e = (id: string, srcs: string[]) => ({ bookId: id, srcs, bytes: 1 })
    const { index, evicted } = touchIndex({ books: [e('b', ['/s', '/b']), e('a', ['/s', '/a'])] }, e('c', ['/c']), 2)
    expect(index.books.map(b => b.bookId)).toEqual(['c', 'b'])
    expect(evicted).toEqual(['/a'])
  })
  it('stores the given verified bytes, measures size, and deletes bad clips', async () => {
    const { caches, store } = fakeCaches()
    store.set('/bad.wav', new Response('old'))
    const entry = await keepBook('b1', [{ src: '/x.wav', bytes: buf(10) }, { src: '/x.wav', bytes: buf(10) }, { src: '/y.wav', bytes: buf(5) }], ['/bad.wav'], { caches })
    expect(entry).toEqual({ bookId: 'b1', srcs: ['/x.wav', '/y.wav'], bytes: 15 })
    expect(store.has('/bad.wav')).toBe(false)
    expect(await storedBooks({ caches })).toEqual({ books: 1, bytes: 15 })
    expect(await hasBook('b1', ['/x.wav'], { caches })).toBe(true)
  })
  it('concurrent keeps do not drop each other from the index; oldest past limit is evicted', async () => {
    const { caches, store } = fakeCaches()
    await Promise.all(['a', 'b', 'c'].map(id => keepBook(id, [{ src: `/${id}`, bytes: buf(1) }], [], { caches, limit: 2 })))
    expect((await storedBooks({ caches })).books).toBe(2)
    expect(store.has('/a')).toBe(false)
    expect(store.has('/c')).toBe(true)
  })
  it('verifyAndKeep caches only hash-matching bytes, removes mismatches, and skips a stored book', async () => {
    const { caches, store } = fakeCaches()
    const good = new TextEncoder().encode('ok').buffer as ArrayBuffer
    const index = { sha256: { 'guide/g': await sha256Hex(good), 'guide/m': 'f'.repeat(64) } }
    const fetch = vi.fn(async () => ({ ok: true, arrayBuffer: async () => good }))
    const srcs = ['/kids/media/voice-g1/guide/g.wav', '/kids/media/voice-g1/guide/m.wav']
    const result = await verifyAndKeep('b', srcs, index, { fetch, toUrl: () => '' }, { caches })
    expect(result?.checks.get(srcs[1])?.state).toBe('bad')
    expect(result?.entry.srcs).toEqual([srcs[0]])
    expect(store.has(srcs[1])).toBe(false)
    expect(await verifyAndKeep('b', [srcs[0]], index, { fetch, toUrl: () => '' }, { caches, skipIfStored: true })).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

it('stores only public narration tied to its content digest and never indexes remote addresses', async () => {
  const { caches, store } = fakeCaches()
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://books.example.org')
  try {
    const bytes = buf(19)
    const hash = await sha256Hex(bytes)
    const url = 'https://books.example.org/storage/v1/object/public/play-book-audio/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/clear/' + hash + '.wav'
    const key = '/__guide-book-audio/' + hash + '.wav'
    for (const other of [url + '?signed=yes', url.replace('clear', 'private'), url.replace('books.', 'other.'), url.replace(hash, '0'.repeat(64)), 'blob:mine']) {
      expect(bookClipKey(other, { urls: { [other]: hash } })).toBeNull()
    }
    expect(bookClipKey(url, {})).toBeNull()
    const index = { urls: { [url]: hash } }
    const fetch = vi.fn(async () => ({ ok: true, arrayBuffer: async () => bytes }))
    const result = await verifyAndKeep('one', [url], index, { fetch, toUrl: () => '' }, { caches })
    expect(result?.entry.srcs).toEqual([key])
    expect(store.has(key)).toBe(true)
    expect(await verifyAndKeep('one', [url], index, { fetch, toUrl: () => '' }, { caches, skipIfStored: true })).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
    await verifyAndKeep('one', [url], index, { fetch: async () => { throw new Error('offline') }, toUrl: () => '' }, { caches })
    expect(await hasBook('one', [key], { caches })).toBe(true)
    await keepBook('two', [{ src: key, bytes }], [], { caches })
    await keepBook('one', [{ src: '/other.wav', bytes }], [], { caches })
    expect(store.has(key)).toBe(true)
    await keepBook('two', [{ src: '/new.wav', bytes }], [], { caches })
    expect(store.has(key)).toBe(false)
  } finally { vi.unstubAllEnvs() }
})
