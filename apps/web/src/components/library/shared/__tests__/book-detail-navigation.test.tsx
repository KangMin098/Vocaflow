// apps/web/src/components/library/shared/__tests__/book-detail-navigation.test.tsx
// Real sheet, reader, CSS and Dialog history; only routing, DB and speech are doubles.
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { chromium, expect as browserExpect, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import scarlet from '@/lib/reader/__fixtures__/scarlet-ch1.json'
import heldSource from '@/lib/reader/__fixtures__/illustrated-books/great-expectations-ch1.json'
import greatExpectationsFilm from '@/lib/reader/books/great-expectations-film-2016.json'

const WEB = resolve(__dirname, '../../../../..')
const reviewedSlugs = ['anne-of-avonlea', 'northanger-abbey', 'far-from-the-madding-crowd', 'lilith-modern-fantasy', 'antimemetics-original-first-cycle', 'dear-brutus', 'hyacinth-halvey', 'playboy-western-world', 'scp-1730', 'spreading-the-news', 'suppressed-desires', 'the-proposal-west', 'the-wood-beyond-the-world', 'tickless-time', 'trifles', 'troll']
const reviewedSamples = Object.fromEntries(reviewedSlugs.map(slug => {
  const source = JSON.parse(readFileSync(resolve(WEB, `src/lib/reader/public-samples/${slug}-ch1.json`), 'utf8'))
  const book = JSON.parse(readFileSync(resolve(WEB, `src/lib/reader/books/${slug}.json`), 'utf8'))
  return [slug, { source, bookId: book.bookId, definition: book.chapters[0] }]
}))
const requireVitest = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path?: string; namespace?: string }
interface PluginBuild {
  onResolve(options: { filter: RegExp }, callback: (args: { path: string; kind: string }) => Resolved | undefined | Promise<Resolved>): void
  onLoad(options: { filter: RegExp; namespace: string }, callback: (args: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(path: string, options: { resolveDir: string; kind: string }): Promise<Resolved>
}
const { build } = createRequire(requireVitest.resolve('vite'))('esbuild') as {
  build(options: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { path: string; text: string }[] }>
}
const ENTRY = `import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { NetflixDetailSheet } from '@/components/library/shared/NetflixDetailSheet'
import { toBookDetailVariant } from '@/lib/library/book-detail-variant'
import { resolveScarletIllustratedPages, resolveIllustratedPageDefinitions } from '@/lib/reader/illustrated-pages'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { IllustratedBookSpread, prepareIllustratedPageTurn } from '@/components/library/reader/IllustratedBookSpread'
window.calls = []
window.writes = []
window.speeches = []
window.paperPlays = 0
window.cloneCalls = 0
const cloneNode = Node.prototype.cloneNode
Node.prototype.cloneNode = function(...args) { window.cloneCalls++; return cloneNode.apply(this,args) }
HTMLMediaElement.prototype.play = async function() { window.paperPlays++ }
window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
Object.defineProperty(window, 'speechSynthesis', {value: {speaking:false, cancel(){this.speaking=false}, speak(s){this.speaking=true;window.speeches.push(s.text)}}})
window.previewReads = []
window.previewFailures = 0
const reviewedSample = ${JSON.stringify(reviewedSamples)}[new URLSearchParams(location.search).get('reviewed-sample')]
window.fetch = async (input, init) => {
  if (init?.method && init.method !== 'GET') { window.writes.push(input); throw Error('write forbidden') }
  if (window.previewFailures-- > 0) return new Response('{}', {status:503})
  const id = decodeURIComponent(String(input).split('/')[4])
  window.previewReads.push({id,idx:1})
  if (reviewedSample) {
    const {source, definition} = reviewedSample
    return new Response(JSON.stringify({chapters:[],content:source,edition:'public-sample',pages:resolveIllustratedPageDefinitions(source.content,definition.pages,buildParagraphsFromContent(source.content,source.paragraph_offsets),definition.textOnlyPageNumbers)}))
  }
  if (location.search.includes('held-path')) {
    const source = ${JSON.stringify(heldSource)}
    const definition = ${JSON.stringify(greatExpectationsFilm.chapters.find(chapter => chapter.chapter === 1))}
    return new Response(JSON.stringify({chapters:[],content:{...source,chapter_idx:1},pages:resolveIllustratedPageDefinitions(source.content,definition.pages,buildParagraphsFromContent(source.content,source.paragraph_offsets),definition.textOnlyPageNumbers)}))
  }
  if (location.search.includes('illustrated')) {
    const source = ${JSON.stringify(scarlet)}
    return new Response(JSON.stringify({chapters:[],content:{...source,chapter_idx:1},
      pages:resolveScarletIllustratedPages(source.content,source.content_hash,buildParagraphsFromContent(source.content,source.paragraph_offsets))}))
  }
  return new Response(JSON.stringify({ chapters:[{chapter_idx:1,chapter_title:'First chapter'}],
    content:{chapter_idx:1,content:'First chapter preview text.'}, pages:[] }))
}
history.replaceState({}, '', location.href)
let pending
window.router = { push(href) {
  window.calls.push({ href, overlay: !!history.state?.vocaflowOverlayId })
  pending = setTimeout(() => history.pushState({}, '', href), 60)
} }
window.addEventListener('popstate', () => clearTimeout(pending))
function App() {
  const [open, setOpen] = useState(false)
  const [chapter, setChapter] = useState(0)
  const [highlight, setHighlight] = useState(false)
  if (location.search.includes('spread-remount')) {
    const source = ${JSON.stringify(scarlet)}
    const first = resolveScarletIllustratedPages(source.content,source.content_hash,buildParagraphsFromContent(source.content,source.paragraph_offsets))[0]
    const id = chapter ? 'chapter-two' : 'chapter-one', number = chapter ? 21 : 13
    return <><button onClick={() => { prepareIllustratedPageTurn(chapter ? 'chapter-one' : 'chapter-two', chapter ? 13 : 21, chapter ? 'previous' : 'next');setChapter(value=>1-value) }}>장 이동 테스트</button>
      <button onClick={()=>setHighlight(value=>!value)}>문장 강조 갱신</button>
      <IllustratedBookSpread key={id} textId={id} page={{...first,number}}><p>{highlight?'Speaking':'Ready'}</p></IllustratedBookSpread></>
  }
  const enrolled = !location.search.includes('catalog')
  const bookId = reviewedSample?.bookId ?? (new URLSearchParams(location.search).has('cast') ? 'b7706416-107f-4758-9402-f90603c7310c' : 'book-one')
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
  '@/lib/supabase/client': `export function createClient() { return {
    auth: { getUser: async () => ({ data: { user: location.search.includes('enroll') ? {id:'signed-in-not-enrolled'} : null } }) },
    rpc: async (name) => { if(name !== 'lookup_word_meaning') { window.writes.push(name); throw Error('write forbidden') }; return {data:[{found:false,surface:'In',match_via:'not_found'}]} }
  } }`,
}
let server: http.Server
let browser: Browser
let page: Page
let origin: string
beforeAll(async () => {
  const result = await build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'tsx' },
    bundle: true, write: false, outfile: 'detail-test.js', format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    plugins: [{ name: 'test-boundaries', setup(b) {
      b.onResolve({ filter: /.*/ }, a =>
        a.path in doubles ? { path: a.path, namespace: 'double' } : undefined)
      b.onLoad({ filter: /.*/, namespace: 'double' }, a => ({ contents: doubles[a.path], loader: 'jsx', resolveDir: WEB }))
      b.onResolve({ filter: /^@\// }, a => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
    } }],
  })
  const css = readFileSync(process.env.APP_CSS!, 'utf8') + readFileSync(resolve(WEB, 'src/app/fonts.css'), 'utf8')
    + readFileSync(resolve(WEB, 'src/components/library/books/book-discovery.css'), 'utf8')
    + (result.outputFiles.find(file => file.path.endsWith('.css'))?.text ?? '')
  const html = `<html lang="ko" data-skin="tines" class="vf-font-ui vf-font-ko-display vf-font-serif vf-font-mono vf-font-tines-sans vf-font-tines-serif vf-font-tines-mono"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><body class="font-body"><div id="root" data-learner-pc-color="tines"></div><script>${result.outputFiles.find(file => file.path.endsWith('.js'))!.text}</script></body></html>`
  server = http.createServer((req, res) => {
    if (req.url?.startsWith('/reading-illustrations/') || req.url?.startsWith('/library/book-skin/') || req.url === '/sounds/paper-turn.wav') {
      try { res.end(readFileSync(resolve(WEB, 'public', '.' + req.url))); return } catch { res.statusCode = 404; res.end(); return }
    }
    res.setHeader('content-type', 'text/html'); res.end(html)
  })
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
    expect(await popup.locator('[data-public-book-preview]').getAttribute('data-preview-mode')).toBe('user-preview')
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
  await page.getByRole('button', { name: '닫기', exact: true }).click()
  await page.waitForFunction(() => !history.state?.vocaflowOverlayId)
  expect(page.url()).toBe(`${origin}/library/books?enroll=in_progress`)
})

async function openIllustrated(query = 'catalog=1') {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(`${origin}/library/books?${query}&illustrated=1&cast=1`)
  await open()
  await page.getByRole('button', { name: '본문 미리보기', exact: true }).click()
  const preview = page.locator('[data-public-book-preview]')
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '13')
  return preview
}

it.each(reviewedSlugs)('renders the reviewed first chapter without learning writes: %s', async slug => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${origin}/library/books?catalog=1&reviewed-sample=${slug}`)
  await open()
  await page.getByRole('button', { name: '본문 미리보기', exact: true }).click()
  const preview = page.locator('[data-public-book-preview]')
  const pages = reviewedSamples[slug].definition.pages
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', String(pages[0].number))
  const image = preview.locator('[data-book-spread] > figure img').first()
  await browserExpect.poll(() => image.evaluate((element: HTMLImageElement) => ({ url: element.currentSrc, loaded: element.complete && element.naturalWidth > 0 }))).toMatchObject({ loaded: true })
  await browserExpect(preview.locator('[data-keyboard-words]')).toBeVisible()
  if (pages.length > 1) {
    await preview.getByRole('button', { name: '다음 장면', exact: true }).click()
    await browserExpect(preview.locator('[data-illustration]:not([inert] [data-illustration])').first()).toHaveAttribute('data-illustration', String(pages[1].number))
    await preview.getByRole('button', { name: '이전 장면', exact: true }).click()
    await browserExpect(preview.locator('[data-illustration]:not([inert] [data-illustration])').first()).toHaveAttribute('data-illustration', String(pages[0].number))
  } else {
    await browserExpect(preview.getByRole('button', { name: '다음 장면', exact: true })).toBeDisabled()
    await browserExpect(preview.getByRole('button', { name: '이전 장면', exact: true })).toBeDisabled()
  }
  expect(await page.evaluate(() => (window as unknown as { writes: unknown[] }).writes)).toEqual([])
})

