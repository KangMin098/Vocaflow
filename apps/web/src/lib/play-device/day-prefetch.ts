// apps/web/src/lib/play-device/day-prefetch.ts
// 하루 미리 받기(60차 5) — 아이가 그날 코스를 시작하면 그날 틀 수 있는 소리(낱말 · 문장 · 안내 · 오늘의 책 쪽 낭독)와 그림을 한 번에 받아 둔다.
// - 목록(dayManifest)은 순수: 코스 · 책 자료를 훑어 앱 경로(/kids/media/...)와 Storage 클립 주소를 모으고, 재생 때와 같은 길(guideLineSrc → voiceSrc)로 실제 주소를 정한다.
// - 받기(prefetchDay)는 Cache API(everyen-play-day-v1)에 넣고, 같은 바이트로 메모리 blob 주소도 만든다. Cache API 가 없거나 막히면 메모리 blob 만.
// - 재생(dayClipUrl)은 받아 둔 blob 주소를 먼저 준다 — 하루 도중 망이 끊겨도 그날은 끝까지 소리가 난다. 없으면 원래 주소 그대로.
// 아이 화면에는 수 · 글을 띄우지 않는다(받는 중 표시는 dayPrefetchState 의 'ready' 여부 하나뿐).
import { voiceSrc } from '@/lib/play-content/voice'
import { guideLineSrc } from '@/lib/play-content/guide-line'

