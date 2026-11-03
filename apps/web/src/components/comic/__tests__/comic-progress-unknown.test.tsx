// apps/web/src/components/comic/__tests__/comic-progress-unknown.test.tsx
// T-0435 — 서버 진도를 읽지 못한 채(serverProgressKnown=false) 리더를 열면 save_comic_progress 를 부르지 않는다
//   (부르면 last_index=0 등으로 다른 기기의 위치를 덮어쓴다). role=status 한 줄로 알린다. 읽기 자체는 그대로.
//   실제 ComicReader 를 esbuild 로 묶어 chromium 에 마운트한다(StrictMode · 실제 타이머 — 1.2s 디바운스).
//   대역: @/lib/supabase/client(rpc 기록) · next/link · addWordToVault. 실제 Auth · DB · 네트워크 없음(외부 요청 차단).
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }

const DOUBLES: Record<string, string> = {
  'supabase-client.ts': `
const w = globalThis
w.__rpc = []
export function createClient() {
  return {
    rpc: (fn, args) => { w.__rpc.push({ fn, args }); return Promise.resolve({ data: null, error: null }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  }
}
`,
  'link.ts': `
import { createElement } from 'react'
export default function Link({ href, children, prefetch, ...rest }) { return createElement('a', { href, ...rest }, children) }
`,
  'add-word.ts': `export async function addWordToVault() { return { status: 'added' } }`,
}

const ENTRY = `
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ComicReader } from '@/components/comic/ComicReader'
const q = new URLSearchParams(location.search)
const known = q.get('known') !== '0'
const pages = Array.from({ length: 6 }, (_, k) => ({ pageOrder: k, chapterIdx: 1, imageUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', bubbles: [], targetVocab: [], staveLabel: 'Stave 1', bookVLevel: 3 }))
window.__props = { known }
const props = { textId: 't1', bookTitle: 'Synthetic Book', pages, libraryBookId: 'b1', initialIndex: 0, format: null }
if (q.get('omit') !== '1') props.serverProgressKnown = known
const root = createRoot(document.getElementById('root'))
root.render(<StrictMode><ComicReader {...props} /></StrictMode>)
// 같은 인스턴스에 새 props(RSC 새로고침 흉내) — key 를 바꾸지 않으므로 재마운트가 아니다
window.__rerender = (next) => root.render(<StrictMode><ComicReader {...props} {...next} /></StrictMode>)
`

const WIDTH = Number(process.env.COMIC_WIDTH ?? 1280)
const APP_CSS = process.env.COMIC_CSS
const SHOTS = process.env.COMIC_SHOTS

