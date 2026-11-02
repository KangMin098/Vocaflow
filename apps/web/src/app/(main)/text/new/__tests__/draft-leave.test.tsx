// apps/web/src/app/(main)/text/new/__tests__/draft-leave.test.tsx
//
// /text/new 초안 — 빨리 떠나도 마지막 입력이 남는다 · 저장/버리기/미결정 초안은 되살아나지 않는다 · 거부된 저장은 바쁜 화면으로 남지 않는다.
//   실제 page.tsx 를 esbuild 로 묶어 127.0.0.1 정적 서버 + Playwright chromium 에 마운트한다(node 환경에는 DOM 이 없다).
//   대역: next/navigation · next/link · saveText · saveUserBook · Toast · useTheme · ExtractionPanel(서버 추출은 이 계약 밖).
//   sessionStorage 는 실제 브라우저 것이다. 실제 Auth · DB · 네트워크 쓰기 없음. React StrictMode 로 마운트한다.
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }

const KEY = 'vocaflow:text-new:draft'
const BODY = 'Every reader encounters the same page differently, and a familiar word slips past unnoticed while an unfamiliar one interrupts.'

const DOUBLES: Record<string, string> = {
  'nav.ts': `
const w = globalThis
w.__nav = { push: [] }
const router = { push: (h) => w.__nav.push.push(h), replace: () => {}, back: () => {}, refresh: () => {}, prefetch: () => {} }
export function useRouter() { return router }
`,
  'link.ts': `
import { createElement } from 'react'
export default function Link({ href, children, prefetch, ...rest }) { return createElement('a', { href, ...rest }, children) }
`,
  // 저장 경계 — 테스트가 직접 풀거나 거부한다
  'save-text.ts': `
const w = globalThis
w.__saves = []
export function saveText(input) {
  return new Promise((resolve, reject) => { w.__saves.push({ kind: 'single', input, resolve, reject }) })
}
`,
  'save-user-book.ts': `
const w = globalThis
w.__saves ??= []
export function saveUserBook(input) {
  return new Promise((resolve, reject) => { w.__saves.push({ kind: 'book', input, resolve, reject }) })
}
`,
  'toast.ts': `
const w = globalThis
w.__toasts = []
const t = { success: (m) => w.__toasts.push(['success', m]), error: (m) => w.__toasts.push(['error', m]), info: () => {}, show: () => {} }
export function useToast() { return t }
`,
  'theme.ts': `export function useTheme() { return { theme: 'light', toggleTheme: () => {} } }`,
  'extract.tsx': `export function ExtractionPanel() { return null }`,
}

const ENTRY = `
import { StrictMode, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import Page from '@/app/(main)/text/new/page'
window.__unhandled = []
window.addEventListener('unhandledrejection', (e) => { window.__unhandled.push(String(e.reason)) })
function App() {
  const [on, setOn] = useState(true)
  window.__mount = (v) => flushSync(() => setOn(v))
  return on ? <Page /> : <div id="left">left</div>
}
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
`

const WIDTH = Number(process.env.TEXT_NEW_WIDTH ?? 1280)
/** 실제 앱 CSS(tailwind 로 globals.css 를 컴파일한 파일) — 주면 그 스타일로 화면을 그리고 44px · 포커스를 잰다 */
const APP_CSS = process.env.TEXT_NEW_CSS
const SHOTS = process.env.TEXT_NEW_SHOTS
const shot = (page: Page, name: string) => (SHOTS ? page.screenshot({ path: path.join(SHOTS, `pc-${WIDTH}-${name}.png`), fullPage: false }) : Promise.resolve())

let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'text-new-'))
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
      'next/navigation': path.join(dir, 'nav.ts'),
      'next/link': path.join(dir, 'link.ts'),
      '@/lib/text-viewer/save-text': path.join(dir, 'save-text.ts'),
      '@/lib/text-viewer/save-user-book': path.join(dir, 'save-user-book.ts'),
      '@/components/ui/Toast': path.join(dir, 'toast.ts'),
      '@/hooks/useTheme': path.join(dir, 'theme.ts'),
      '@/components/text-extract/ExtractionPanel': path.join(dir, 'extract.tsx'),
      ...(process.env.TEXT_NEW_PAGE_SOURCE ? { '@/app/(main)/text/new/page': path.resolve(process.env.TEXT_NEW_PAGE_SOURCE) } : {}),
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

type W = { __mount: (v: boolean) => void; __saves: { kind: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }[]; __nav: { push: string[] }; __unhandled: string[] }

