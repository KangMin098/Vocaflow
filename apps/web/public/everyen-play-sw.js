// apps/web/public/everyen-play-sw.js
/* Public opt-in shell/media cache only. Authenticated pages and APIs never enter this cache. */
const PLAY_CACHE = 'everyen-play-offline-public-v1'
const PLAY_SHELL = '/everyen/play/offline'
const DAY_CACHE = 'everyen-play-day-v1' // 하루 미리 받기(lib/play-device/day-prefetch.ts)
const GUIDE_BOOK_CACHE = 'everyen-play-guide-books-v1' // 이끎 책 클립(최근 20권, lib/play-device/book-store.ts)
function playPublicPath(path) {
  return /^\/kids\/media\/[a-zA-Z0-9/_-]+\.(mp3|m4a|mp4|wav|webp|png|svg)$/.test(path) || (/^\/_next\/static\/[a-zA-Z0-9_./()%+-]+\.(js|css|woff2?)$/.test(path) && !path.split('/').includes('..') && !/%(?:2e|2f|5c)/i.test(path))
}
async function playRange(response, header) {
  const bytes = await response.arrayBuffer(), size = bytes.byteLength
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  const invalid = () => new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
  if (!match || (!match[1] && !match[2])) return invalid()
  let start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  let end = match[1] ? (match[2] ? Number(match[2]) : size - 1) : size - 1
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || (!match[1] && Number(match[2]) === 0) || start < 0 || start >= size || end < start) return invalid()
  end = Math.min(end, size - 1)
  const headers = new Headers(response.headers)
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`); headers.set('Content-Length', String(end - start + 1)); headers.set('Accept-Ranges', 'bytes')
  return new Response(bytes.slice(start, end + 1), { status: 206, headers })
}
self.addEventListener('install', event => { event.waitUntil(self.skipWaiting()) })
self.addEventListener('activate', event => { event.waitUntil(self.clients.claim()) })
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || (url.search && !(url.pathname.startsWith('/_next/static/') && /^\?v=\d+$/.test(url.search)))) return
  if (playPublicPath(url.pathname)) {
    event.respondWith((async () => {
      const response = (await (await caches.open(PLAY_CACHE)).match(url.pathname)) ?? (await (await caches.open(GUIDE_BOOK_CACHE)).match(url.pathname)) ?? (await (await caches.open(DAY_CACHE)).match(url.pathname))
      if (!response) return fetch(request)
      const range = request.headers.get('range')
      return range ? playRange(response, range) : response
    })())
    return
  }
  if (request.mode !== 'navigate' || !['/everyen/play', '/everyen/play/', PLAY_SHELL, '/everyen/play/course', '/everyen/play/complete'].includes(url.pathname)) return
  event.respondWith((async () => {
    try { return await fetch(request) }
    catch {
      const shell = await (await caches.open(PLAY_CACHE)).match(PLAY_SHELL)
      if (shell && url.pathname !== PLAY_SHELL) return Response.redirect(new URL(PLAY_SHELL, self.location.origin).href, 302)
      return shell ?? new Response('Connect to prepare everyEn Play.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
    }
  })())
})