for (const identity of ['catalog=1', 'enroll=not_enrolled']) {
  it(`reads, listens and looks up words without enrollment or learning writes (${identity})`, async () => {
    const preview = await openIllustrated(identity)
    await browserExpect(preview.getByRole('button', { name: '그림 속 장면을 원문에서 찾기', exact: true })).toHaveCount(0)
    await browserExpect(preview.getByRole('button', { name: '본문 낱말 뜻 찾기', exact: true })).toHaveCount(0)
    const prose = preview.locator('[data-keyboard-words]')
    await prose.focus(); await page.keyboard.press('Enter')
    const word = preview.locator('[data-lookup]').first()
    await browserExpect(word).toBeFocused()
    await page.keyboard.press('Enter')
    await browserExpect(preview.locator('[data-word-lookup="nonmodal"]')).toBeVisible()
    await page.keyboard.press('Escape')
    await browserExpect(word).toBeFocused()
    await preview.getByRole('button', { name: /^문장 \d+ 듣기$/ }).first().click()
    await browserExpect(preview.getByRole('button', { name: '문장 듣기 정지' })).toBeVisible()
    await preview.getByRole('button', { name: '다음 장면', exact: true }).click()
    await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '14')
    expect(await page.evaluate(() => (window as unknown as { speeches: string[] }).speeches.length)).toBe(1)
    expect(await page.evaluate(() => (window as unknown as { writes: unknown[] }).writes)).toEqual([])
  })
}