async function fresh(seed?: unknown): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  // 같은 출처로 먼저 열어 sessionStorage 를 심은 뒤 앱을 연다
  await page.goto(url.replace('index.html', 'blank'))
  if (seed !== undefined) await page.evaluate(([k, v]) => sessionStorage.setItem(k as string, JSON.stringify(v)), [KEY, seed] as const)
  await page.goto(url)
  await page.waitForSelector('#text-title', { timeout: 15_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  ;(page as Page & { __errors: string[] }).__errors = errors
  return page
}
const errorsOf = (page: Page) => (page as Page & { __errors: string[] }).__errors
const stored = (page: Page) => page.evaluate((k) => { const r = sessionStorage.getItem(k); return r ? JSON.parse(r) : null }, KEY)
const wait = (page: Page, ms: number) => page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
const unmount = (page: Page) => page.evaluate(() => (window as unknown as W).__mount(false))
const remount = (page: Page) => page.evaluate(() => (window as unknown as W).__mount(true))
const pagehide = (page: Page) => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })))
const saves = (page: Page) => page.evaluate(() => (window as unknown as W).__saves.length)
const resolveSave = (page: Page, i: number, v: unknown) => page.evaluate(([i, v]) => (window as unknown as W).__saves[i as number].resolve(v), [i, v] as const)
const rejectSave = (page: Page, i: number) => page.evaluate((i) => (window as unknown as W).__saves[i].reject(new Error('network: response lost')), i)
const saveBtn = (page: Page) => page.locator('button:has-text("저장 중..."), button:has(svg):has-text("저장")').last()

async function typeSingle(page: Page, title = 'Chapter 1', body = BODY) {
  await page.fill('#text-title', title)
  await page.fill('#text-content', body)
}

const SEED = { structure: 'single', title: 'Old draft', author: '', text: 'old body text', bookTitle: '', bookAuthor: '', chapters: [{ title: '', content: '' }], savedAt: 1 }

describe('/text/new 초안 — 떠날 때 마지막 입력 보존 (마운트 · chromium · StrictMode)', () => {
  it('붙여넣고 500ms 안에 라우트를 떠나면(언마운트) 최신 스냅샷이 남고, 돌아오면 이어 쓰기로 그대로 복구된다', async () => {
    const page = await fresh()
    await typeSingle(page)
    await wait(page, 300)
    await unmount(page)
    const d = await stored(page)
    expect(d?.title).toBe('Chapter 1')
    expect(d?.text).toBe(BODY)
    await remount(page)
    await page.waitForSelector('text=쓰던 글이 남아 있어요')
    await shot(page, 'restore-banner')
    await page.click('button:has-text("이어 쓰기")')
    expect(await page.inputValue('#text-title')).toBe('Chapter 1')
    expect(await page.inputValue('#text-content')).toBe(BODY)
    expect(errorsOf(page)).toEqual([])
    await page.close()
  })

  it('pagehide 도 마지막 입력을 남긴다(디바운스 1초 전)', async () => {
    const page = await fresh()
    await typeSingle(page, 'Pagehide title')
    await wait(page, 200)
    await pagehide(page)
    expect((await stored(page))?.title).toBe('Pagehide title')
    await page.close()
  })

  it('책(챕터별) — 챕터 본문을 바꾸고 바로 떠나도 bookTitle · 챕터가 남는다', async () => {
    const page = await fresh()
    await page.click('button:has-text("책 (챕터별)")')
    await page.fill('#book-title', 'Alice')
    await page.fill('#book-author', 'Carroll')
    await page.locator('textarea').first().fill(BODY)
    await wait(page, 300)
    await unmount(page)
    const d = await stored(page)
    expect(d?.structure).toBe('book')
    expect(d?.bookTitle).toBe('Alice')
    expect(d?.bookAuthor).toBe('Carroll')
    expect(d?.chapters?.[0]?.content).toBe(BODY)
    await page.close()
  })

  it('저장 성공(단일) 뒤에는 언마운트 · 늦은 타이머가 초안을 되살리지 않는다 · 이동은 그대로', async () => {
    const page = await fresh()
    await typeSingle(page)
    await wait(page, 200)
    await saveBtn(page).click()
    await resolveSave(page, 0, { ok: true })
    await wait(page, 50)
    expect(await page.evaluate(() => (window as unknown as W).__nav.push)).toEqual(['/text'])
    await unmount(page)
    await wait(page, 1_300)
    expect(await stored(page)).toBeNull()
    await page.close()
  })

  it('저장 성공(책) 뒤에도 되살아나지 않는다', async () => {
    const page = await fresh()
    await page.click('button:has-text("책 (챕터별)")')
    await page.fill('#book-title', 'Alice')
    await page.locator('input[placeholder^="Chapter 1 제목"]').fill('Down the Rabbit-Hole')
    await page.locator('textarea').first().fill(BODY)
    await wait(page, 200)
    await saveBtn(page).click()
    await resolveSave(page, 0, { ok: true, count: 1 })
    await wait(page, 50)
    await pagehide(page)
    await unmount(page)
    await wait(page, 1_300)
    expect(await stored(page)).toBeNull()
    await page.close()
  })

  it('복구를 고르기 전(미결정)에는 떠나도 저장된 초안을 덮지 않는다', async () => {
    const page = await fresh(SEED)
    await page.waitForSelector('text=쓰던 글이 남아 있어요')
    await typeSingle(page, 'New typing before deciding')
    await wait(page, 200)
    await pagehide(page)
    await unmount(page)
    await wait(page, 1_300)
    expect((await stored(page))?.title).toBe('Old draft')
    await page.close()
  })

  it('버리기 뒤에는 언마운트 · 늦은 타이머가 버린 초안을 되살리지 않는다', async () => {
    const page = await fresh(SEED)
    await page.click('button:has-text("버리기")')
    expect(await stored(page)).toBeNull()
    await unmount(page)
    await wait(page, 1_300)
    expect(await stored(page)).toBeNull()
    await page.close()
  })

  it('비운 폼은 비운 채로 — 썼다 지우고 떠나면 초안이 없다', async () => {
    const page = await fresh()
    await typeSingle(page)
    await wait(page, 100)
    await page.fill('#text-title', '')
    await page.fill('#text-content', '')
    await unmount(page)
    await wait(page, 1_300)
    expect(await stored(page)).toBeNull()
    await page.close()
  })

  it('저장소 쓰기가 막혀도(quota) 떠나기는 막히지 않는다 — 오류 없음', async () => {
    const page = await fresh()
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('quota', 'QuotaExceededError') } })
    await typeSingle(page)
    await unmount(page)
    expect(errorsOf(page)).toEqual([])
    await page.close()
  })
})