let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comic-progress-'))
  for (const [f, src] of Object.entries(DOUBLES)) fs.writeFileSync(path.join(dir, f), src)
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')],
    bundle: true,
    outdir: dir,
    entryNames: 'app',
    format: 'esm',
    jsx: 'automatic',
    logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.module.css': 'local-css', '.css': 'empty' },
    alias: {
      'next/link': path.join(dir, 'link.ts'),
      '@/lib/supabase/client': path.join(dir, 'supabase-client.ts'),
      '@/lib/wordvault/add-word': path.join(dir, 'add-word.ts'),
      ...(process.env.COMIC_READER_SOURCE ? { '@/components/comic/ComicReader': path.resolve(process.env.COMIC_READER_SOURCE) } : {}),
      '@': path.join(web, 'src'),
    },
  })
  const src = path.join(web, '../../packages/design-tokens/src')
  fs.writeFileSync(path.join(dir, 's0.css'), fs.readFileSync(path.join(src, 'tokens.css'), 'utf8').replace(/@import [^;]+;/g, ''))
  if (APP_CSS) fs.copyFileSync(APP_CSS, path.join(dir, 'tw.css'))
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="s0.css">${APP_CSS ? '<link rel="stylesheet" href="tw.css">' : ''}<link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
  server = http.createServer((q, s) => {
    const f = path.join(dir, new URL(q.url ?? '/', 'http://x').pathname.slice(1) || 'index.html')
    if (!f.startsWith(dir) || !fs.existsSync(f)) return void (s.writeHead(404), s.end())
    s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' })
    fs.createReadStream(f).pipe(s)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}/index.html`
  browser = await chromium.launch()
}, 180_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

type W = { __rpc: { fn: string; args: Record<string, unknown> }[] }

async function open(query: string): Promise<Page & { __errors: string[] }> {
  const page = (await browser.newPage({ viewport: { width: WIDTH, height: 900 } })) as Page & { __errors: string[] }
  page.__errors = []
  page.on('pageerror', (e) => page.__errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') || r.request().url().startsWith('data:') ? r.continue() : r.abort()))
  await page.goto(`${url}?${query}`)
  await page.waitForSelector('[aria-roledescription="만화 리더"]', { timeout: 15_000 })
  return page
}
const wait = (page: Page, ms: number) => page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
const saves = (page: Page) => page.evaluate(() => (window as unknown as W).__rpc.filter((c) => c.fn === 'save_comic_progress'))

describe('ComicReader — 서버 진도를 모르면 저장하지 않는다 (T-0435)', () => {
  it('serverProgressKnown=false → role=status 안내, 2.5s · 넘김 뒤에도 save_comic_progress 0회', async () => {
    const page = await open('known=0')
    const status = page.getByTestId('comic-progress-unknown')
    await expect(status.isVisible()).resolves.toBe(true)
    expect(await status.getAttribute('role')).toBe('status')
    expect(await status.innerText()).toContain('이어 보던 위치를 불러오지 못했어요')
    await wait(page, 2_500)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await wait(page, 2_000)
    expect(await saves(page)).toEqual([])
    if (SHOTS) {
      // PC 측정(실제 앱 CSS 를 줄 때만) — 안내 가시성 · 잘림 · 넘침 · 키보드(Tab 이 리더 조작으로 간다) · 44px · 초점 링
      let tabbed = ''
      for (let k = 0; k < 6 && !tabbed; k++) {
        await page.keyboard.press('Tab')
        tabbed = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a && a !== document.body && a.closest('header') ? a.getAttribute('aria-label') ?? a.innerText.trim() : '' })
      }
      const m = await page.evaluate(() => {
        const s = document.querySelector('[data-testid="comic-progress-unknown"]') as HTMLElement
        const r = s.getBoundingClientRect(), cs = getComputedStyle(s)
        const a = document.activeElement as HTMLElement, ar = a.getBoundingClientRect(), acs = getComputedStyle(a)
        const tok = (prop: string, v: string) => { const t = document.createElement('div'); (t.style as unknown as Record<string, string>)[prop] = v; document.body.appendChild(t); const c = (getComputedStyle(t) as unknown as Record<string, string>)[prop]; t.remove(); return c }
        const header = document.querySelector('header')!.getBoundingClientRect()
        return {
          status: { visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden', role: s.getAttribute('role'), box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, notClipped: s.scrollWidth <= s.clientWidth + 1 && s.scrollHeight <= s.clientHeight + 1, wordBreak: cs.wordBreak, fontPx: parseFloat(cs.fontSize), color: cs.color, tokenT2: tok('color', 'var(--t2)'), border: cs.borderTopColor, tokenBd: tok('borderTopColor', 'var(--bd)'), bg: cs.backgroundColor, tokenBg2: tok('backgroundColor', 'var(--bg2)'), belowHeader: r.top >= header.bottom - 0.5, notFocusable: s.tabIndex < 0 },
          focus: { height: ar.height, width: ar.width, min44: ar.height >= 44 && ar.width >= 44, focusVisible: a.matches(':focus-visible'), outline: `${acs.outlineStyle} ${acs.outlineWidth}`, boxShadow: acs.boxShadow },
          pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }
      })
      fs.writeFileSync(path.join(SHOTS, `pc-${WIDTH}-measure.json`), JSON.stringify({ width: WIDTH, tabbedControl: tabbed, ...m, pageErrors: page.__errors }, null, 2))
      await page.screenshot({ path: path.join(SHOTS, `pc-${WIDTH}-comic-progress-unknown.png`), fullPage: false })
    }
    expect(page.__errors).toEqual([])
    await page.close()
  }, 60_000)

  it('F01 같은 인스턴스 false/0 → true/initialIndex 4 → 타이머 · 넘김 뒤에도 save 0회, 안내 유지', async () => {
    const page = await open('known=0')
    await wait(page, 300)
    await page.evaluate(() => (window as unknown as { __rerender: (p: object) => void }).__rerender({ serverProgressKnown: true, initialIndex: 4 }))
    await wait(page, 2_500)
    expect(await saves(page)).toEqual([])
    await page.keyboard.press('ArrowRight')
    await wait(page, 2_000)
    expect(await saves(page)).toEqual([])
    expect(await page.getByTestId('comic-progress-unknown').count()).toBe(1)
    expect(page.__errors).toEqual([])
    await page.close()
  }, 60_000)

  it('serverProgressKnown=true → 안내 없음, 디바운스 뒤 현재 위치 저장(기존 동작)', async () => {
    const page = await open('known=1')
    expect(await page.getByTestId('comic-progress-unknown').count()).toBe(0)
    await wait(page, 2_000)
    const s = await saves(page)
    expect(s.length).toBeGreaterThan(0)
    expect(s[s.length - 1].args).toMatchObject({ p_book_id: 'b1', p_last_index: 0 })
    await page.close()
  }, 60_000)

  it('prop 생략(기존 호출부) → known 으로 동작, 저장 유지', async () => {
    const page = await open('omit=1')
    expect(await page.getByTestId('comic-progress-unknown').count()).toBe(0)
    await wait(page, 2_000)
    expect((await saves(page)).length).toBeGreaterThan(0)
    await page.close()
  }, 60_000)
})