it.each([1440, 390])('reads and listens through held art without image requests at %spx', async width => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`${origin}/library/books?catalog=1&held-path=1`)
  await open()
  await page.getByRole('button', { name: '본문 미리보기', exact: true }).click()
  const preview = page.locator('[data-public-book-preview]')
  await preview.getByLabel('미리보기 장면 선택', { exact: true }).selectOption('0')
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '1')
  await preview.getByRole('button', { name: '다음 장면', exact: true }).click()
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '2')
  await browserExpect(preview.locator('[data-text-only]')).toBeVisible()
  await browserExpect(preview.locator('img')).toHaveCount(0)
  const requests: string[] = []
  const watch = (request: { resourceType(): string; url(): string }) => { if (request.resourceType() === 'image') requests.push(request.url()) }
  page.on('request', watch)
  await preview.getByRole('button', { name: /^문장 \d+ 듣기$/ }).first().click()
  await browserExpect(preview.getByRole('button', { name: '문장 듣기 정지' })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { speeches: string[] }).speeches.length)).toBe(1)
  expect(requests).toEqual([])
  expect(await preview.locator('[data-text-only]').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(1)
  page.off('request', watch)
  await preview.getByRole('button', { name: '다음 장면', exact: true }).click()
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '3')
  await preview.getByRole('button', { name: '이전 장면', exact: true }).click()
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '2')
  await browserExpect(preview.locator('img')).toHaveCount(0)
  await preview.getByRole('button', { name: '이전 장면', exact: true }).click()
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '1')
  expect(await page.evaluate(() => (window as unknown as { writes: unknown[] }).writes)).toEqual([])
})