export const DAY_CACHE = 'everyen-play-day-v1'
const AUDIO_EXT = /\.(wav|mp3|m4a|ogg)$/i
const PICTURE_EXT = /\.(webp|png|svg|jpe?g)$/i
const APP_MEDIA = /^\/kids\/media\/[a-zA-Z0-9/_.@-]+\.(wav|mp3|m4a|ogg|webp|png|svg|jpe?g)$/i
const STORAGE_MEDIA = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/[^?#\s]+\.(wav|mp3|m4a|ogg|webp|png|svg|jpe?g)$/i

export interface DayManifest { audio: string[]; pictures: string[] }
export type ClipResolver = (path: string) => string | null

/** 앱 소리 경로 → 실제로 틀 주소. 재생 길과 같다: 안내 자리 cedar 한마디 → voiceSrc(cedar · voice-g1 · 원래). '' 은 조용한 자리라 받지 않는다. */
export const defaultResolve: ClipResolver = path => guideLineSrc(path) ?? (voiceSrc(path) || null)

/** 자료 안의 문자열을 모두 훑는다(깊이 제한 · 순환 방지). */
function walk(value: unknown, out: Set<string>, seen: WeakSet<object>, depth: number): void {
  if (typeof value === 'string') { if (APP_MEDIA.test(value) || STORAGE_MEDIA.test(value)) out.add(value); return }
  if (!value || typeof value !== 'object' || depth > 24 || seen.has(value)) return
  seen.add(value)
  for (const item of Array.isArray(value) ? value : Object.values(value)) walk(item, out, seen, depth + 1)
}

/** 그날 틀 수 있는 소리 · 그림 목록. sources 는 코스 · 오늘의 책 자료 등(모양을 가리지 않는다). 순서는 처음 나온 차례. */
export function dayManifest(sources: readonly unknown[], resolve: ClipResolver = defaultResolve): DayManifest {
  const found = new Set<string>()
  const seen = new WeakSet<object>()
  for (const source of sources) walk(source, found, seen, 0)
  const audio = new Set<string>(), pictures = new Set<string>()
  for (const item of found) {
    if (PICTURE_EXT.test(item)) { pictures.add(item); continue }
    if (!AUDIO_EXT.test(item)) continue
    const url = item.startsWith('/kids/media/') ? resolve(item) : item
    if (url) audio.add(url)
  }
  return { audio: [...audio], pictures: [...pictures] }
}

/** 63차 3: 목록에 그림 주소를 더한다(앱 그림 · Storage 그림만 · 겹치면 한 번). 섬마다 움직임 그림을 그 섬에서만 받을 때 쓴다 */
export function withPictures(manifest: DayManifest, urls: readonly string[]): DayManifest {
  const pictures = new Set(manifest.pictures)
  for (const u of urls) if (PICTURE_EXT.test(u) && (APP_MEDIA.test(u) || STORAGE_MEDIA.test(u))) pictures.add(u)
  return { audio: [...manifest.audio], pictures: [...pictures] }
}

export interface PrefetchDeps { fetcher?: typeof fetch; caches?: CacheStorage | null; makeUrl?: (blob: Blob) => string; now?: () => number }
export interface PrefetchResult { files: number; bytes: number; failed: number; ms: number }

const memory = new Map<string, string>()
const pending = new Map<string, Promise<number>>()
let readyFlag = true
const listeners = new Set<(ready: boolean) => void>()
function setReady(ready: boolean) { if (readyFlag === ready) return; readyFlag = ready; for (const fn of listeners) fn(ready) }

/** 받아 둔 바이트가 있으면 그 blob 주소, 없으면 원래 주소. */
export function dayClipUrl(url: string): string { return memory.get(url) ?? url }
/** 받기가 끝났는가(아이 화면의 조용한 표시용 — 수는 내보내지 않는다). */
export function dayPrefetchReady(): boolean { return readyFlag }
export function onDayPrefetchReady(fn: (ready: boolean) => void): () => void { listeners.add(fn); return () => { listeners.delete(fn) } }
/** 시험용: 메모리 · 상태 비우기 */
export function resetDayPrefetch(): void { memory.clear(); pending.clear(); readyFlag = true; listeners.clear() }

const defaultMakeUrl = (blob: Blob) => (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(blob) : '')

async function one(url: string, fetcher: typeof fetch, cache: Cache | null, makeUrl: (blob: Blob) => string): Promise<number> {
  let response: Response | undefined
  if (cache) { try { response = await cache.match(url) } catch { response = undefined } }
  if (!response) {
    const fresh = await fetcher(url, { credentials: 'omit', mode: 'cors' })
    if (!fresh.ok) throw new Error('fetch')
    if (cache) { try { await cache.put(url, fresh.clone()) } catch { /* 저장 공간이 모자라면 메모리만 */ } }
    response = fresh
  }
  const blob = await response.blob()
  if (!blob.size) throw new Error('empty')
  // 그림은 Cache API(서비스 워커가 /kids/media 그림을 거기서 준다)만 — 메모리 blob 은 소리만.
  const local = AUDIO_EXT.test(url) ? makeUrl(blob) : ''
  if (local) memory.set(url, local)
  return blob.size
}

/**
 * 하루 목록을 받는다. 이미 받은 주소 · 받는 중인 주소는 건너뛴다(여러 번 불러도 안전).
 * 실패한 파일은 셀 뿐 — 그 소리는 원래 주소로 틀린다. 동시에 6개씩.
 */
export async function prefetchDay(manifest: DayManifest, deps: PrefetchDeps = {}): Promise<PrefetchResult> {
  const fetcher = deps.fetcher ?? (typeof fetch === 'function' ? fetch : null)
  const now = deps.now ?? (() => 0)
  const started = now()
  if (!fetcher) return { files: 0, bytes: 0, failed: 0, ms: 0 }
  let cache: Cache | null = null
  const storage = deps.caches === undefined ? (typeof caches !== 'undefined' ? caches : null) : deps.caches
  if (storage) { try { cache = await storage.open(DAY_CACHE) } catch { cache = null } }
  const makeUrl = deps.makeUrl ?? defaultMakeUrl
  const urls = [...manifest.audio, ...manifest.pictures].filter(url => !memory.has(url))
  let files = 0, bytes = 0, failed = 0, next = 0
  setReady(false)
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++]
      let job = pending.get(url)
      if (!job) { job = one(url, fetcher, cache, makeUrl); pending.set(url, job) }
      try { const size = await job; bytes += size; files++ } catch { failed++ } finally { pending.delete(url) }
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, urls.length) }, worker))
  setReady(true)
  return { files, bytes, failed, ms: now() - started }
}
