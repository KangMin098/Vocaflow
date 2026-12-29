// apps/web/src/lib/play-device/__tests__/day-prefetch.test.ts
// 하루 미리 받기(60차 5): 목록 만들기 · 캐시에서 끊긴 망 재생 · 다시 불러도 안전.
import { afterEach, describe, expect, it } from 'vitest'
import { DAY_CACHE, dayClipUrl, dayManifest, dayPrefetchReady, prefetchDay, resetDayPrefetch } from '../day-prefetch'

const STORE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/play-book-audio/openai/cedar/'
const course = {
  id: 'c1', revision: '1', title: 'Day', welcomeAudio: '/kids/media/sun-moon/welcome.wav', completeAudio: '/kids/media/sun-moon/done.wav',
  activities: [
    { id: 'a1', kind: 'listen', promptAudio: '/kids/media/sun-moon/guide-listen.wav', words: [{ word: 'cat', audio: '/kids/media/w/cat.wav', picture: '/kids/media/p/cat.webp' }] },
    { id: 'a2', kind: 'repeat', sentence: { audio: '/kids/media/s/hush.wav' }, note: 'not a path', other: 42 },
  ],
}
const book = { elements: { narration_v2: { sentences: [{ clear: { url: `${STORE}b1/p01s1.wav` } }, { clear: { url: `${STORE}b1/p01s1.wav` } }] } }, illustrations: [{ url: 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/books/b1/p1.webp' }] }
const resolve = (path: string) => path.endsWith('hush.wav') ? null : path.includes('guide-') ? `${STORE}guide/listen.wav` : path.includes('cat.wav') ? `${STORE}w/cat.wav` : path

describe('dayManifest', () => {
  it('코스 · 책의 소리(낱말 · 문장 · 안내 · 쪽 낭독)와 그림을 모으고, 재생 길로 주소를 정한다', () => {
    const m = dayManifest([course, book], resolve)
    expect(m.audio).toEqual(['/kids/media/sun-moon/welcome.wav', '/kids/media/sun-moon/done.wav', `${STORE}guide/listen.wav`, `${STORE}w/cat.wav`, `${STORE}b1/p01s1.wav`])
    expect(m.pictures).toEqual(['/kids/media/p/cat.webp', 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/books/b1/p1.webp'])
  })
  it('조용한 자리(주소 없음)는 받지 않고, 같은 소리는 한 번만, 순환 자료에도 멈추지 않는다', () => {
    const loop: Record<string, unknown> = { a: '/kids/media/x/a.wav' }
    loop.self = loop
    const m = dayManifest([loop, loop, course], resolve)
    expect(m.audio.filter(u => u.endsWith('/x/a.wav'))).toHaveLength(1)
    expect(m.audio.some(u => u.includes('hush'))).toBe(false)
  })
  it('다른 곳 주소 · 경로 밖 문자열은 넣지 않는다', () => {
    expect(dayManifest([{ a: 'https://evil.example/x.wav', b: '/kids/media/x.wav?x=1', c: 'cat' }], resolve)).toEqual({ audio: [], pictures: [] })
  })
})

class MemCache {
  store = new Map<string, Response>()
  async match(k: string) { return this.store.get(k)?.clone() }
  async put(k: string, r: Response) { this.store.set(k, r) }
}
function memCaches() {
  const caches = new Map<string, MemCache>()
  const storage = { open: async (n: string) => { if (!caches.has(n)) caches.set(n, new MemCache()); return caches.get(n)! } } as unknown as CacheStorage
  return { caches, storage }
}
let urlN = 0
const makeUrl = () => `blob:test/${++urlN}`

describe('prefetchDay', () => {
  afterEach(() => resetDayPrefetch())
  it('받은 소리는 blob 주소로 틀고, 망이 끊긴 뒤에도 그날은 캐시에서 끝까지 나온다', async () => {
    const m = { audio: [`${STORE}a.wav`, `${STORE}b.wav`], pictures: ['/kids/media/p/cat.webp'] }
    const { caches, storage } = memCaches()
    let online = true, calls = 0
    const fetcher = (async () => { calls++; if (!online) throw new TypeError('offline'); return new Response(new Uint8Array([1, 2, 3])) }) as unknown as typeof fetch
    let t = 1000
    const r = await prefetchDay(m, { fetcher, caches: storage, makeUrl, now: () => (t += 50) })
    expect(r).toMatchObject({ files: 3, bytes: 9, failed: 0, ms: 50 })
    expect(dayClipUrl(`${STORE}a.wav`)).toMatch(/^blob:/)
    expect(caches.get(DAY_CACHE)!.store.has('/kids/media/p/cat.webp')).toBe(true)
    // 그림은 메모리 blob 을 만들지 않는다(서비스 워커가 캐시에서 준다).
    expect(dayClipUrl('/kids/media/p/cat.webp')).toBe('/kids/media/p/cat.webp')
    // 망이 끊기고 새로 연 화면(메모리가 빈) — 캐시에서 다시 blob 을 만든다.
    online = false
    resetDayPrefetch()
    calls = 0
    const again = await prefetchDay(m, { fetcher, caches: storage, makeUrl })
    expect(again.failed).toBe(0)
    expect(calls).toBe(0)
    expect(dayClipUrl(`${STORE}b.wav`)).toMatch(/^blob:/)
  })
  it('Cache API 가 없으면 메모리 blob 만 · 이미 받은 것은 다시 받지 않는다 · 실패는 원래 주소로', async () => {
    let calls = 0
    const fetcher = (async (url: string) => { calls++; return url.endsWith('bad.wav') ? new Response('', { status: 404 }) : new Response(new Uint8Array([9])) }) as unknown as typeof fetch
    const m = { audio: [`${STORE}a.wav`, `${STORE}bad.wav`], pictures: [] }
    const r = await prefetchDay(m, { fetcher, caches: null, makeUrl })
    expect(r).toMatchObject({ files: 1, failed: 1 })
    expect(dayClipUrl(`${STORE}bad.wav`)).toBe(`${STORE}bad.wav`)
    await prefetchDay(m, { fetcher, caches: null, makeUrl })
    expect(calls).toBe(3)
    expect(dayPrefetchReady()).toBe(true)
  })
})