it('turns the right leaf left, the left leaf right, and shows a bounded sequence for a jump', async () => {
  const preview = await openIllustrated()
  await preview.getByRole('button', { name: '다음 장면', exact: true }).click()
  await browserExpect(preview.locator('[data-direction="next"]')).toBeVisible()
  expect(await preview.locator('[data-direction="next"]').evaluate(node => getComputedStyle(node).transformOrigin.split(' ')[0])).toBe('0px')
  await browserExpect(preview.locator('[data-direction]')).toHaveCount(0)
  await preview.getByRole('button', { name: '이전 장면', exact: true }).click()
  await browserExpect(preview.locator('[data-direction="previous"]')).toBeVisible()
  expect(await preview.locator('[data-direction="previous"]').evaluate(node => parseFloat(getComputedStyle(node).transformOrigin))).toBeGreaterThan(0)
  await browserExpect(preview.locator('[data-direction]')).toHaveCount(0)
  await preview.evaluate(root => {
    const leaves: string[] = []
    Object.assign(window, { observedLeaves:leaves })
    new MutationObserver(() => { const leaf = root.querySelector<HTMLElement>('[data-leaf]'); if (leaf) leaves.push(leaf.dataset.leaf!) })
      .observe(root, {subtree:true,childList:true,attributes:true,attributeFilter:['data-leaf']})
  })
  await preview.getByLabel('미리보기 장면 선택', { exact: true }).selectOption('5')
  await browserExpect(preview.locator('[data-direction]')).toBeVisible()
  await browserExpect(preview.locator('[data-direction]')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as {observedLeaves:string[]}).observedLeaves)).toContain('5')
  await browserExpect(preview.locator('[data-illustration]')).toHaveAttribute('data-illustration', '18')
  await browserExpect(preview.getByRole('button', { name: '다음 장면', exact: true })).toBeDisabled()
})

it('coalesces quick reversals and preserves native scene-select keys', async () => {
  const preview = await openIllustrated()
  await preview.evaluate(root => {
    const next = [...root.querySelectorAll('button')].find(button => button.textContent === '다음 장면')!
    next.click(); next.click()
    root.dispatchEvent(new KeyboardEvent('keydown', { key:'ArrowLeft', bubbles:true }))
  })
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '14')
  const select = preview.getByLabel('미리보기 장면 선택', { exact: true })
  await select.focus(); await page.keyboard.press('ArrowRight')
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '14')
})

