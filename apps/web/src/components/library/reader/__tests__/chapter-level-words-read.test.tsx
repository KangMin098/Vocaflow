// apps/web/src/components/library/reader/__tests__/chapter-level-words-read.test.tsx
// T-0462 — 실제 ChapterLevelWords 를 chromium 에 마운트해 (1) 조회 실패 뒤 학습자가 직접 「다시 불러오기」로
//   같은 챕터를 다시 읽는지(자동 재시도 없음 · 초점 유지 · 늦은 응답 무시), (2) 일시적 인증 오류를
//   「로그인하면…」(비로그인)으로 접지 않는지 본다.
// 선언한 대역: @/lib/supabase/client(getUser 만 — 모드는 window.__authMode) · @/lib/library/chapter-words-queries
//   (deliver 는 기록하고 테스트가 응답, 폴백은 window.__legacy). 실제 Auth · DB 0, 외부 요청 0.
// CLW_SRC 로 다른 원본(예: 기준 커밋 사본)을 마운트한다. CLW_CSS · CLW_SHOTS 를 주면 PC 1280 · 1440 을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { basename, dirname, resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const SRC = process.env.CLW_SRC ? resolve(process.env.CLW_SRC) : resolve(WEB, 'src/components/library/reader/ChapterLevelWords.tsx')
const CSS = process.env.CLW_CSS ? fs.readFileSync(resolve(process.env.CLW_CSS), 'utf8') : ''
const SHOTS = process.env.CLW_SHOTS ? resolve(process.env.CLW_SHOTS) : null

const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string; resolveDir: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  '@/lib/supabase/client': `export function createClient() {
  return { auth: { getUser: async () => {
    window.__authCalls++
    const m = window.__authMode
    if (m === 'user') return { data: { user: { id: 'u-1' } }, error: null }
    if (m === 'missing') return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!', status: 400 } }
    if (m === 'retryable') return { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } }
    return { data: { user: null }, error: null }
  } } }
}`,
  '@/lib/library/chapter-words-queries': `export function deliverChapterVocab(_c, book, ch) {
  return new Promise((resolve, reject) => { window.__calls.push({ book, ch, resolve, reject }) })
}
export async function getChapterWordsForUser() { return window.__legacy }
export async function commitChapterVocab() { window.__writes.push('commit'); return 3 }`,
}

const ENTRY = `import { createElement, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import * as ChapterPanel from '__src__'
import { InsightPanel } from '@/components/workspace/InsightPanel'
import { ReadingUniverse } from '@/components/workspace/ReadingUniverse'
const { ChapterLevelWords } = ChapterPanel
window.__calls = []; window.__writes = []; window.__authCalls = 0; window.__authMode = 'user'; window.__legacy = { words: [], meta: null }
let root = null
window.__mount = (book, ch) => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(ChapterLevelWords, { libraryBookId: book, chapterIdx: ch }))) }
function SourceReturn({ duplicate }) {
  const [open, setOpen] = useState(true), [picked, setPicked] = useState(null)
  const context = useRef('owner/book/chapter/body'), host = useRef(null)
  const sentences = [{id:3,text:'A river here.'},{id:7,text:'A harbor here.'}, ...(duplicate ? [{id:9,text:'A harbor here.'}] : [])]
  const sourceAction = sentence => {
    const make = ChapterPanel[window.__sourceFactory]
    return make ? make(sentence, sentences, context.current, () => context.current, id => { window.__sourceMoves++; setPicked({id}); setOpen(false) }) : null
  }
  useEffect(() => {
    if(!picked) return
    const frame = requestAnimationFrame(() => { const el = host.current?.querySelector('[data-evidence-anchor]'); el?.scrollIntoView({block:'center'}); el?.focus({preventScroll:true}) })
    return () => cancelAnimationFrame(frame)
  }, [picked])
  return createElement('div', {ref:host},
    createElement('button',{type:'button',onClick:()=>setOpen(true)},'학습 단어 보기'),
    createElement(ReadingUniverse,{paragraphs:[{id:0,sentences:sentences.map(s=>({id:s.id,parts:[{text:s.text}]}))}],isFocusMode:false,onWordHover(){},onSentencePlay(){},playingSentenceId:null,anchorSentenceId:picked?.id??null,anchorAutoMove:false}),
    createElement(InsightPanel,{isOpen:open,onClose:()=>setOpen(false),bookmarks:[],memoryStats:null,libraryBookId:'book-1',chapterIdx:2,sourceContext:context.current,sourceSentenceAction:sourceAction}))
}
window.__sourceFactory='chapterSourceAction';window.__sourceMoves=0
window.__mountSourceReturn = duplicate => {root=createRoot(document.getElementById('root'));flushSync(()=>root.render(createElement(SourceReturn,{duplicate})))}
window.__ready = true`