describe('/text/new 저장 Promise 거부 — 바쁜 화면으로 남지 않고 정직하게 알린다', () => {
  it('거부 → 처리되지 않은 거부 없음 · 저장 중 해제 · 결과 미확인 안내 · 입력 · 초안 유지 · 자동 재전송 없음', async () => {
    const page = await fresh()
    await typeSingle(page)
    await saveBtn(page).click()
    expect(await page.locator('button:has-text("저장 중...")').count()).toBe(1)
    await rejectSave(page, 0)
    await wait(page, 100)
    expect(await page.evaluate(() => (window as unknown as W).__unhandled)).toEqual([])
    expect(await page.locator('button:has-text("저장 중...")').count()).toBe(0)
    const alert = await page.locator('[role="alert"]').textContent()
    expect(alert).toMatch(/확인하지 못했어요/)
    expect(alert).toMatch(/내 스크립트 목록/)
    expect(alert).not.toMatch(/저장되지 않았|저장 안 됨|실패했어요/)
    await shot(page, 'rejected-uncertain')
    expect(await page.inputValue('#text-title')).toBe('Chapter 1')
    expect(await page.inputValue('#text-content')).toBe(BODY)
    await wait(page, 1_200)
    expect(await saves(page)).toBe(1)
    expect((await stored(page))?.text).toBe(BODY)
    expect(await page.evaluate(() => (window as unknown as W).__nav.push)).toEqual([])
    // 사용자가 명시적으로 다시 누르면 그때 한 번 더(자동 재시도 아님) — 키보드로도 닿는다
    await saveBtn(page).focus()
    await page.keyboard.press('Enter')
    expect(await saves(page)).toBe(2)
    expect(errorsOf(page)).toEqual([])
    await page.close()
  })

  it('resolved ok:false 는 기존 오류 문구 그대로 · 성공은 비우기 + 이동 그대로', async () => {
    const page = await fresh()
    await typeSingle(page)
    await saveBtn(page).click()
    await resolveSave(page, 0, { ok: false, error: '로그인이 필요합니다.' })
    await wait(page, 50)
    expect(await page.locator('[role="alert"]').textContent()).toBe('로그인이 필요합니다.')
    await saveBtn(page).click()
    await resolveSave(page, 1, { ok: true })
    await wait(page, 50)
    expect(await page.evaluate(() => (window as unknown as W).__nav.push)).toEqual(['/text'])
    expect(await stored(page)).toBeNull()
    await page.close()
  })
})

