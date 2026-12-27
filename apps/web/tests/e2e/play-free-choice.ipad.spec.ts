// apps/web/tests/e2e/play-free-choice.ipad.spec.ts
// Real components and native media with fixture course approval; no live Auth/DB mutation.
import { playActionAliases } from './fixtures/play-action-aliases'
import { test, expect } from '@playwright/test'
import path from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer, type Server } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { adminFixtureCss } from './_support/admin-fixture-css'

const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
let html: string, server: Server
const sockets = new Set<Socket>()
test.use({ trace: 'off', video: 'off' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
  const shims = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const built = await build({ entryPoints: [path.join(__dirname, 'fixtures/play-free-choice-entry.tsx')], outfile: 'free-choice-fixture.js', bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { ...playActionAliases, '@': path.join(web, 'src'), 'next/image': shims, 'next/navigation': shims, 'next/link': shims, '@/lib/analytics/client': shims }, define: { 'process.env.NODE_ENV': '"development"' } })
  const css = await adminFixtureCss(web), kidsCss = ['kids.css', 'kids-tablet.css', 'kids-delight.css', 'kids-world.css'].map(file => readFileSync(path.join(web, 'src/components/kids', file), 'utf8')).join('\n')
  html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}\n${kidsCss}\n${built.outputFiles.filter((file: { path: string }) => file.path.endsWith('.css')).map((file: { text: string }) => file.text).join('\n')}</style></head><body><main id="root"></main><script>window.playFreeChoiceFixture={played:[],errors:[],closed:0,mount:null};</script><script>${built.outputFiles.find((file: { path: string }) => file.path.endsWith('.js')).text}</script></body></html>`
})
test.afterAll(async () => { if (server) await new Promise<void>(resolve => { server.close(() => resolve()); for (const socket of sockets) socket.destroy() }); sockets.clear() })

test('published activities replay independently and a three-part challenge stays local', async ({ page }, info) => {
  const errors: string[] = [], unexpected: string[] = []
  server = createServer((request, response) => {
    const url = new URL(request.url!, 'http://localhost')
    if (url.pathname === '/free-choice-fixture') { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); response.end(html); return }
    if (!/^\/kids\/[a-zA-Z0-9/_-]+\.(wav|png|webp|svg|mp3|m4a)$/.test(url.pathname)) { response.writeHead(404); response.end(); return }
    const file = path.join(web, 'public', url.pathname)
    if (!existsSync(file)) { response.writeHead(404); response.end(); return }
    const bytes = readFileSync(file), contentType = file.endsWith('.wav') ? 'audio/wav' : file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : file.endsWith('.svg') ? 'image/svg+xml' : 'audio/mpeg'
    const headers = { 'Content-Type': contentType, 'Accept-Ranges': 'bytes' }, match = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '')
    if (match && request.method === 'GET') { const first = Number(match[1]), last = Math.min(match[2] ? Number(match[2]) : bytes.length - 1, bytes.length - 1); if (first > last) { response.writeHead(416); response.end(); return } response.writeHead(206, { ...headers, 'Content-Length': last - first + 1, 'Content-Range': `bytes ${first}-${last}/${bytes.length}` }); response.end(bytes.subarray(first, last + 1)); return }
    response.writeHead(200, { ...headers, 'Content-Length': bytes.length }); response.end(request.method === 'HEAD' ? undefined : bytes)
  })
  server.on('connection', socket => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)) })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => { const url = new URL(route.request().url()); if (url.origin === origin && (url.pathname === '/free-choice-fixture' || url.pathname.startsWith('/kids/'))) return route.continue(); if (url.protocol === 'blob:') return route.continue(); unexpected.push(`${route.request().method()} ${url.pathname}`); return route.abort() })
  await page.goto(`${origin}/free-choice-fixture`)
  await expect(page.getByRole('dialog')).toBeVisible()
  for (const button of await page.getByRole('dialog').getByRole('button').all()) {
    const box = await button.boundingBox()
    expect(box).not.toBeNull(); expect(box!.width).toBeGreaterThanOrEqual(64); expect(box!.height).toBeGreaterThanOrEqual(64)
  }
  expect(await page.getByRole('dialog').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('free-choice-shelf.png') })
  await page.getByRole('button', { name: '듣고 고르기', exact: true }).click()
  const first = page.getByRole('button', { name: '듣고 고르기 1', exact: true })
  await first.click()
  await page.getByRole('button', { name: '해', exact: true }).click()
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  await expect(first).toBeVisible()
  await first.click()
  await expect(page.locator('.kids-choice-scene')).toHaveAttribute('data-state', 'listening')
  await page.getByRole('button', { name: '고르기로 돌아가기', exact: true }).click()
  await page.evaluate(() => window.playFreeChoiceFixture.mount('challenge'))
  await page.getByRole('button', { name: '듣고 고르기', exact: true }).click()
  for (const answer of ['해', '비', '책']) {
    await page.getByRole('button', { name: answer, exact: true }).click()
    await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  }
  await expect(page.getByRole('button', { name: '다시 도전', exact: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('challenge-complete.png') })
  await page.getByRole('button', { name: '다시 도전', exact: true }).click()
  await expect(page.locator('.kids-choice-scene')).toHaveAttribute('data-state', 'listening')
  await page.evaluate(() => window.playFreeChoiceFixture.mount('library'))
  await page.getByRole('button', { name: '그림책 소리 내어 읽기', exact: true }).click()
  await page.locator('.kids-library-book').click()
  const read = page.getByRole('dialog', { name: 'Read the book out loud', exact: true })
  await expect(read).toBeVisible()
  await read.getByRole('button', { name: '이 책장 소리 듣기', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.playFreeChoiceFixture.played.includes('/kids/media/sun-moon/story.wav'))).toBe(true)
  await read.getByRole('button', { name: '마이크 없이 책 소리 내어 읽기', exact: true }).click()
  await expect(read.getByRole('button', { name: '마이크 없이 책 소리 내어 읽기', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: info.outputPath('readaloud-without-microphone.png') })
  await read.getByRole('button', { name: '책장으로 돌아가기', exact: true }).click()
  await page.getByRole('button', { name: '그림책 소리 듣기', exact: true }).click()
  await page.locator('.kids-library-book').click()
  await expect(page.locator('.kids-book-scene')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.playFreeChoiceFixture.played.length)).toBeGreaterThan(0)
  expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})
