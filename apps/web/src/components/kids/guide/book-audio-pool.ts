// apps/web/src/components/kids/guide/book-audio-pool.ts
import { bookClipKey, GUIDE_BOOK_CACHE, keepBook, type VerifiedClip } from '@/lib/play-device/book-store'
import { clipIdOf, expectedClipHash, verifyClip, type ClipVerifyDeps } from '@/lib/play-device/clip-verify'

/** 한 권을 열어 둔 동안 사전 받기와 재생이 같은 검증 작업을 기다린다. */
export function bookAudioPool(index: Parameters<typeof verifyClip>[1], report: ClipVerifyDeps['report']) {
  const downloads = new Set<AbortController>()
  const mismatched = new Set<string>()
  const pending = new Map<string, Promise<string | null>>()
  const original = new Map<string, string>()
  const bodies = new Map<string, ArrayBuffer>()
  let generation = 0
  const hashed = (src: string) => !!expectedClipHash(clipIdOf(src), index, src)

  function load(src: string): Promise<string | null> {
    const existing = pending.get(src)
    if (existing) return existing
    const current = generation
    const controller = new AbortController()
    downloads.add(controller)
    // 파일 수신에만 제한을 둔다. 재생 길이나 일시 정지 시간은 세지 않는다.
    const timeout = setTimeout(() => controller.abort(), 30_000)
    const key = bookClipKey(src, index)
    const verify = (cached?: Response) => verifyClip(src, index, {
      fetch: url => cached ? Promise.resolve(cached) : fetch(url, { signal: controller.signal }),
      report: (url, reason) => {
        if (current !== generation) return
        if (reason === 'mismatch') mismatched.add(url)
        report?.(url, reason)
      },
      toUrl: bytes => {
        if (current !== generation) return ''
        if (key) bodies.set(src, bytes)
        if (!hashed(src)) return src
        const url = URL.createObjectURL(new Blob([bytes], { type: src.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav' }))
        original.set(url, src)
        return url
      },
    })
    async function resolve() {
      if (key && key !== src && typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(GUIDE_BOOK_CACHE)
          const cached = await cache.match(key)
          if (current !== generation) return null
          if (cached) {
            const result = await verify(cached)
            if (result.state === 'ok') return result
            if (current !== generation) return null
            await cache.delete(key)
          }
        } catch { /* 보관함이 막혀 있어도 원본은 대조해서 들을 수 있다. */ }
      }
      return current === generation ? verify() : null
    }
    const job = resolve().then(check => {
      if (!check || current !== generation) return null
      if (check.state !== 'bad') return check.url
      if (check.reason === 'fetch') pending.delete(src)
      return null
    }).catch(() => {
      if (current === generation) pending.delete(src)
      return null
    }).finally(() => {
      clearTimeout(timeout)
      downloads.delete(controller)
    })
    pending.set(src, job)
    return job
  }

  async function warm(bookId: string, srcs: string[]) {
    const current = generation
    const results = await Promise.all(srcs.map(load))
    if (current !== generation) return
    const good: VerifiedClip[] = [], bad: string[] = []
    srcs.forEach((src, i) => {
      const key = bookClipKey(src, index)
      if (!key) return
      const bytes = bodies.get(src)
      if (results[i] && bytes) good.push({ src: key, bytes })
      else if (mismatched.has(src)) bad.push(key)
      bodies.delete(src)
    })
    if (typeof caches !== 'undefined' && (good.length || bad.length)) await keepBook(bookId, good, bad)
  }

  function clear() {
    generation++
    downloads.forEach(controller => controller.abort())
    downloads.clear()
    mismatched.clear()
    original.forEach((_, url) => URL.revokeObjectURL(url))
    original.clear()
    pending.clear()
    bodies.clear()
  }
  return { load, warm, clear, hashed, source: (url: string) => original.get(url) ?? url }
}
