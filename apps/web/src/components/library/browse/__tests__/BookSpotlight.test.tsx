// apps/web/src/components/library/browse/__tests__/BookSpotlight.test.tsx
// Real React, browser focus, clock, reduced-motion media and discovery CSS; no external requests.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path?: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | undefined | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(path: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const { build } = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}
const doubles: Record<string, string> = {
  'next/image': 'export default function Image(){return null}',
  'next/link': 'export default function Link({href,children}){return <a href={href}>{children}</a>}',
}
const entry = `import {createRoot} from 'react-dom/client'
import {BookSpotlight} from '@/components/library/browse/BookSpotlight'
const first={id:'first',title:'First book',author:null,cefr_level:'A2',cefr_band:null,book_v_level:2,word_count:100,chapter_count:1,reading_minutes:2,cover_image_url:'/first.webp'}
const second={...first,id:'second',title:'The Extraordinary Adventures of a Traveller Through the Mountains and Across the Sea'}
window.opened=[]
createRoot(document.getElementById('root')).render(<BookSpotlight books={[first,second]} recommended={first}
 artwork={[{bookId:'second',src:'/scene.webp',position:'center'}]} onOpen={book=>window.opened.push(book.id)} />)`
let browser: Browser
let page: Page
let server: http.Server
let origin: string

beforeAll(async () => {
  const bundle = await build({ stdin: { contents: entry, resolveDir: WEB, loader: 'tsx' }, bundle: true, write: false,
    format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' },
    plugins: [{ name: 'boundaries', setup(b) {
      b.onResolve({ filter: /.*/ }, a => a.path in doubles ? { path: a.path, namespace: 'double' } : undefined)
      b.onLoad({ filter: /.*/, namespace: 'double' }, a => ({ contents: doubles[a.path], loader: 'jsx', resolveDir: WEB }))
      b.onResolve({ filter: /^@\// }, a => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
    } }],
  })
  const css = readFileSync(resolve(WEB, 'src/components/library/books/book-discovery.css'), 'utf8')
  const html = `<html lang="en"><style>:root{--dur-normal:200ms;--dur-slower:500ms;--dur-loop-slow:30s}body{margin:0}#outside{height:44px}</style><style>${css}</style><button id="outside">Outside</button><div id="root"></div><script>${bundle.outputFiles[0].text}</script></html>`
  server = http.createServer((_, response) => { response.setHeader('content-type', 'text/html'); response.end(html) })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
})
afterAll(async () => { await browser?.close(); server?.close() })
beforeEach(async () => {
  page = await browser.newPage()
  await page.clock.install({ time: new Date('2026-12-02T00:00:00Z') })
  await page.goto(origin)
  await page.locator('.book-spotlight').waitFor()
})
afterEach(async () => { await page.close() })

it('holds the current recommendation while keyboard focus remains inside, even after pointer leave', async () => {
  await page.clock.fastForward(10000)
  expect(await page.locator('h2').textContent()).toBe('First book')
  await page.getByRole('button', { name: '다음 추천 화면' }).focus()
  await page.mouse.move(5, 5)
  await page.clock.fastForward(30000)
  expect(await page.locator('h2').textContent()).toBe('First book')
})

it('keeps a user pause across pointer leave while manual navigation still opens the chosen book', async () => {
  await page.getByRole('button', { name: '상단 삽화 움직임 일시정지' }).click()
  await page.locator('#outside').focus()
  await page.mouse.move(5, 5)
  await page.clock.fastForward(30000)
  expect(await page.locator('section').getAttribute('data-view')).toBe('gallery')
  await page.getByRole('button', { name: '다음 추천 화면' }).click()
  await page.getByRole('button', { name: '책 살펴보기' }).click()
  expect(await page.evaluate(() => (window as unknown as { opened: string[] }).opened)).toEqual(['first'])
  expect(await page.locator('section').getAttribute('data-paused')).toBe('true')
})

it('keeps reduced-motion content stable until the learner chooses a recommendation', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await page.locator('.book-spotlight').waitFor()
  await page.clock.fastForward(30000)
  expect(await page.locator('section').getAttribute('data-view')).toBe('gallery')
  expect(await page.locator('.book-spotlight__mural').evaluate(el => getComputedStyle(el).transform)).toBe('none')
  await page.getByRole('button', { name: '다음 추천 화면' }).click()
  expect(await page.locator('h2').textContent()).toBe('First book')
})

it('removes featured artwork when returning to the illustration wall', async () => {
  await page.getByRole('button', { name: '다음 추천 화면' }).click()
  expect(await page.locator('.book-spotlight__featured-art').count()).toBe(1)
  await page.getByRole('button', { name: '삽화 모아보기', exact: true }).click()
  expect(await page.locator('section').getAttribute('data-view')).toBe('gallery')
  expect(await page.locator('.book-spotlight__featured-art').count()).toBe(0)
})

it('keeps a long title and both action rows separate on a short desktop', async () => {
  await page.setViewportSize({ width: 1024, height: 639 })
  const next = page.getByRole('button', { name: '다음 추천 화면' })
  await next.click()
  await next.click()
  expect(await page.locator('h2').textContent()).toContain('Extraordinary')
  const bounds = await page.locator('section').evaluate(section => {
    const box = (selector: string) => section.querySelector(selector)!.getBoundingClientRect()
    return {
      title: box('h2').top,
      start: section.getBoundingClientRect().top,
      actions: box('.book-spotlight__actions').bottom,
      controls: box('.book-spotlight__controls').top,
      end: section.getBoundingClientRect().bottom,
    }
  })
  expect(bounds.title).toBeGreaterThan(bounds.start)
  expect(bounds.actions).toBeLessThan(bounds.controls)
  expect(bounds.end).toBeLessThanOrEqual(639)
})

it('shows named desktop recommendations and opens the selected title', async () => {
  const target = page.getByRole('button', { name: 'First book 추천 보기' })
  expect(await target.locator('strong').isVisible()).toBe(true)
  await target.click()
  expect(await target.getAttribute('aria-pressed')).toBe('true')
  expect(await page.locator('h2').textContent()).toBe('First book')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await target.locator('strong').isVisible()).toBe(false)
  expect(await target.isVisible()).toBe(true)
})