describe('/text/new 늦은 저장 응답 — 떠난 화면 · 바뀐 입력을 건드리지 않는다', () => {
  async function leaveAndStartB(page: Page) {
    // A 저장을 보낸 채 떠난다 → 새 화면에서 A 초안을 버리고 B 를 쓴 뒤 자동 저장(1s)까지 기다린다
    await unmount(page)
    await remount(page)
    await page.waitForSelector('text=쓰던 글이 남아 있어요')
    await page.click('button:has-text("버리기")')
    await typeSingle(page, 'New Draft B', `${BODY} B`)
    await wait(page, 1_150)
    expect((await stored(page))?.title).toBe('New Draft B')
  }

  it('늦은 성공(A) — 새 화면의 B 초안을 지우지 않고 이동 · 알림도 없다', async () => {
    const page = await fresh()
    await typeSingle(page, 'Draft A')
    await saveBtn(page).click()
    await leaveAndStartB(page)
    await resolveSave(page, 0, { ok: true })
    await wait(page, 100)
    expect((await stored(page))?.title).toBe('New Draft B')
    expect(await page.evaluate(() => (window as unknown as W).__nav.push)).toEqual([])
    expect(await page.evaluate(() => (globalThis as unknown as { __toasts: unknown[] }).__toasts)).toEqual([])
    expect(await page.inputValue('#text-title')).toBe('New Draft B')
    expect(await page.locator('[role="alert"]').count()).toBe(0)
    expect(errorsOf(page)).toEqual([])
    await page.close()
  })

  it('늦은 거부(A) — 새 화면에 옛 결과를 싣지 않고 B 그대로 · 처리되지 않은 거부 없음', async () => {
    const page = await fresh()
    await typeSingle(page, 'Draft A')
    await saveBtn(page).click()
    await leaveAndStartB(page)
    await rejectSave(page, 0)
    await wait(page, 100)
    expect(await page.evaluate(() => (window as unknown as W).__unhandled)).toEqual([])
    expect(await page.locator('[role="alert"]').count()).toBe(0)
    expect((await stored(page))?.title).toBe('New Draft B')
    expect(await page.inputValue('#text-title')).toBe('New Draft B')
    await page.close()
  })

  it('같은 화면에서 저장 중 입력이 바뀜 → A 성공이 바뀐 B 를 지우거나 이동하지 않는다 · 정직한 안내', async () => {
    const page = await fresh()
    await typeSingle(page, 'Draft A')
    await saveBtn(page).click()
    await page.fill('#text-title', 'Changed B')
    await resolveSave(page, 0, { ok: true })
    await wait(page, 100)
    expect(await page.evaluate(() => (window as unknown as W).__nav.push)).toEqual([])
    expect(await page.inputValue('#text-title')).toBe('Changed B')
    expect(await page.locator('[role="alert"]').textContent()).toMatch(/보낸 글은 저장됐어요/)
    expect(await page.locator('button:has-text("저장 중...")').count()).toBe(0)
    await wait(page, 1_150)
    expect((await stored(page))?.title).toBe('Changed B')
    await page.close()
  })
})

describe.runIf(!!APP_CSS)('/text/new 실제 앱 CSS — 복구 배너 · 미확인 안내 화면 측정(PC)', () => {
  const box = (page: Page, sel: string) => page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, right: r.right } })
  const ring = (page: Page) => page.evaluate(() => { const el = document.activeElement as HTMLElement; const cs = getComputedStyle(el); return { tag: el.tagName, text: el.textContent?.trim() ?? '', shadow: cs.boxShadow, outline: cs.outlineStyle } })

  it('복구 배너 버튼 44px 이상 · Tab 포커스 링 보임 · 가로 넘침 없음', async () => {
    const page = await fresh(SEED)
    await page.waitForSelector('text=쓰던 글이 남아 있어요')
    for (const name of ['이어 쓰기', '버리기']) {
      const b = await box(page, `button:has-text("${name}")`)
      expect(b.h).toBeGreaterThanOrEqual(44)
      expect(b.right).toBeLessThanOrEqual(WIDTH)
    }
    await page.focus('button:has-text("이어 쓰기")')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    const f = await ring(page)
    expect(f.text).toMatch(/이어 쓰기/)
    expect(f.shadow !== 'none' || f.outline !== 'none').toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await shot(page, 'styled-restore-banner')
    await page.close()
  })

  it('미확인 안내 — role=alert 보임 · 저장 버튼 다시 쓸 수 있고 높이 44px 이상 · 키보드 포커스', async () => {
    const page = await fresh()
    await typeSingle(page)
    await saveBtn(page).click()
    await rejectSave(page, 0)
    await wait(page, 100)
    const a = await box(page, '[role="alert"]')
    expect(a.h).toBeGreaterThan(0)
    expect(a.right).toBeLessThanOrEqual(WIDTH)
    const sb = await box(page, 'button:has-text("저장하기")')
    expect(sb.h).toBeGreaterThanOrEqual(44)
    await saveBtn(page).focus()
    expect((await ring(page)).tag).toBe('BUTTON')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await shot(page, 'styled-rejected-uncertain')
    await page.close()
  })
})
