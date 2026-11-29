// apps/web/src/components/library/shared/__tests__/book-detail-navigation.test.tsx
// Real sheet, preview loading and Dialog history; routing, data and reader rendering are doubles.
import { createRequire } from 'node:module'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { chromium, expect as browserExpect, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const requireVitest = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path?: string; namespace?: string }
interface PluginBuild {
  onResolve(options: { filter: RegExp }, callback: (args: { path: string; kind: string }) => Resolved | undefined | Promise<Resolved>): void
  onLoad(options: { filter: RegExp; namespace: string }, callback: (args: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(path: string, options: { resolveDir: string; kind: string }): Promise<Resolved>
}
const { build } = createRequire(requireVitest.resolve('vite'))('esbuild') as {
  build(options: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}
const ENTRY = `import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { NetflixDetailSheet } from '@/components/library/shared/NetflixDetailSheet'
import { toBookDetailVariant } from '@/lib/library/book-detail-variant'
window.calls = []
window.previewReads = []
window.previewFailures = 0
history.replaceState({}, '', location.href)
let pending
window.router = { push(href) {
  window.calls.push({ href, overlay: !!history.state?.vocaflowOverlayId })
  pending = setTimeout(() => history.pushState({}, '', href), 60)
} }
window.addEventListener('popstate', () => clearTimeout(pending))
function App() {
  const [open, setOpen] = useState(false)
  const enrolled = !location.search.includes('catalog')
  const bookId = new URLSearchParams(location.search).has('cast') ? 'b7706416-107f-4758-9402-f90603c7310c' : 'book-one'
  const variant = toBookDetailVariant({ id: bookId, title: 'Test book',
    enrollment_state: enrolled ? 'in_progress' : 'not_enrolled',
    cta_href: enrolled ? '/text/chapter-two?mode=read' : '/library/books/book-one',
    cta_label: enrolled ? '이어서 학습' : '미리보고 내 학습에 추가',
    has_comic: true, comic_href: '/text/chapter-two/comic',
  }, null, {})
  return <><button onClick={() => setOpen(true)}>Open book</button>
    {open && <NetflixDetailSheet variant={variant} onClose={() => setOpen(false)} />}</>
}
createRoot(document.getElementById('root')).render(<App />)`
const doubles: Record<string, string> = {
  'next/navigation': 'export const useRouter = () => window.router',
  'next/link': `import React from 'react'; export default function Link({href,onClick,...props}) {
    return <a {...props} href={href} onClick={e => { onClick?.(e)
      if (!e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault(); window.router.push(href)
      }
    }} />
  }`,
  'next/image': 'export default function Image(){return null}',
  '@/components/library/vocab/VocabSpreadSheet': 'export function VocabSpreadSheet(){return null}',
  '@/lib/supabase/client': `export function createClient() { return { auth: { getUser: async () => ({ data: { user: null } }) } } }`,
  '@/lib/library/reader-queries': `export async function listChapters() {
    if (window.previewFailures-- > 0) throw Error('network')
    return [{chapter_idx:1,chapter_title:'First chapter'}]
  }
  export async function getChapterContent(client, id, idx) {
    window.previewReads.push({id,idx})
    return {chapter_idx:idx,content:'First chapter preview text.'}
  }`,
  '@/components/library/reader/BookContentReader': `export function BookContentReader({initialContent,mode}) {
    return <article data-preview-mode={mode}>{initialContent.content}</article>
  }`,
}
let server: http.Server
let browser: Browser
let page: Page
let origin: string
beforeAll(async () => {
  const result = await build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    plugins: [{ name: 'test-boundaries', setup(b) {
      b.onResolve({ filter: /.*/ }, a =>
        a.path in doubles ? { path: a.path, namespace: 'double' } : undefined)
      b.onLoad({ filter: /.*/, namespace: 'double' }, a => ({ contents: doubles[a.path], loader: 'jsx', resolveDir: WEB }))
      b.onResolve({ filter: /^@\// }, a => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
    } }],
  })
  const html = `<html><meta charset="utf-8"><body><div id="root"></div><script>${result.outputFiles[0].text}</script></body></html>`
  server = http.createServer((_req, res) => { res.setHeader('content-type', 'text/html'); res.end(html) })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
  page = await browser.newPage()
})
afterAll(async () => { await browser?.close(); server?.close() })
beforeEach(async () => { await page.goto(`${origin}/library/books?enroll=in_progress`) })

async function open() {
  await page.getByRole('button', { name: 'Open book' }).click()
  await page.waitForFunction(() => !!history.state?.vocaflowOverlayId)
}
async function expectDestination(href: string) {
  await browserExpect.poll(() => page.url()).toBe(origin + href)
  expect(await page.evaluate(() => (window as unknown as { calls: unknown[] }).calls))
    .toEqual([{ href, overlay: false }])
}
it('shows the curated cast in a book introduction and omits it for books without one', async () => {
  await open()
  const castName = '주요 등장인물'
  const intro = page.getByRole('dialog', { name: 'Test book', exact: true })
  await browserExpect(intro.getByRole('region', { name: castName })).toHaveCount(0)

  await page.goto(`${origin}/library/books?catalog=1&cast=1`)
  await open()
  const cast = intro.getByRole('region', { name: castName })
  await browserExpect(cast.getByRole('listitem')).toHaveCount(4)
  await browserExpect(cast.getByRole('heading', { name: '셜록 홈스' })).toBeVisible()
  await browserExpect(cast.getByText('Sherlock Holmes', { exact: true })).toBeVisible()
  await browserExpect(cast.getByText(/관찰과 추론으로 사건을 푸는 탐정/)).toBeVisible()
})
it('continue waits for popup Back before routing to the saved learning chapter', async () => {
  await open()
  await page.getByRole('link', { name: '이어서 학습', exact: true }).click()
  await expectDestination('/text/chapter-two?mode=read')
  await page.goBack()
  expect(page.url()).toBe(`${origin}/library/books?enroll=in_progress`)
})
for (const query of ['catalog=1', 'enroll=in_progress']) {
  it(`first-chapter preview opens in a popup and returns to details (${query})`, async () => {
    await page.goto(`${origin}/library/books?${query}`)
    await open()
    await page.getByRole('button', { name: '본문 미리보기', exact: true }).click()
    const popup = page.getByRole('dialog', { name: 'Test book — 본문 미리보기', exact: true })
    await browserExpect(popup.getByText('First chapter preview text.')).toBeVisible()
    expect(await popup.locator('article').getAttribute('data-preview-mode')).toBe('user-preview')
    expect(page.url()).toBe(`${origin}/library/books?${query}`)
    expect(await page.evaluate(() => (window as unknown as { calls: unknown[] }).calls)).toEqual([])
    expect(await page.evaluate(() => (window as unknown as { previewReads: unknown[] }).previewReads)).toEqual([{ id: 'book-one', idx: 1 }])
    await popup.getByRole('button', { name: '미리보기 닫기' }).click()
    await browserExpect(popup).toHaveCount(0)
    await browserExpect(page.getByRole('dialog', { name: 'Test book', exact: true })).toBeVisible()
    await browserExpect(page.getByRole('button', { name: '본문 미리보기', exact: true })).toBeFocused()
  })
}
it('preview supports retry after loading fails', async () => {
  await page.evaluate(() => { (window as unknown as { previewFailures: number }).previewFailures = 1 })
  await open()
  await page.getByRole('button', { name: '본문 미리보기', exact: true }).click()
  const popup = page.getByRole('dialog', { name: 'Test book — 본문 미리보기', exact: true })
  await browserExpect(popup.getByRole('alert')).toBeVisible()
  await popup.getByRole('button', { name: '다시 불러오기' }).click()
  await browserExpect(popup.getByText('First chapter preview text.')).toBeVisible()
})
for (const close of ['Escape', 'Back']) {
  it(`${close} closes only the preview and preserves the shelf filter`, async () => {
    await open()
    const parentId = await page.evaluate(() => history.state.vocaflowOverlayId)
    await page.getByRole('button', { name: '본문 미리보기', exact: true }).click()
    await page.waitForFunction(id => history.state.vocaflowOverlayId !== id, parentId)
    if (close === 'Back') await page.goBack()
    else await page.keyboard.press('Escape')
    await browserExpect(page.getByRole('dialog', { name: 'Test book — 본문 미리보기', exact: true })).toHaveCount(0)
    await page.waitForFunction(id => history.state.vocaflowOverlayId === id, parentId)
    expect(await page.getByRole('dialog').count()).toBe(1)
    expect(page.url()).toBe(`${origin}/library/books?enroll=in_progress`)
  })
}
it('comic links use the same safe transition', async () => {
  await open()
  await page.getByRole('link', { name: '만화로 읽기' }).click()
  await expectDestination('/text/chapter-two/comic')
})
it('modified clicks preserve native link behavior and keep the dialog open', async () => {
  await open()
  const result = await page.getByRole('link', { name: '이어서 학습', exact: true }).evaluate(a => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })
    // Avoid actually opening a tab while recording whether React prevented the link.
    let prevented = false
    document.addEventListener('click', e => { prevented = e.defaultPrevented; e.preventDefault() }, { once: true })
    a.dispatchEvent(event)
    return prevented
  })
  expect(result).toBe(false)
  expect(await page.getByRole('dialog').count()).toBe(1)
})
it('closing without navigation stays on the filtered shelf', async () => {
  await open()
  await page.getByRole('button', { name: '나중에' }).click()
  await page.waitForFunction(() => !history.state?.vocaflowOverlayId)
  expect(page.url()).toBe(`${origin}/library/books?enroll=in_progress`)
})
