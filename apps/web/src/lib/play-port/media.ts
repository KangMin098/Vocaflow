// apps/web/src/lib/play-port/media.ts
// 패드 앱: 보호자 인증이 필요한 그림·소리(이야기 미디어)는 <img src>·<audio> 로 토큰을 실어 보낼 수 없다.
// 스냅샷 안의 그 주소들을 앱이 Bearer 로 받아 기기 안 임시 주소(blob:)로 바꾼다. 웹은 쿠키로 바로 받으므로 쓰지 않는다.
import { playFetch } from './endpoint'

export const PRIVATE_MEDIA = /^\/api\/kids\/story-media\?/

type Fetcher = (path: string, init?: RequestInit) => Promise<Response>

export function createMediaResolver(options: { fetcher?: Fetcher; toUrl?: (blob: Blob) => string; revoke?: (url: string) => void; concurrency?: number } = {}) {
  const fetcher = options.fetcher ?? ((path: string, init?: RequestInit) => playFetch(path, init))
  const revoke = options.revoke ?? (url => URL.revokeObjectURL(url))
  const toUrl = options.toUrl ?? (blob => URL.createObjectURL(blob))
  const cache = new Map<string, Promise<string>>()
  let active = 0
  const waiting: Array<() => void> = []
  const slot = async () => { if (active >= (options.concurrency ?? 4)) await new Promise<void>(resolve => waiting.push(resolve)); active++ }
  const release = () => { active--; waiting.shift()?.() }

  /** 한 주소 → blob 주소. 실패하면 원래 주소를 돌려준다(화면의 「다시 불러오기」가 그대로 동작한다). 실패는 기억하지 않는다. */
  function one(src: string): Promise<string> {
    const found = cache.get(src)
    if (found) return found
    const job = (async () => {
      await slot()
      try {
        const response = await fetcher(src, { cache: 'no-store' })
        if (!response.ok) throw new Error('media')
        return toUrl(await response.blob())
      } finally { release() }
    })()
    cache.set(src, job)
    job.catch(() => cache.delete(src))
    return job.catch(() => src)
  }

  /** 스냅샷 전체를 훑어 비공개 미디어 주소만 바꾼 새 값을 만든다(원본은 그대로). */
  async function resolve<T>(data: T): Promise<T> {
    const found = new Set<string>()
    const walk = (value: unknown) => {
      if (typeof value === 'string') { if (PRIVATE_MEDIA.test(value)) found.add(value); return }
      if (Array.isArray(value)) { value.forEach(walk); return }
      if (value && typeof value === 'object') Object.values(value).forEach(walk)
    }
    walk(data)
    if (!found.size) return data
    const resolved = new Map(await Promise.all([...found].map(async src => [src, await one(src)] as const)))
    const swap = (value: unknown): unknown => {
      if (typeof value === 'string') return resolved.get(value) ?? value
      if (Array.isArray(value)) return value.map(swap)
      if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, swap(item)]))
      return value
    }
    return swap(data) as T
  }
  /** 로그아웃·아이 바꾸기: 받아 둔 그림·소리를 기기에서 지운다(다른 보호자·아이가 쓰지 않게, 메모리도 돌려준다). */
  function clear() {
    const jobs = [...cache.values()]
    cache.clear()
    for (const job of jobs) void job.then(url => { if (url.startsWith('blob:')) revoke(url) }, () => {})
  }
  return { resolve, one, clear }
}

/** 패드 앱이 함께 쓰는 하나(화면과 셸이 같은 캐시를 본다). */
export const appMedia = createMediaResolver()
