// apps/web/tests/e2e/play-offline.ipad.spec.ts
// Codex development acceptance: native SW, encrypted IDB and media; APIs are synthetic, not live Auth/DB.
import { playActionAliases } from './fixtures/play-action-aliases'
import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { KIDS_COURSES } from '../../src/app/kids/_data/catalog'
import { courseAssets, type KidsActivity } from '../../src/components/kids/contracts'
import type { PlayOfflinePreparation, PlayOfflineSyncInput } from '../../src/app/kids/_data/offline-types'

const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const childId = '11111111-1111-4111-8111-111111111111', guardianId = '22222222-2222-4222-8222-222222222222'
let server: Server, origin: string, script: string, css: string, preparation: PlayOfflinePreparation
let conflict = true, networkDown = false, requests: PlayOfflineSyncInput[] = []
const activity = KIDS_COURSES[0].activities.find(item => item.kind === 'listen')! as Extract<KidsActivity, { kind: 'listen' }>
const course = { ...KIDS_COURSES[0], id: 'offline-browser-course', activities: Array.from({ length: 5 }, (_, index) => ({ ...activity, id: `offline-browser-${index}` })) }
test.use({ serviceWorkers: 'allow', trace: 'off', video: 'off', screenshot: 'only-on-failure' })
test.beforeAll(async () => {
  const requireTool = createRequire(path.join(web, 'package.json'))
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
  const shim = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const result = await build({ entryPoints: [path.join(__dirname, 'fixtures/play-offline-entry.tsx')], outfile: 'play-offline.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { ...playActionAliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  script = result.outputFiles.find((file: { path: string }) => file.path.endsWith('.js')).text
  css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ['kids.css', 'kids-tablet.css', 'kids-course-trail.css'].map(name => readFileSync(path.join(web, 'src/components/kids', name), 'utf8')).join('\n') + result.outputFiles.filter((file: { path: string }) => file.path.endsWith('.css')).map((file: { text: string }) => file.text).join('\n')
  const paths = [...new Set([...courseAssets(course), ...courseAssets(KIDS_COURSES[1]), ...['start', 'pending', 'error', 'connect'].map(name => `/kids/media/expansion/offline-${name}-v1.wav`)])]
  preparation = { version: 1, guardianId, childId, preparedAt: new Date().toISOString(), serverDate: '2026-12-08', current: { course, initialIndex: 0 }, next: KIDS_COURSES[1], assets: paths.map(asset => { const bytes = readFileSync(path.join(web, 'public', asset)); return { path: asset, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') } }) }
  server = createServer(async (request, response) => {
    if (networkDown) { request.socket.destroy(); return }
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')
      if (url.pathname === '/everyen/play/offline-data') { response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' }); response.end(JSON.stringify(preparation)); return }
      if (url.pathname === '/everyen/play/offline-sync') {
        const buffers = []; for await (const chunk of request) buffers.push(chunk)
        const input = JSON.parse(Buffer.concat(buffers).toString()) as PlayOfflineSyncInput; requests.push(input)
        response.writeHead(conflict ? 409 : 200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' }); response.end(JSON.stringify(conflict ? { error: 'conflict' } : { acknowledged: input.attempts.map(entry => entry.index), serverDate: '2026-12-08' })); return
      }
      if (url.pathname === '/everyen/play' || url.pathname === '/everyen/play/offline') { response.writeHead(200, { 'Content-Type': 'text/html' }); response.end('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="everyen-play-offline" content="1"><link rel="stylesheet" href="/_next/static/play-offline.css"></head><body style="margin:0"><div id="root"></div><script src="/_next/static/play-offline.js"></script></body></html>'); return }
      if (url.pathname === '/_next/static/play-offline.js') { response.writeHead(200, { 'Content-Type': 'text/javascript' }); response.end(script); return }
      if (url.pathname === '/_next/static/play-offline.css') { response.writeHead(200, { 'Content-Type': 'text/css' }); response.end(css); return }
      if (url.pathname === '/everyen-play-sw.js') { response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); response.end(readFileSync(path.join(web, 'public/everyen-play-sw.js'))); return }
      const file = path.resolve(web, 'public', `.${decodeURIComponent(url.pathname)}`), allowed = path.join(web, 'public/kids/media') + path.sep
      if (!url.pathname.startsWith('/kids/media/') || !file.startsWith(allowed) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); response.end(); return }
      const bytes = readFileSync(file), headers = { 'Content-Type': file.endsWith('.wav') ? 'audio/wav' : file.endsWith('.webp') ? 'image/webp' : file.endsWith('.png') ? 'image/png' : 'audio/mpeg', 'Accept-Ranges': 'bytes' }
      if (request.headers.range) { const match = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range), start = match ? Number(match[1]) : bytes.length, end = match ? Math.min(match[2] ? Number(match[2]) : bytes.length - 1, bytes.length - 1) : -1; if (start > end) { response.writeHead(416, { ...headers, 'Content-Range': `bytes */${bytes.length}` }); response.end(); return } response.writeHead(206, { ...headers, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${bytes.length}` }); response.end(bytes.subarray(start, end + 1)); return }
      response.writeHead(200, { ...headers, 'Content-Length': bytes.length }); response.end(bytes)
    } catch { response.writeHead(500); response.end() }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve)); origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
test.afterAll(async () => { server?.closeAllConnections(); if (server) await new Promise<void>(resolve => server.close(() => resolve())) })
async function unlock(page: Page) { await page.getByLabel('이 기기 암호', { exact: true }).fill('offline-test-123'); await page.getByRole('button', { name: '자료 열기', exact: true }).click(); await expect(page.locator('[data-offline-index]')).toBeVisible() }
async function learnerControlsFit(page: Page) {
  const viewport = page.viewportSize()!
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  for (const button of await page.getByRole('button').all()) {
    if (!await button.isVisible()) continue
    const box = await button.boundingBox(); expect(box).not.toBeNull()
    expect(box!.width).toBeGreaterThanOrEqual(44); expect(box!.height).toBeGreaterThanOrEqual(44)
    expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.y).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1); expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1)
  }
}
test('encrypted offline course survives reload, plays native media, retains conflicts and syncs once', async ({ page, context }, testInfo) => {
  conflict = true; networkDown = false; requests = []
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/everyen/play`)
  test.skip(!await page.evaluate(() => Boolean(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext)), 'This WebKit build omits Web Audio; run native offline audio acceptance on Linux/macOS WebKit.')
  await page.getByLabel('이 기기 암호 (8자 이상)').fill('offline-test-123')
  await page.getByLabel('이 기기에 자료와 응답을 보관하는 데 동의해요.').check()
  await page.getByRole('button', { name: '이 기기에 준비하기', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('이 기기에 준비했어요', { timeout: 60000 })
  await page.getByRole('link', { name: '연결 없이 이어하기 열기' }).click()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBeTruthy()
  // Windows WebKit's setOffline can reject navigation before dispatching to SW.
  // Drop every real server socket to exercise network failure without mocking SW/media.
  networkDown = true
  if (testInfo.project.name === 'chromium') await context.setOffline(true)
  await page.goto(`${origin}/everyen/play`); await expect(page).toHaveURL(`${origin}/everyen/play/offline`); await unlock(page)
  for (let index = 0; index < 5; index++) {
    await expect(page.locator('[data-offline-index]')).toHaveAttribute('data-offline-index', String(index))
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    if (index === 0) {
      try { await expect.poll(() => page.evaluate(() => (window as unknown as { offlineFixture: { played: string[] } }).offlineFixture.played.length)).toBeGreaterThan(0) }
      catch (error) { console.log(await page.evaluate(() => ({ fixture: (window as unknown as { offlineFixture: unknown }).offlineFixture, visibility: document.visibilityState }))); throw error }
      await page.screenshot({ path: testInfo.outputPath('offline-activity.png') })
      await learnerControlsFit(page)
    }
    if (index === 4) await page.getByRole('button', { name: activity.choices.find(word => word.word !== activity.target.word)!.ko, exact: true }).click()
    await page.getByRole('button', { name: activity.target.ko, exact: true }).click()
    await page.getByRole('button', { name: '다음 활동', exact: true }).click()
    await expect(page.locator('[data-offline-index]')).toHaveAttribute('data-offline-index', String(index + 1))
    if (index === 0) { await page.reload(); await unlock(page); await expect(page.locator('[data-offline-index]')).toHaveAttribute('data-offline-index', '1') }
  }
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('offline-pending.png') })
  await learnerControlsFit(page)
  const encrypted = await page.evaluate(async () => new Promise<string>((resolve, reject) => { const request = indexedDB.open('everyen-play-offline-encrypted-v1', 1); request.onerror = () => reject(request.error); request.onsuccess = () => { const db = request.result, tx = db.transaction('encrypted-slot', 'readonly'), read = tx.objectStore('encrypted-slot').get('one'); tx.oncomplete = () => { resolve(JSON.stringify(read.result)); db.close() }; tx.onerror = () => reject(tx.error) } }))
  expect(encrypted).not.toContain(childId); expect(encrypted).not.toContain(guardianId); expect(encrypted).not.toContain('offline-test-123'); expect(encrypted).not.toContain('firstResponse')
  const cacheKeys = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async name => (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname)))).flat())
  expect(cacheKeys.every(url => url === '/everyen/play/offline' || url.startsWith('/kids/media/') || url.startsWith('/_next/static/'))).toBe(true)
  networkDown = false; await context.setOffline(false)
  await page.getByRole('button', { name: 'Send saved answers', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'We could not send your answers' })).toBeVisible()
  await page.reload(); await unlock(page); await expect(page.locator('[data-offline-index]')).toHaveAttribute('data-offline-index', '5')
  conflict = false; await page.getByRole('button', { name: 'Send saved answers', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Sent! Your next course' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send saved answers' })).toHaveCount(0)
  expect(requests).toHaveLength(2); expect(requests[0]).toEqual(requests[1]); expect(requests[1].guardianId).toBe(guardianId); expect(requests[1].attempts).toHaveLength(5)
  expect(requests[1].attempts[4].attempt.firstResponse).toEqual([activity.choices.find(word => word.word !== activity.target.word)!.word])
  expect(errors).toEqual([])
})

test('guardian can archive conflicting ciphertext and prepare again without losing it', async ({ page }) => {
  networkDown = false; conflict = true; requests = []
  await page.goto(`${origin}/everyen/play`)
  test.skip(!await page.evaluate(() => Boolean(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext)), 'Native Web Audio is absent from this build.')
  await page.getByLabel('이 기기 암호 (8자 이상)').fill('offline-test-123'); await page.getByLabel('이 기기에 자료와 응답을 보관하는 데 동의해요.').check(); await page.getByRole('button', { name: '이 기기에 준비하기', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('이 기기에 준비했어요', { timeout: 60000 }); await page.getByRole('link', { name: '연결 없이 이어하기 열기' }).click(); await unlock(page)
  await page.getByRole('button', { name: 'Start', exact: true }).click(); await page.getByRole('button', { name: activity.target.ko, exact: true }).click(); await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  await page.getByRole('button', { name: 'Send saved answers', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: 'We could not send your answers' })).toBeVisible()
  await page.getByText('보호자: 다른 기기와 응답 충돌', { exact: true }).click(); await page.getByLabel('자료 관리 암호', { exact: true }).fill('offline-test-123'); await page.getByLabel('서버 기록은 유지하고 충돌 응답을 기기에 따로 보관할게요.').check(); await page.getByRole('button', { name: '충돌 응답 보관하고 다시 준비', exact: true }).click()
  await expect(page.getByRole('heading', { name: '연결 없이 이어하기', exact: true })).toBeVisible()
  const state = await page.evaluate(async () => new Promise<{ active: boolean; count: number; archive: string }>((resolve, reject) => { const request = indexedDB.open('everyen-play-offline-encrypted-v1', 1); request.onerror = () => reject(request.error); request.onsuccess = () => { const db = request.result, tx = db.transaction('encrypted-slot', 'readonly'), store = tx.objectStore('encrypted-slot'), active = store.get('one'), records = store.getAll(); tx.oncomplete = () => { resolve({ active: Boolean(active.result), count: records.result.length, archive: JSON.stringify(records.result) }); db.close() } } }))
  expect(state.active).toBe(false); expect(state.count).toBe(1); expect(state.archive).not.toContain(childId); expect(state.archive).not.toContain('firstResponse')
  await page.goto(`${origin}/everyen/play`); await page.getByLabel('이 기기 암호 (8자 이상)').fill('offline-test-123'); await page.getByLabel('이 기기에 자료와 응답을 보관하는 데 동의해요.').check(); await page.getByRole('button', { name: '이 기기에 준비하기', exact: true }).click(); await expect(page.getByRole('status')).toContainText('이 기기에 준비했어요', { timeout: 60000 })
})