it('keeps 390px, fullscreen and reduced motion usable and suppresses paper sound', async () => {
  const preview = await openIllustrated()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion:'reduce' })
  await preview.getByRole('button', { name: '다음 장면', exact: true }).click()
  await browserExpect(preview.locator('[data-reduced="true"]')).toBeVisible()
  expect(await preview.locator('[data-direction]').evaluate(node => getComputedStyle(node).transform)).toBe('none')
  expect(await page.evaluate(() => (window as unknown as { paperPlays:number }).paperPlays)).toBe(0)
  await preview.getByRole('button', { name: '전체 화면', exact: true }).click()
  await browserExpect(preview.getByRole('button', { name: '전체 화면 닫기', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const shots = resolve(WEB, '../../output/codex/library-reader-20261129')
  mkdirSync(shots, { recursive:true })
  await page.screenshot({ path:resolve(shots, 'after-preview-390-fullscreen.png') })
  await preview.getByRole('button', { name: '전체 화면 닫기', exact: true }).click()
  await page.setViewportSize({ width:1440, height:900 })
  await page.screenshot({ path:resolve(shots, 'after-preview-1440.png') })
})

it('honors paper mute and preserves speech while suppressing overlapping paper sound', async () => {
  const preview = await openIllustrated()
  await page.evaluate(() => localStorage.removeItem('vocaflow:paper-muted'))
  await preview.getByRole('button', { name:'다음 장면', exact:true }).click()
  await browserExpect.poll(() => page.evaluate(() => (window as unknown as {paperPlays:number}).paperPlays)).toBe(1)
  await preview.getByRole('button', { name:'종이 넘김 소리', exact:true }).click()
  await preview.getByRole('button', { name:'다음 장면', exact:true }).click()
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration','15')
  expect(await page.evaluate(() => (window as unknown as {paperPlays:number}).paperPlays)).toBe(1)
  await preview.getByRole('button', { name:'종이 넘김 소리', exact:true }).click()
  await page.evaluate(() => { Object.assign(window.speechSynthesis,{speaking:true}) })
  await preview.getByRole('button', { name:'다음 장면', exact:true }).click()
  await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration','16')
  expect(await page.evaluate(() => (window as unknown as {paperPlays:number}).paperPlays)).toBe(1)
  expect(await page.evaluate(() => window.speechSynthesis.speaking)).toBe(true)
})

it('keeps a turning leaf across chapter remounts without cloning on speech-only renders', async () => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto(origin + '/?spread-remount=1')
  const before = await page.evaluate(() => (window as unknown as {cloneCalls:number}).cloneCalls)
  await page.getByRole('button',{name:'문장 강조 갱신'}).click()
  expect(await page.evaluate(() => (window as unknown as {cloneCalls:number}).cloneCalls)).toBe(before)
  await page.getByRole('button',{name:'장 이동 테스트'}).click()
  await browserExpect(page.locator('[data-direction="next"]')).toBeVisible()
  await browserExpect(page.locator('[data-direction]')).toHaveCount(0)
  await page.getByRole('button',{name:'장 이동 테스트'}).click()
  await browserExpect(page.locator('[data-direction="previous"]')).toBeVisible()
})

