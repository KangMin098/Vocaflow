// apps/web/src/components/library/browse/__tests__/article-start-single-pending.test.tsx
// R0(T-0329) — 실제 ArticleCard 를 브라우저(chromium)에 마운트해 학습 시작이 한 번만 진행되는지 본다.
// 학습 시작 action · 라우터 · next/link 는 명시적 이중(double)이다 — 실제 Auth · action · DB 요청은 0.
// ARTICLE_CARD_SRC 로 다른 ArticleCard 원본(예: 기준 커밋에서 꺼낸 파일)을 넣으면 같은 시나리오로 기준선을 잰다.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const CARD = process.env.ARTICLE_CARD_SRC ? resolve(process.env.ARTICLE_CARD_SRC) : resolve(WEB, 'src/components/library/browse/ArticleCard.tsx')

// esbuild 은 vitest 가 쓰는 vite 의 의존성으로 이미 설치돼 있다(새 의존성 없음)
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  'next/navigation': `export function useRouter() { return window.__router }`,
  '@/lib/articles/start-learning': `export function startArticleLearning(id) { return window.__start(id) }`,
  // 링크 이중: onClick 을 먼저 부르고, 막히지 않은 클릭은 「브라우저 고유 이동」으로 센 뒤 페이지를 떠나지 않게 막는다
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, onClick, ...rest }, ref) {
  return createElement('a', { ...rest, href, ref, onClick: (e) => {
    onClick && onClick(e)
    if (!e.defaultPrevented) { window.__native.push(href); e.preventDefault() }
  } })
})`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ArticleCard } from '__card__'
window.__calls = []; window.__pushes = []; window.__native = []
window.__start = (id) => new Promise((resolve, reject) => { window.__calls.push({ id, resolve, reject }) })
window.__router = { push: (d) => window.__pushes.push(d), replace() {}, refresh() {}, prefetch() {}, back() {} }
const base = { title: 'A quiet harbour', author: 'Staff', source: 'voa', source_url: null, cefr_level: 'B1', word_count: 600, reading_minutes: 3, category_tags: ['science'], published_at: null, article_v_level: 5, register: 'news', audio_url: null }
let root = null
window.__mount = (props) => { if (!root) root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement('div', { style: { maxWidth: '560px', padding: '24px' } }, createElement(ArticleCard, { userVLevel: 5, ...props, article: { ...base, ...props.article } })))) }
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
// 붙잡아 둔 핸들러 — 링크 이중의 현재 React props.onClick 을 보관했다가 나중에 직접 부른다
window.__keep = () => { const a = document.querySelector('article > a'); const k = Object.keys(a).find((x) => x.startsWith('__reactProps$')); window.__kept = a[k].onClick }
window.__callKept = () => window.__kept({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: true, preventDefault() {} })
window.__ready = true`

export async function buildHarness(card: string, css = ''): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__card__$/ }, () => ({ path: card }))
        b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/articles\/start-learning)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0

beforeAll(async () => {
  const html = await buildHarness(CARD)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

beforeEach(async () => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
})

type W = Window & { __calls: { id: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }[]; __pushes: string[]; __native: string[]; __mount: (p: object) => void; __unmount: () => void }
const counts = () => page.evaluate(() => { const w = window as unknown as W; return { calls: w.__calls.map((c) => c.id), pushes: [...w.__pushes], native: [...w.__native] } })
const mount = (p: object) => page.evaluate((x) => (window as unknown as W).__mount(x), p)
const settle = (i: number, how: 'ok' | 'notok' | 'throw') =>
  page.evaluate(([n, h]) => {
    const c = (window as unknown as W).__calls[n as number]
    if (h === 'throw') c.reject(new Error('network'))
    else c.resolve(h === 'ok' ? { ok: true, textId: 'T-' + c.id } : { ok: false })
  }, [i, how] as const)
const link = () => page.locator('article > a').first()
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))

