// apps/web/src/components/comic/__tests__/reader-keyboard-modifier-guard.test.tsx
//
// 만화 리더 키보드 — 조합키(Alt · Ctrl · Cmd) · 입력 조합(isComposing)은 리더 조작이 아니다(T-0476 · T-0479 와 같은 계열).
//   Alt+← 는 브라우저 뒤로 가기다: 리더가 막고(preventDefault) 컷을 넘기면 키보드 학습자가 리더를 떠날 수 없고, 넘어간 컷이 이어 보기 위치가 된다.
//   실제 ComicReader 를 esbuild 로 묶어 chromium 에 마운트한다(comic-progress-unknown.test.tsx 와 같은 하네스 · StrictMode).
//   대역: next/link · supabase 브라우저 클라이언트 · addWordToVault — 실제 Auth · DB · 네트워크 0.
//   COMIC_READER_SOURCE=<path> 로 다른 ComicReader 사본(기준 커밋 판)을 묶는다(반례 확인용).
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

let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comic-keys-'))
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

async function open(): Promise<Page & { __errors: string[] }> {
  const page = (await browser.newPage({ viewport: { width: WIDTH, height: 900 } })) as Page & { __errors: string[] }
  page.__errors = []
  page.on('pageerror', (e) => page.__errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') || r.request().url().startsWith('data:') ? r.continue() : r.abort()))
  await page.goto(`${url}?known=1`)
  await page.waitForSelector('[aria-roledescription="만화 리더"]', { timeout: 15_000 })
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  return page
}
const wait = (page: Page, ms: number) => page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
/** SR 컷 안내(aria-live)에서 지금 컷 번호를 읽는다 — 화면이 실제로 보여 주는 위치 */
const panel = (page: Page) => page.evaluate(() => {
  const t = document.querySelector('[aria-live="polite"].sr-only')?.textContent ?? ''
  const m = /컷 (\d+) \/ (\d+)/.exec(t)
  return m ? Number(m[1]) : -1
})
/** 위쪽 크롬이 보이는가(chrome 상태) */
const chromeShown = (page: Page) => page.evaluate(() => {
  const top = [...document.querySelectorAll("header")].find((d) => d.className.includes("fixed inset-x-0 top-0"))
  return !!top && top.className.includes("opacity-100")
})
type KeyInit = { key: string; code: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; isComposing?: boolean }
/** 실제 KeyboardEvent 를 window 로 보내고, 모든 리스너가 끝난 뒤 defaultPrevented 를 돌려준다 */
const send = (page: Page, init: KeyInit): Promise<boolean> =>
  page.evaluate((i: KeyInit) => {
    const ev = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...i })
    window.dispatchEvent(ev)
    return ev.defaultPrevented
  }, init)

describe('ComicReader 키보드 — 조합키 · 입력 조합은 컷 넘김 · 크롬 토글이 아니다', () => {
  it('Alt+ArrowLeft(브라우저 뒤로) → 컷 그대로 · defaultPrevented false', async () => {
    const page = await open()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await wait(page, 300)
    expect(await panel(page)).toBe(3)
    expect(await send(page, { key: 'ArrowLeft', code: 'ArrowLeft', altKey: true })).toBe(false)
    await wait(page, 300)
    expect(await panel(page)).toBe(3)
    expect(page.__errors).toEqual([])
    await page.close()
  }, 60_000)

  it('Meta+ArrowRight(Cmd) · Ctrl+ArrowRight → 컷 그대로 · defaultPrevented false', async () => {
    const page = await open()
    expect(await panel(page)).toBe(1)
    expect(await send(page, { key: 'ArrowRight', code: 'ArrowRight', metaKey: true })).toBe(false)
    expect(await send(page, { key: 'ArrowRight', code: 'ArrowRight', ctrlKey: true })).toBe(false)
    await wait(page, 300)
    expect(await panel(page)).toBe(1)
    await page.close()
  }, 60_000)

  it('Ctrl+M · Cmd+M → 크롬 그대로', async () => {
    const page = await open()
    expect(await chromeShown(page)).toBe(true)
    // 하나씩 확인한다 — 둘을 잇달아 보내면 토글 두 번이 원래대로 돌아와 결함을 가린다
    await send(page, { key: 'm', code: 'KeyM', ctrlKey: true })
    await wait(page, 300)
    expect(await chromeShown(page)).toBe(true)
    await send(page, { key: 'm', code: 'KeyM', metaKey: true })
    await wait(page, 300)
    expect(await chromeShown(page)).toBe(true)
    await page.close()
  }, 60_000)

  it('입력 조합 중(isComposing) ArrowRight → 컷 그대로', async () => {
    const page = await open()
    expect(await send(page, { key: 'ArrowRight', code: 'ArrowRight', isComposing: true })).toBe(false)
    await wait(page, 300)
    expect(await panel(page)).toBe(1)
    await page.close()
  }, 60_000)

  it('평범한 → · ← · Space · Shift+Space · M 은 그대로 넘기고 크롬을 토글한다', async () => {
    const page = await open()
    await page.keyboard.press('ArrowRight')
    await wait(page, 200)
    expect(await panel(page)).toBe(2)
    await page.keyboard.press('Space')
    await wait(page, 200)
    expect(await panel(page)).toBe(3)
    await page.keyboard.press('ArrowLeft')
    await wait(page, 200)
    expect(await panel(page)).toBe(2)
    await page.keyboard.press('Shift+Space')
    await wait(page, 200)
    expect(await panel(page)).toBe(1)
    expect(await chromeShown(page)).toBe(true)
    await page.keyboard.press('m')
    await wait(page, 200)
    expect(await chromeShown(page)).toBe(false)
    expect(page.__errors).toEqual([])
    await page.close()
  }, 60_000)
})