async function buildHarness(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^@\/components\/library\/reader\/ChapterLevelWords$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(@\/lib\/supabase\/client|@\/lib\/library\/chapter-words-queries)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
        // 원본이 저장소 밖(기준 사본)이어도 react · lucide 는 web 의 node_modules 에서 찾는다
        b.onResolve({ filter: /^(react|react-dom|lucide-react)(\/.*)?$/ }, async (a) =>
          a.resolveDir === WEB ? (undefined as unknown as Resolved) : b.resolve(a.path, { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body style="padding:24px"><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const DELIVERED = (word: string) => ({
  words: [{ word, meaning: '뜻 ' + word, cefrLevel: 'B1', vLevel: 4, reason: 'i+1', sourceSentence: 'A ' + word + ' here.', exampleEn: null }],
  meta: { targetCount: 8, poolSize: 1, chapterWordCount: 1200, effectiveVLevel: 3, levelSource: 'diagnostic' },
})

type Call = { book: string; ch: number; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __writes: string[]; __authCalls: number; __authMode: string; __legacy: unknown; __mount: (b: string, c: number) => void; __mountSourceReturn: (duplicate: boolean) => void; __sourceMoves: number; __ready?: boolean }

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
let fixtureGets = 0
const pageErrors: string[] = []

beforeAll(async () => {
  const html = await buildHarness()
  server = http.createServer((q, s) => { if (q.method === 'GET') fixtureGets++; s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  page.on('console', () => {})
  await page.route('**/*', (r) => {
    const requested = new URL(r.request().url())
    if (CSS && requested.origin === new URL(url).origin && requested.pathname.startsWith('/_next/static/media/')) {
      const asset = resolve(dirname(resolve(process.env.CLW_CSS!)), '../../media', basename(requested.pathname))
      if (fs.existsSync(asset)) return r.fulfill({ body: fs.readFileSync(asset) })
    }
    return r.request().url() === url ? r.continue() : (external++, r.abort())
  })
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  console.info('[CLW isolated fixture]', { fixtureGets, blockedExternalRequests: external })
  expect(external).toBe(0)
})

const tick = (ms = 40) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
async function mount(authMode: string, width = 1280) {
  pageErrors.length = 0
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate((m) => { (window as unknown as W).__authMode = m; (window as unknown as W).__mount('book-1', 2) }, authMode)
  await tick()
}
const calls = () => page.evaluate(() => (window as unknown as W).__calls.length)
const settle = (i: number, ok: boolean, word = 'harbor') =>
  page.evaluate(([n, o, v]) => {
    const c = (window as unknown as W).__calls[n as number]!
    if (o) c.resolve(v)
    else c.reject(new Error('network down'))
  }, [i, ok, DELIVERED(word)] as const)
const text = () => page.locator('#root').innerText()
const retryBtn = () => page.getByRole('button', { name: /다시 불러오/ })

describe('ChapterLevelWords — source return', () => {
  async function sourcePreview(width: number, duplicate = false, exampleOnly = false) {
    pageErrors.length = 0
    await page.setViewportSize({ width, height: 900 })
    await page.goto(url)
    await page.waitForFunction(() => (window as unknown as W).__ready)
    await page.evaluate((duplicate) => (window as unknown as W).__mountSourceReturn(duplicate), duplicate)
    await page.waitForFunction(() => (window as unknown as W).__calls.length === 1)
    const result = DELIVERED('harbor')
    if (exampleOnly) Object.assign(result.words[0]!, { sourceSentence: null, exampleEn: 'A harbor here.' })
    await page.evaluate((result) => (window as unknown as W).__calls[0]!.resolve(result), result)
    const word = page.getByRole('button', { name: /^harbor/ })
    await word.focus()
    await page.keyboard.press('Enter')
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: resolve(SHOTS, `source-open-${width}-${duplicate}-${exampleOnly}.png`), fullPage: true })
    }
  }

  for (const width of [1280, 1440]) it(`${width}: explicit keyboard return closes the actual insight and focuses the highlighted source; repeat return still works`, async () => {
    await sourcePreview(width)
    const action = page.getByRole('button', { name: '원문에서 보기', exact: true })
    expect(await action.count()).toBe(1)
    await page.keyboard.press('Tab')
    expect(await action.evaluate((el) => el === document.activeElement && el.matches(':focus-visible'))).toBe(true)
    const box = await action.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
    expect(box!.width).toBeGreaterThanOrEqual(44)
    expect(await action.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-evidence-anchor'))
    expect(await page.locator('[data-evidence-anchor]').textContent()).toContain('A harbor here.')
    expect(await page.getByRole('dialog', { name: '학습 인사이트', includeHidden: true }).getAttribute('aria-hidden')).toBe('true')
    await page.waitForFunction(() => {
      const panel = document.querySelector('[role="dialog"][aria-label="학습 인사이트"]')
      return panel && panel.getBoundingClientRect().left >= innerWidth - 0.5
    })
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `source-return-${width}.png`), fullPage: true })
    await page.getByRole('button', { name: '학습 단어 보기' }).click()
    await page.waitForFunction(() => (window as unknown as W).__calls.length === 2)
    await page.evaluate((result) => (window as unknown as W).__calls[1]!.resolve(result), DELIVERED('harbor'))
    await page.getByRole('button', { name: /^harbor/ }).click()
    await action.click()
    await page.waitForFunction(() => (window as unknown as W).__sourceMoves === 2 && document.activeElement?.hasAttribute('data-evidence-anchor'))
    expect(await page.evaluate(() => (window as unknown as W).__writes)).toEqual([])
    expect(pageErrors).toEqual([])
  })

  it.each([['duplicate', true, false], ['example only', false, true]] as const)('%s offers no source movement', async (_label, duplicate, exampleOnly) => {
    await sourcePreview(1280, duplicate, exampleOnly)
    expect(await page.getByRole('button', { name: '원문에서 보기', exact: true }).count()).toBe(0)
    expect(await page.evaluate(() => (window as unknown as W).__sourceMoves)).toBe(0)
    expect(await page.locator('[data-evidence-anchor]').count()).toBe(0)
    expect(await page.evaluate(() => (window as unknown as W).__writes)).toEqual([])
    expect(pageErrors).toEqual([])
  })
})

describe('ChapterLevelWords — 읽기 실패 복구 · 인증 오류 구분', () => {
  it('(a) deliver 실패 → 다시 불러오기 버튼 · Enter 로 다시 읽어 단어를 보인다(자동 재시도 없음)', async () => {
    await mount('user')
    expect(await calls()).toBe(1)
    await settle(0, false)
    await tick()
    expect(await text()).toContain('불러오지 못했어요')
    expect(await retryBtn().count()).toBe(1)
    await tick(300)
    expect(await calls()).toBe(1) // 자동 재시도 없음
    // 44px 는 실제 앱 CSS 가 있을 때만 잴 수 있다 — PC 렌더 단계(CLW_CSS)에서 확인한다
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await tick()
    expect(await calls()).toBe(2)
    const c = await page.evaluate(() => { const x = (window as unknown as W).__calls[1]!; return [x.book, x.ch] })
    expect(c).toEqual(['book-1', 2])
    // 응답 대기 중 — 버튼 잠금 + 진행 문구
    expect(await retryBtn().textContent()).toBe('다시 불러오는 중…')
    expect(await retryBtn().isDisabled()).toBe(true)
    await settle(1, true, 'harbor')
    await tick()
    expect(await text()).toContain('harbor')
    expect(await text()).not.toContain('불러오지 못했어요')
    expect(pageErrors).toEqual([])
  })

  it('(b) AuthRetryableFetchError → 로그인 안내가 아니라 실패 상태', async () => {
    await mount('retryable')
    const t = await text()
    expect(t).not.toContain('로그인하면')
    expect(t).toContain('불러오지 못했어요')
    expect(await calls()).toBe(0)
    expect(await retryBtn().count()).toBe(1)
  })

  it('(c) AuthSessionMissingError · 오류 없음 → 비로그인 안내 그대로', async () => {
    for (const m of ['missing', 'none']) {
      await mount(m)
      const t = await text()
      expect(t, m).toContain('로그인하면 내 레벨에 맞춰')
      expect(t, m).not.toContain('불러오지 못했어요')
      expect(await calls(), m).toBe(0)
    }
  })

  it('(d) L2 · 폴백 모두 빈 결과 → 빈 상태(실패와 구별)', async () => {
    await mount('user')
    await page.evaluate(() => (window as unknown as W).__calls[0]!.resolve({ words: [], meta: null }))
    await tick()
    const t = await text()
    expect(t).toContain('새로 익힐 단어가 없어요')
    expect(t).not.toContain('불러오지 못했어요')
  })

  it('(e) 다시 불러오기 뒤 초점은 패널 안(body 아님)', async () => {
    await mount('user')
    await settle(0, false)
    await tick()
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await tick()
    const inPanel = () => page.evaluate(() => {
      const a = document.activeElement
      return !!a && a !== document.body && !!document.querySelector('#root aside')?.contains(a)
    })
    expect(await inPanel()).toBe(true)
    await settle(1, true, 'harbor')
    await tick()
    expect(await inPanel()).toBe(true)
  })

  it('(f) 늦게 온 이전 시도 응답이 현재 시도를 덮지 않는다', async () => {
    await mount('user')
    await settle(0, false)
    await tick()
    await retryBtn().click()
    await tick()
    expect(await calls()).toBe(2)
    await settle(1, false) // 두 번째도 실패
    await tick()
    await retryBtn().click()
    await tick()
    expect(await calls()).toBe(3)
    await settle(2, true, 'current')
    await tick()
    // 이미 정리된 시도(1번)의 늦은 성공 응답 — 버려져야 한다
    await page.evaluate(([v]) => (window as unknown as W).__calls[1]!.resolve(v), [DELIVERED('stale')] as const)
    await tick()
    const t = await text()
    expect(t).toContain('current')
    expect(t).not.toContain('stale')
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 실패 상태 렌더(실제 앱 CSS)', async () => {
    for (const w of [1280, 1440]) {
      await mount('user', w)
      await settle(0, false)
      await tick()
      await page.keyboard.press('Tab')
      const focused = await page.evaluate(() => document.activeElement?.textContent)
      expect(focused).toBe('다시 불러오기')
      const box = await retryBtn().boundingBox()
      expect(box!.height).toBeGreaterThanOrEqual(44)
      const outline = await retryBtn().evaluate((el) => getComputedStyle(el).outlineStyle + '/' + el.matches(':focus-visible') + '/' + getComputedStyle(el).outlineWidth + '/' + (document.activeElement === el))
      expect(outline).toBe('solid/true/2px/true') // 스타일/:focus-visible/굵기/activeElement
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
      expect(overflow).toBe(false)
      fs.mkdirSync(SHOTS!, { recursive: true })
      await page.screenshot({ path: resolve(SHOTS!, `error-state-${w}.png`), fullPage: true })
      fs.writeFileSync(resolve(SHOTS!, `error-state-${w}.json`), JSON.stringify({ width: w, buttonHeight: box!.height, focused, outline, overflow }, null, 2))
    }
  })
})