for (const featured of [false, true]) {
  describe(`ArticleCard ${featured ? 'featured' : 'normal'} — 학습 시작은 진행 중 한 번`, () => {
    it('Enter 를 거듭 눌러도 진행 중에는 action 1 · 이동 0, 끝나면 한 번 이동하고 다시 열린다', async () => {
      await mount({ article: { id: 'A' }, featured })
      await link().focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Enter')
      await tick()
      expect(await counts()).toEqual({ calls: ['A'], pushes: [], native: [] })
      expect(await link().getAttribute('aria-disabled')).toBe('true')
      await settle(0, 'ok')
      await tick()
      expect((await counts()).pushes).toEqual(['/text/T-A?mode=read'])
      expect(await link().getAttribute('aria-disabled')).toBeNull()
      await page.keyboard.press('Enter')
      await tick()
      expect((await counts()).calls).toEqual(['A', 'A'])
    })

    it('같은 틱의 반복 클릭(click() 2회)도 action 1', async () => {
      await mount({ article: { id: 'A' }, featured })
      await link().evaluate((a: HTMLElement) => { a.click(); a.click() })
      await tick()
      expect(await counts()).toEqual({ calls: ['A'], pushes: [], native: [] })
    })

    it('마우스 주 버튼 연속 클릭도 action 1', async () => {
      await mount({ article: { id: 'A' }, featured })
      const box = (await link().boundingBox())!
      await page.mouse.click(box.x + 20, box.y + box.height / 2)
      await page.mouse.click(box.x + 20, box.y + box.height / 2)
      await tick()
      expect((await counts()).calls).toEqual(['A'])
    })

    it('실패(throw · ok:false)는 공개 미리보기로 한 번 보내고 잠금을 푼다 — 자동 재시도 없음', async () => {
      await mount({ article: { id: 'A' }, featured })
      await link().focus()
      await page.keyboard.press('Enter')
      await settle(0, 'throw')
      await tick()
      expect(await counts()).toEqual({ calls: ['A'], pushes: ['/library/scripts/A'], native: [] })
      await page.keyboard.press('Enter')
      await settle(1, 'notok')
      await tick()
      expect(await counts()).toEqual({ calls: ['A', 'A'], pushes: ['/library/scripts/A', '/library/scripts/A'], native: [] })
      expect(await link().getAttribute('aria-disabled')).toBeNull()
    })

    it('Ctrl · Meta · Shift · Alt · 가운데 버튼은 가로채지 않는다(브라우저 고유 이동)', async () => {
      await mount({ article: { id: 'A' }, featured })
      for (const modifiers of [['Control'], ['Meta'], ['Shift'], ['Alt']] as const) await link().click({ modifiers: [...modifiers] })
      await link().dispatchEvent('click', { button: 1 })
      await tick()
      expect(await counts()).toEqual({ calls: [], pushes: [], native: Array(5).fill('/library/scripts/A') })
    })

    it('같은 id 의 메타 재렌더는 진행 중 요청을 유지한다(중복 시작 없음)', async () => {
      await mount({ article: { id: 'A' }, featured })
      await link().focus()
      await page.keyboard.press('Enter')
      await mount({ article: { id: 'A', title: 'A quiet harbour (updated)' }, featured })
      await link().focus()
      await page.keyboard.press('Enter')
      await tick()
      expect((await counts()).calls).toEqual(['A'])
      expect(await link().getAttribute('aria-disabled')).toBe('true')
      await settle(0, 'ok')
      await tick()
      expect((await counts()).pushes).toEqual(['/text/T-A?mode=read'])
    })

    it('id 가 A→B 로 바뀌면 새 기회 — A 응답은 B 로 이동하지도 B 잠금을 풀지도 않는다(순서 뒤바뀜 포함)', async () => {
      await mount({ article: { id: 'A' }, featured })
      await link().focus()
      await page.keyboard.press('Enter')
      await mount({ article: { id: 'B' }, featured })
      await tick()
      expect(await link().getAttribute('aria-disabled')).toBeNull()
      await link().focus()
      await page.keyboard.press('Enter')
      await settle(0, 'ok') // 늦게 온 A
      await tick()
      expect(await counts()).toEqual({ calls: ['A', 'B'], pushes: [], native: [] })
      expect(await link().getAttribute('aria-disabled')).toBe('true')
      await page.keyboard.press('Enter')
      await tick()
      expect((await counts()).calls).toEqual(['A', 'B'])
      await settle(1, 'ok')
      await tick()
      expect((await counts()).pushes).toEqual(['/text/T-B?mode=read'])
    })

    it('Root 반례 1 — 핸들러 A 를 붙잡고 B 를 그려 효과까지 비운 뒤 A 를 부르면 action 0', async () => {
      await mount({ article: { id: 'A' }, featured })
      await page.evaluate(() => (window as unknown as { __keep: () => void }).__keep())
      await mount({ article: { id: 'B' }, featured })
      await tick()
      await page.evaluate(() => (window as unknown as { __callKept: () => void }).__callKept())
      await tick()
      expect(await counts()).toEqual({ calls: [], pushes: [], native: [] })
    })

    it('Root 반례 2 — 쉬는 중 언마운트 뒤 붙잡힌 핸들러를 부르면 action 0', async () => {
      await mount({ article: { id: 'A' }, featured })
      await page.evaluate(() => (window as unknown as { __keep: () => void }).__keep())
      await page.evaluate(() => (window as unknown as W).__unmount())
      await page.evaluate(() => (window as unknown as { __callKept: () => void }).__callKept())
      await tick()
      expect(await counts()).toEqual({ calls: [], pushes: [], native: [] })
    })

    it('Root 반례 3 — A 진행 중 B 의 첫 화면은 진행 표시를 물려받지 않는다', async () => {
      await mount({ article: { id: 'A' }, featured })
      await link().focus()
      await page.keyboard.press('Enter')
      expect(await link().getAttribute('aria-disabled')).toBe('true')
      const first = await page.evaluate((f) => {
        ;(window as unknown as W).__mount({ article: { id: 'B' }, featured: f })
        return document.querySelector('article > a')!.getAttribute('aria-disabled')
      }, featured)
      expect(first).toBeNull()
    })

    it('Root 반례 4 — A→B→A: 가장 오래된 A 핸들러 · 응답은 새 A 에서 시작 · 이동 · 잠금 해제 0', async () => {
      await mount({ article: { id: 'A' }, featured })
      await page.evaluate(() => (window as unknown as { __keep: () => void }).__keep())
      await link().focus()
      await page.keyboard.press('Enter') // 옛 A 진행 중
      await mount({ article: { id: 'B' }, featured })
      await mount({ article: { id: 'A' }, featured })
      await tick()
      expect(await link().getAttribute('aria-disabled')).toBeNull()
      await page.evaluate(() => (window as unknown as { __callKept: () => void }).__callKept())
      await tick()
      expect((await counts()).calls).toEqual(['A'])
      await link().focus()
      await page.keyboard.press('Enter') // 새 A
      await settle(0, 'ok') // 옛 A 늦은 응답
      await tick()
      expect(await counts()).toEqual({ calls: ['A', 'A'], pushes: [], native: [] })
      expect(await link().getAttribute('aria-disabled')).toBe('true')
      await page.keyboard.press('Enter')
      await tick()
      expect((await counts()).calls).toEqual(['A', 'A'])
      await settle(1, 'ok')
      await tick()
      expect((await counts()).pushes).toEqual(['/text/T-A?mode=read'])
    })

    it('진행 중 언마운트 뒤 응답은 이동하지 않는다', async () => {
      await mount({ article: { id: 'A' }, featured })
      await link().focus()
      await page.keyboard.press('Enter')
      await page.evaluate(() => (window as unknown as W).__unmount())
      await settle(0, 'ok')
      await tick()
      expect(await counts()).toEqual({ calls: ['A'], pushes: [], native: [] })
    })
  })
}