it.runIf(Boolean(process.env.LIBRARY_PREVIEW_LIVE_ORIGIN))('opens the public localhost shelf and sample without a login or personal route', async () => {
  const live = await browser.newContext({ viewport:{width:1440,height:900} })
  const tab = await live.newPage()
  const denied: string[] = []
  const errors: string[] = []
  const steps: string[] = []
  tab.on('pageerror', error => errors.push(error.message))
  await live.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() !== 'GET' || /^\/(text|my|play)\//.test(url.pathname)) { denied.push(url.pathname); return route.abort() }
    return route.continue()
  })
  try {
    const host = process.env.LIBRARY_PREVIEW_LIVE_ORIGIN!
    await tab.goto(host + '/library/books', {waitUntil:'domcontentloaded'})
    steps.push('shelf')
    const shots = resolve(WEB, '../../output/codex/library-reader-20261129')
    await browserExpect(tab.locator('[data-book-card-metadata]').first()).toBeVisible({timeout:45_000})
    await browserExpect.poll(() => tab.locator('a[aria-label$="상세 보기"]').first().evaluate(card =>
      [...card.querySelectorAll('img')].every(image => image.complete && image.naturalWidth > 0)
    ), {timeout:30_000}).toBe(true)
    await tab.locator('[data-book-card-metadata]').first().scrollIntoViewIfNeeded()
    await tab.screenshot({ path:resolve(shots, 'after-live-library-1440.png'), timeout:8000 })
    // The separate public detail URL is safe for anonymous users and never enrolls them.
    await tab.goto(host + '/library/books/b7706416-107f-4758-9402-f90603c7310c?preview=1', {waitUntil:'domcontentloaded'})
    await tab.waitForLoadState('networkidle')
    steps.push('detail')
    await tab.getByRole('button', {name:'본문 미리보기',exact:true}).click()
    const preview = tab.locator('[data-public-book-preview]')
    await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration','13', {timeout:30_000})
    steps.push('sample')
    await browserExpect(tab.getByText('검수된 공개 샘플판', {exact:false})).toBeVisible()
    await tab.screenshot({path:resolve(shots,'after-live-preview-1440.png'),timeout:8000})
    await tab.getByRole('button',{name:'미리보기 닫기',exact:true}).click()
    await browserExpect(tab.getByRole('button',{name:'본문 미리보기',exact:true})).toBeFocused()
    expect(denied.filter(path => /^\/(text|my|play)\//.test(path))).toEqual([])
    expect(errors).toEqual([])
  } finally { console.info('public-preview live', {steps,denied,errors}); await live.close() }
}, 90_000)

for (const [title, bookId, slug] of [
  ['Ozma', '8e299351-da9c-47ab-827d-9badd9084fd4', 'ozma-of-oz'],
  ['Magic City', 'b2069d6f-a058-42ad-898a-f194841d219c', 'the-magic-city'],
  ['Anne of Avonlea', 'ce538c3a-e7d2-4c34-8630-49a2226b178e', 'anne-of-avonlea'],
  ['Northanger Abbey', '492ba39d-e4ed-4242-847c-8f18416d6a76', 'northanger-abbey'],
  ['Far from the Madding Crowd', 'a1400815-1c2a-4fae-a966-cf449f0fd043', 'far-from-the-madding-crowd'],
  ['Lilith', '377e188e-c8e7-4c55-9ce8-5eb31ec124dd', 'lilith-modern-fantasy'],
] as const) it.runIf(Boolean(process.env.LIBRARY_PREVIEW_LIVE_ORIGIN))(`opens published ${title} with anonymous source-bound artwork`, async () => {
  const live = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const tab = await live.newPage()
  const forbidden: string[] = []
  await live.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() !== 'GET' || /^\/(text|my|play)\//.test(url.pathname)) {
      if (/^\/(text|my|play)\//.test(url.pathname)) forbidden.push(url.pathname)
      return route.abort()
    }
    return route.continue()
  })
  try {
    await tab.goto(`${process.env.LIBRARY_PREVIEW_LIVE_ORIGIN}/library/books/${bookId}`, { waitUntil: 'domcontentloaded' })
    await tab.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
    const open = tab.getByRole('button', { name: '본문 미리보기', exact: true })
    await browserExpect(open).toBeVisible({ timeout: 30_000 })
    await open.click()
    const preview = tab.locator('[data-public-book-preview]')
    await browserExpect(preview.locator('[data-illustration]').first()).toHaveAttribute('data-illustration', '1', { timeout: 30_000 })
    await browserExpect.poll(() => preview.locator(`img[src*="${slug}"]`).first().evaluate(image =>
      (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0
    ), { timeout: 15_000 }).toBe(true)
    await tab.screenshot({ path: resolve(WEB, `../../output/codex/library-reader-20261129/published-${slug}-preview.png`), timeout: 8000 })
    await tab.getByRole('button', { name: '미리보기 닫기', exact: true }).click()
    await browserExpect(open).toBeFocused()
    expect(forbidden).toEqual([])
  } finally { await live.close() }
}, 75_000)
