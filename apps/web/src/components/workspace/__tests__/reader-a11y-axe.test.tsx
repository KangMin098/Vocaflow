// apps/web/src/components/workspace/__tests__/reader-a11y-axe.test.tsx
//
// WP-B — /text/[id] 읽기 화면의 접근성 측정 · 회귀(J02 · J08).
//   실제 읽기 구성요소(ReadingUniverse · RecallCard · SupportGloss · WordLookupPopover · Pagination · ChapterBottomNav · KeyboardHints)를
//   page.tsx 와 같은 방식으로 이어 붙여 chromium 에 마운트하고(앱 CSS 적용) axe-core(WCAG 2.x A/AA + best-practice)로 잰다.
//   (a) 기본 화면 · 기억 카드 · 도움말 · 사전 창이 열린 상태 각각 axe 위반 0
//   (b) 학습 단어 · 도움말 토큰: Enter/Space 로 열면 초점이 창 안으로 · Esc 로 닫으면 연 낱말로 돌아온다(마우스 머무름은 초점을 뺏지 않는다)
//   (c) 조작 단추 44px 이상(페이지 이동 · 창 닫기/발음)
//   (d) 줄인 움직임: 기억 카드 진입 애니메이션은 끄지 않고 낮춘다(이동/크기 없음 · 페이드 유지)
// 외부 요청 0(Supabase 등 바깥 요청은 막고 센다 — 창은 연결 실패 상태로 그려진다). next/link · next/navigation 만 최소 대역.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const webRequire = createRequire(resolve(WEB, 'package.json'))
const AxeBuilder = webRequire('@axe-core/playwright').default as typeof import('@axe-core/playwright').default
const vitestRequire = createRequire(webRequire.resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: 'jsx'; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const STUBS: Record<string, string> = {
  'next/link': `import { createElement as h, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, replace, scroll, ...rest }, ref) { return h('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }) })`,
  'next/navigation': `export const useRouter = () => ({ push: (u) => { window.__nav.push(u) }, replace: () => {}, refresh: () => {}, prefetch: () => {} })
export const useSearchParams = () => new URLSearchParams('')
export const usePathname = () => '/text/t1'`,
  // 서버 액션(완료 처리)은 화면 대비 측정에 필요 없다 — 부르지 않는 대역
  '@/lib/library/complete-chapter': `export async function completeChapter() { return { ok: false, error: 'stub' } }`,
}

const ENTRY = `import { createElement as h, useCallback, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ReadingUniverse } from '@/components/workspace/ReadingUniverse'
import { RecallCard } from '@/components/workspace/RecallCard'
import { SupportGloss } from '@/components/workspace/SupportGloss'
import { WordLookupPopover } from '@/components/library/reader/WordLookupPopover'
import { Pagination } from '@/components/workspace/Pagination'
import { ChapterBottomNav } from '@/components/workspace/ChapterBottomNav'
import { KeyboardHints } from '@/components/workspace/KeyboardHints'
import { CompleteChapterButton } from '@/components/workspace/CompleteChapterButton'
window.__nav = []
const tracked = { id: 'w1', text: 'lantern', meaning: '등불', pronunciation: '', pos: 'noun', status: 'shaky', exampleSentence: '' }
const tracked2 = { id: 'w2', text: 'harbor', meaning: '항구', pronunciation: '', pos: 'noun', status: 'risk', exampleSentence: '' }
const support = { category: 'foreign_word', form: 'monsieur', text: 'Monsieur', gloss: '씨(프랑스어 경칭)', lang: '프랑스어' }
const PARAS = [
  { id: 0, sentences: [
    { id: 0, parts: [{ text: 'The keeper lifted the ' }, { text: 'lantern', word: tracked }, { text: ' for ' }, { text: 'Monsieur', support }, { text: ' and waited.' }] },
    { id: 1, parts: [{ text: 'Boats came into the ' }, { text: 'harbor', word: tracked2 }, { text: ' before night.' }] },
  ] },
  { id: 1, sentences: [{ id: 2, parts: [{ text: 'Everyone slept quietly after the long day.' }] }] },
]
const CHAPTERS = [0, 1, 2].map((i) => ({ textId: 't' + i, chapterIdx: i, chapterTitle: 'Chapter ' + (i + 1), status: i === 0 ? 'completed' : 'in_progress' }))
function Host() {
  const [recall, setRecall] = useState(null)
  const [sup, setSup] = useState(null)
  const [look, setLook] = useState(null)
  const opener = useRef(null)
  const closeRecall = useCallback(() => setRecall(null), [])
  const closeSup = useCallback(() => setSup(null), [])
  const closeLook = useCallback((reason) => {
    const o = opener.current; opener.current = null; setLook(null)
    if (o && (reason === 'escape' || reason === 'button')) requestAnimationFrame(() => o.focus({ preventScroll: true }))
  }, [])
  return h('main', { style: { padding: 24, maxWidth: 760, margin: '0 auto' } },
    h('h1', null, 'Chapter 1'),
    h('a', { href: '#', id: 'before' }, '앞 링크'),
    h(ReadingUniverse, {
      paragraphs: PARAS, isFocusMode: false, showSupport: true, playingSentenceId: null,
      chapterMeta: { label: 'CHAPTER 1', readingMinutes: 3 },
      onSentencePlay: () => {},
      onWordHover: (w, r) => { setSup(null); setLook(null); setRecall({ w, r }) },
      onSupportTap: (s, r) => { setRecall(null); setLook(null); setSup({ s, r }) },
      onWordLookup: (s, r, o) => { setRecall(null); setSup(null); opener.current = o ?? null; setLook({ s, r, kb: !!o }) },
      lookupScope: 't1',
    }),
    h('div', { style: { maxWidth: 680, margin: '0 auto' } }, h(ChapterBottomNav, { chapters: CHAPTERS, currentChapterIdx: 1 })),
    h('div', { style: { maxWidth: 680, margin: '0 auto' } }, h(Pagination, { textId: 't1', currentPage: 1, totalPages: 3 })),
    h(RecallCard, { word: recall ? recall.w : null, anchorRect: recall ? recall.r : null, onClose: closeRecall }),
    h(SupportGloss, { support: sup ? sup.s : null, anchorRect: sup ? sup.r : null, onClose: closeSup }),
    look ? h(WordLookupPopover, { desktopLearner: true, surface: look.s, anchorRect: look.r, onClose: closeLook, nonmodalFocus: look.kb }) : null,
    h('div', { id: 'done-chip' }, h(CompleteChapterButton, { textId: 't0', currentStatus: 'completed' })),
    h(KeyboardHints),
  )
}
createRoot(document.getElementById('root')).render(h(Host))
window.__ready = true`

async function build(css: string): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: {
      'process.env.NODE_ENV': '"development"',
      'process.env.NEXT_PUBLIC_SUPABASE_URL': '"http://blocked.invalid"',
      'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"test-anon"',
    },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^(next\/(link|navigation)|@\/lib\/library\/complete-chapter)$/ }, (a) => ({ path: a.path, namespace: 'stub' }))
        b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: STUBS[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><title>reader a11y</title><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const CSS_PATH = process.env.APP_CSS
type Violation = { id: string; impact: string | null | undefined; nodes: number; targets: string[] }

describe('chromium — /text/[id] 읽기 구성요소 접근성', () => {
  let browser: Browser
  let page: Page
  let server: http.Server
  let origin = ''
  const errors: string[] = []

  beforeAll(async () => {
    // 앱 CSS 가 없으면 크기 · 대비 · 초점 링을 잴 수 없다 — 건너뛰지 않고 실패한다
    expect(CSS_PATH, 'APP_CSS (globalSetup 이 굽는다)').toBeTruthy()
    const html = await build(fs.readFileSync(resolve(CSS_PATH!), 'utf8'))
    server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    browser = await chromium.launch()
    page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()))
  }, 180_000)
  afterAll(async () => {
    await browser?.close()
    server?.close()
  })
  beforeEach(async () => {
    errors.length = 0
    await page.mouse.move(0, 0) // 앞 시나리오의 마우스 머무름이 새 화면에서 카드를 열지 않게
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto(origin + '/')
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
    await page.waitForSelector('[data-word="w1"]')
  })

  const settle = () => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))))
  const axe = async (): Promise<Violation[]> => {
    // 진입 페이드 도중에는 대비가 낮게 잡힌다 — 끝나는 애니메이션이 끝나고 불러오기(aria-busy)가 멈춘 뒤 잰다
    await settle()
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'))
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 4).map((n) => String(n.target) + ' ' + (n.any[0]?.message ?? '').slice(0, 120)) }))
  }
  // 조건이 맞을 때까지 짧게 다시 읽는다(창 열림 · 초점 복귀는 한 프레임 뒤)
  const poll = <T,>(read: () => Promise<T>) => ({
    async toBe(want: T) { await waitFor(read, (v) => v === want, (v) => expect(v).toBe(want)) },
    async toMatch(re: RegExp) { await waitFor(read, (v) => typeof v === 'string' && re.test(v), (v) => expect(String(v)).toMatch(re)) },
    not: { async toBeNull() { await waitFor(read, (v) => v !== null, (v) => expect(v).not.toBeNull()) } },
  })
  async function waitFor<T>(read: () => Promise<T>, ok: (v: T) => boolean, fail: (v: T) => void) {
    let v = await read()
    for (let i = 0; i < 40 && !ok(v); i++) { await page.waitForTimeout(50); v = await read() }
    fail(v)
  }
  const active = () => page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    return { word: el?.getAttribute('data-word') ?? null, support: el?.getAttribute('data-support') ?? null, dialog: el?.closest('[role="dialog"]')?.getAttribute('aria-label') ?? null }
  })

  it('(a) 기본 화면 axe 위반 0', async () => {
    const v = await axe()
    if (v.length) console.log('[reader-a11y] base', JSON.stringify(v))
    expect(v).toEqual([])
  })

  it('(a)(b) 학습 단어 Enter → 기억 카드에 초점 · axe 0 · Esc → 연 낱말로 복귀', async () => {
    await page.locator('[data-word="w1"]').focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('[role="dialog"]')
    await poll(async () => (await active()).dialog).toMatch(/^lantern/)
    const v = await axe()
    if (v.length) console.log('[reader-a11y] recall', JSON.stringify(v))
    expect(v).toEqual([])
    await page.keyboard.press('Escape')
    await poll(() => page.locator('[role="dialog"]').count()).toBe(0)
    await poll(async () => (await active()).word).toBe('w1')
  })

  it('(b) 학습 단어 Space 도 같다 · Esc → 복귀', async () => {
    await page.locator('[data-word="w2"]').focus()
    await page.keyboard.press(' ')
    await poll(async () => (await active()).dialog).toMatch(/^harbor/)
    await page.keyboard.press('Escape')
    await poll(() => page.locator('[role="dialog"]').count()).toBe(0)
    await poll(async () => (await active()).word).toBe('w2')
  })

  it('(b) 마우스 머무름으로 연 카드는 초점을 뺏지 않는다', async () => {
    await page.focus('#before')
    await page.locator('[data-word="w1"]').hover()
    await page.waitForSelector('[role="dialog"]')
    await page.waitForTimeout(100)
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('before')
    expect(errors).toEqual([])
  })

  it('(a)(b) 도움말 토큰 Enter → 도움말 창 초점 · axe 0 · Esc → 복귀', async () => {
    await page.locator('[data-support]').focus()
    await page.keyboard.press('Enter')
    await poll(async () => (await active()).dialog).toMatch(/Monsieur/)
    const v = await axe()
    if (v.length) console.log('[reader-a11y] gloss', JSON.stringify(v))
    expect(v).toEqual([])
    await page.keyboard.press('Escape')
    await poll(() => page.locator('[role="dialog"]').count()).toBe(0)
    await poll(async () => (await active()).support).toBe('foreign_word')
  })

  it('(a)(b) 낱말 고르기로 연 사전 창 axe 0 · Esc → 연 단추로 복귀', async () => {
    await page.getByRole('button', { name: '본문 낱말 뜻 찾기' }).focus()
    await page.keyboard.press('Enter')
    const open = page.getByRole('button', { name: '뜻 보기' })
    await open.focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('[role="dialog"]')
    await poll(async () => (await active()).dialog).not.toBeNull()
    const v = await axe()
    if (v.length) console.log('[reader-a11y] lookup', JSON.stringify(v))
    expect(v).toEqual([])
    await page.keyboard.press('Escape')
    await poll(() => page.locator('[role="dialog"]').count()).toBe(0)
    await poll(() => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')).toBe('뜻 보기')
  })

  it('(c) 조작 단추 44px 이상 — 페이지 이동 · 기억 카드 단추', async () => {
    const small = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('nav[aria-label="페이지 이동"] button, nav a'))
        .map((el) => ({ t: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 16), h: el.getBoundingClientRect().height, w: el.getBoundingClientRect().width }))
        .filter((r) => r.h < 44 || r.w < 44),
    )
    if (small.length) console.log('[reader-a11y] small', JSON.stringify(small))
    expect(small).toEqual([])
    await page.locator('[data-word="w1"]').focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('[role="dialog"]')
    await settle() // 진입 크기 애니메이션(0.95→1)이 끝난 뒤 잰다
    const cardSmall = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button'))
        .map((el) => ({ t: el.getAttribute('aria-label') ?? '', h: el.getBoundingClientRect().height, w: el.getBoundingClientRect().width }))
        .filter((r) => r.h < 44 || r.w < 44),
    )
    expect(cardSmall).toEqual([])
  })

  it('(d) 줄인 움직임: 기억 카드 애니메이션은 이동/크기 없는 페이드(vf-fade)로 남는다', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('[data-word="w1"]').focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('[role="dialog"]')
    const name = await page.evaluate(() => getComputedStyle(document.querySelector('[role="dialog"]')!).animationName)
    expect(name).toBe('vf-fade')
  })
  it('(e) 완료 표식(learn-known 면) 글자 대비 — 라이트 · 다크 모두 axe color-contrast 통과 · 글자+아이콘으로 표시', async () => {
    const chip = page.locator('#done-chip [role="status"]')
    await expect(chip.textContent()).resolves.toContain('완료됨')
    expect(await chip.locator('svg').count()).toBeGreaterThan(0)
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
      await settle()
      const r = await new AxeBuilder({ page }).include('#done-chip').withRules(['color-contrast']).analyze()
      if (r.violations.length) console.log('[reader-a11y] done-chip', theme, JSON.stringify(r.violations.map((v) => v.nodes.map((n) => n.any[0]?.message))))
      expect(r.violations, theme).toEqual([])
      expect(r.passes.some((p) => p.id === 'color-contrast'), theme + ' measured').toBe(true)
    }
    await page.evaluate(() => document.documentElement.removeAttribute('data-theme'))
  })
})
