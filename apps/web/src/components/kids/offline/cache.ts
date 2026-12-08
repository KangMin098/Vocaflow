// apps/web/src/components/kids/offline/cache.ts
import type { PlayOfflinePreparation } from '@/app/kids/_data/offline-types'
import { isKidsAsset } from '../contracts'
export const OFFLINE_PUBLIC_CACHE = 'everyen-play-offline-public-v1'
export const OFFLINE_SHELL = '/everyen/play/offline'
const BUDGET = 128 * 1024 * 1024
export interface OfflineCacheProgress { bytes: number; files: number; totalBytes: number; totalFiles: number }
export function isOfflinePublicPath(path: string): boolean {
  return isKidsAsset(path) || (/^\/_next\/static\/[a-zA-Z0-9_./()%+-]+\.(js|css|woff2?)$/.test(path) && !path.split('/').includes('..') && !/%(?:2e|2f|5c)/i.test(path))
}
export function normalizeOfflineStaticPath(path: string): string {
  const match = /^(\/_next\/static\/[^?]+)\?v=\d+$/.exec(path)
  return match && isOfflinePublicPath(match[1]) ? match[1] : path
}
async function publicResponse(path: string, fetcher: typeof fetch): Promise<Response> {
  const response = await fetcher(path, { credentials: 'omit', redirect: 'error', cache: 'reload' })
  // Next development responses may say no-store. Explicitly reviewed public paths and
  // the static-shell marker establish cache eligibility; personalized responses never do.
  if (!response.ok || response.redirected || response.type === 'opaque' || /private/i.test(response.headers.get('cache-control') ?? '') || response.headers.has('set-cookie')) throw new Error('공개 놀이 자료를 확인하지 못했어요.')
  return response
}
export async function prepareOfflineCache(preparation: PlayOfflinePreparation, onProgress?: (progress: OfflineCacheProgress) => void, deps: { fetcher?: typeof fetch; caches?: CacheStorage; parse?: (html: string) => string[] } = {}): Promise<{ bytes: number; files: number }> {
  const fetcher = deps.fetcher ?? fetch, storage = deps.caches ?? caches
  const shell = await publicResponse(OFFLINE_SHELL, fetcher)
  if (!shell.headers.get('content-type')?.includes('text/html')) throw new Error('오프라인 화면을 확인하지 못했어요.')
  const shellBytes = new Uint8Array(await shell.arrayBuffer())
  const html = new TextDecoder().decode(shellBytes)
  const parse = deps.parse ?? ((source: string) => {
    const document = new DOMParser().parseFromString(source, 'text/html')
    if (!document.querySelector('meta[name="everyen-play-offline"][content="1"]')) throw new Error('공개 오프라인 화면이 아니에요.')
    return [...document.querySelectorAll('script[src],link[rel="stylesheet"][href],link[rel="preload"][as="font"][href]')].filter(element => element.tagName === 'SCRIPT' || !/^https?:\/\//.test(element.getAttribute('href') ?? '')).map(element => element.getAttribute(element.tagName === 'SCRIPT' ? 'src' : 'href') ?? '')
  })
  // Marker is checked independently too, so a test parser cannot bypass the public-shell gate.
  if (!/<meta\b[^>]*name=["']everyen-play-offline["'][^>]*content=["']1["'][^>]*>/i.test(html) && !/<meta\b[^>]*content=["']1["'][^>]*name=["']everyen-play-offline["'][^>]*>/i.test(html)) throw new Error('공개 오프라인 화면이 아니에요.')
  const staticPaths = [...new Set(parse(html).map(normalizeOfflineStaticPath))]
  if (staticPaths.some(path => !isOfflinePublicPath(path))) throw new Error('화면 자료 주소를 확인하지 못했어요.')
  const assets = new Map(preparation.assets.map(asset => [asset.path, asset]))
  if (assets.size !== preparation.assets.length || preparation.assets.some(asset => !isKidsAsset(asset.path) || !Number.isSafeInteger(asset.bytes) || asset.bytes < 1 || !/^[a-f0-9]{64}$/.test(asset.sha256))) throw new Error('놀이 자료 목록을 확인하지 못했어요.')
  const declaredBytes = preparation.assets.reduce((sum, asset) => sum + asset.bytes, shellBytes.length)
  if (declaredBytes > BUDGET) throw new Error('놀이 자료의 보관 크기를 확인해 주세요.')
  const paths = [...new Set([...staticPaths, ...assets.keys()])]
  const records: { path: string; bytes: Uint8Array; headers: Headers }[] = [{ path: OFFLINE_SHELL, bytes: shellBytes, headers: shell.headers }]
  let bytes = shellBytes.length, files = 1
  for (const path of paths) {
    const response = await publicResponse(path, fetcher)
    const reader = response.body?.getReader()
    if (!reader) throw new Error('놀이 자료를 읽지 못했어요.')
    const chunks: Uint8Array[] = []; let length = 0
    while (true) {
      const item = await reader.read()
      if (item.done) break
      length += item.value.length
      if (bytes + length > BUDGET || (assets.has(path) && length > assets.get(path)!.bytes)) { await reader.cancel(); throw new Error('놀이 자료 크기가 달라요. 다시 받아 주세요.') }
      chunks.push(item.value)
    }
    const content = new Uint8Array(length); let offset = 0
    for (const chunk of chunks) { content.set(chunk, offset); offset += chunk.length }
    const asset = assets.get(path)
    if (asset) {
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', content)), byte => byte.toString(16).padStart(2, '0')).join('')
      if (length !== asset.bytes || hash !== asset.sha256) throw new Error('놀이 자료 검증이 끝나지 않았어요. 다시 받아 주세요.')
    }
    bytes += length; files++
    records.push({ path, bytes: content, headers: response.headers })
    onProgress?.({ bytes, files, totalBytes: Math.max(declaredBytes, bytes), totalFiles: paths.length + 1 })
  }
  // Nothing is written until every required file has passed validation.
  const cache = await storage.open(OFFLINE_PUBLIC_CACHE)
  // Immutable build/media URLs first; publish the shell only after all of them are present.
  for (const record of [...records.slice(1), records[0]]) {
    const headers = new Headers(record.headers)
    headers.delete('set-cookie'); headers.delete('content-encoding'); headers.set('Content-Length', String(record.bytes.length))
    await cache.put(record.path, new Response(Uint8Array.from(record.bytes).buffer, { status: 200, headers }))
  }
  return { bytes, files }
}
export async function registerOfflineWorker(): Promise<ServiceWorkerRegistration> {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) throw new Error('이 브라우저에서는 오프라인 보관을 사용할 수 없어요.')
  return navigator.serviceWorker.register('/everyen-play-sw.js', { scope: '/everyen/play' })
}
