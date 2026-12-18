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
  const fresh = new Set<string>()
  let book: { id: string; sources: readonly string[] } | undefined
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
        if (!cached && key && key !== src) fresh.add(src)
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

  async function warm(bookId: string, srcs: string[], onVerified?: (src: string) => void) {
    const current = generation
    book = { id: bookId, sources: srcs }
    // 미리 받기만 세 개로 제한한다. 누른 문장은 load로 바로 받고, 같은 파일은 pending을 공유한다.
    const results = new Array<string | null>(srcs.length)
    let next = 0
    async function preload() {
      while (current === generation && next < srcs.length) {
        const i = next++
        const src = srcs[i]
        const url = await load(src)
        results[i] = url
        if (current === generation && url && bodies.has(src)) onVerified?.(src)
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, srcs.length) }, preload))
    if (current !== generation) return
    const good: VerifiedClip[] = [], bad: string[] = []
    srcs.forEach((src, i) => {
      const key = bookClipKey(src, index)
      if (!key) return
      const bytes = bodies.get(src)
      // 미리 받기에 실패한 뒤 직접 눌러 다시 받은 소리도 보관한다.
      if (bytes && (results[i] || fresh.has(src))) {
        good.push({ src: key, bytes })
        fresh.delete(src)
      } else if (mismatched.has(src)) bad.push(key)
    })
    if (typeof caches === 'undefined' || !(good.length || bad.length)) return
    const entry = await keepBook(bookId, good, bad)
    if (current !== generation) return
    // 재시도 때 이미 대조한 파일도 같은 책의 색인에 남겨 둔다.
    if (results.every(Boolean)) bodies.clear()
    return entry
  }

  function retryMissing() {
    for (const src of mismatched) pending.delete(src)
    mismatched.clear()
  }

  // 끝까지 받지 못해도 대조가 끝난 공개 낭독은 다음에 이어 듣는다. 녹음과 외부 주소는 제외한다.
  function savePartial() {
    if (!book || !fresh.size || typeof caches === 'undefined') return
    const retain = new Set<string>()
    const clips: VerifiedClip[] = []
    for (const src of book.sources) {
      const key = bookClipKey(src, index)
      if (!key) continue
      retain.add(key)
      const bytes = bodies.get(src)
      if (key !== src && fresh.has(src) && bytes) clips.push({ src: key, bytes })
    }
    if (clips.length) return keepBook(book.id, clips, [], { retain }).catch(() => undefined)
  }

  function clear() {
    generation++
    const saving = savePartial()
    book = undefined
    fresh.clear()
    downloads.forEach(controller => controller.abort())
    downloads.clear()
    mismatched.clear()
    original.forEach((_, url) => URL.revokeObjectURL(url))
    original.clear()
    pending.clear()
    bodies.clear()
    return saving
  }
  return { load, warm, retryMissing, clear, hashed, source: (url: string) => original.get(url) ?? url }
}
