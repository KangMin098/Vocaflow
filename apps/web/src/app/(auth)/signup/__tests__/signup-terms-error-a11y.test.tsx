// apps/web/src/app/(auth)/signup/__tests__/signup-terms-error-a11y.test.tsx
// T-0455 — 가입 화면의 필수 약관 오류가 스크린리더에 들리고(role=alert) 체크하지 않은 필수 동의 상자에 이유로 이어지는지(aria-describedby).
//   실제 SignupPage(+ Checkbox · FormField · ToastProvider)를 esbuild 로 묶어 127.0.0.1 + Playwright chromium 에 마운트한다.
//   Supabase 브라우저 클라이언트는 대역(실제 Auth 없음) — signUp 호출 수만 센다(모든 시나리오에서 0 이어야 한다).
//   T0455_BASE=1 이면 page.tsx 를 기준 커밋(e4c65896) 내용으로 바꿔 같은 반례가 실패하는 것을 본다.
//   T0455_SHOTS=<dir> · T0455_CSS=<css 파일> 이면 실제 앱 CSS 로 PC 1280 · 1440 화면을 남긴다.
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }
const BASE = process.env.T0455_BASE === '1'
const PAGE_FILE = path.join(web, 'src/app/(auth)/signup/page.tsx')

const SUPABASE_DOUBLE = `
globalThis.__auth = { signUp: 0, signOut: 0 }
const client = {
  auth: {
    signUp: async () => { globalThis.__auth.signUp++; return { data: { user: null, session: null }, error: { message: 'double' } } },
    signOut: async () => { globalThis.__auth.signOut++; return { error: null } },
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  from: () => ({ select() { return this }, eq() { return this }, maybeSingle: async () => ({ data: null, error: null }) }),
}
export function createClient() { return client }
`
const NAV_DOUBLE = `
export const useRouter = () => ({ push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} })
export const usePathname = () => '/signup'
export const useSearchParams = () => new URLSearchParams('')
export const redirect = () => {}
`
const LINK_DOUBLE = `
import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href: typeof href === 'string' ? href : '#', ref }) })
`
const ENTRY = `
import { createRoot } from 'react-dom/client'
import SignupPage from '@/app/(auth)/signup/page'
import { ToastProvider } from '@/components/ui/Toast'
createRoot(document.getElementById('root')).render(<ToastProvider><div style={{ maxWidth: 440, margin: '40px auto' }}><SignupPage /></div></ToastProvider>)
`
const BASE_SWAP = {
  name: 'base-swap',
  setup(b: { onLoad: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void }) {
    const src = execFileSync('git', ['show', 'e4c65896:apps/web/src/app/(auth)/signup/page.tsx'], { cwd: web, encoding: 'utf8' })
    b.onLoad({ filter: /[\\/]\(auth\)[\\/]signup[\\/]page\.tsx$/ }, () => ({ contents: src, loader: 'tsx', resolveDir: path.dirname(PAGE_FILE) }))
  },
}

const SHOTS = process.env.T0455_SHOTS
const CSS = process.env.T0455_CSS
let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0455-'))
  fs.writeFileSync(path.join(dir, 'supabase.ts'), SUPABASE_DOUBLE)
  fs.writeFileSync(path.join(dir, 'nav.ts'), NAV_DOUBLE)
  fs.writeFileSync(path.join(dir, 'link.ts'), LINK_DOUBLE)
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')],
    bundle: true,
    outfile: path.join(dir, 'app.js'),
    format: 'esm',
    jsx: 'automatic',
    logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '"http://127.0.0.1:9"', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"double"' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.css': 'empty', '.png': 'empty', '.svg': 'empty', '.webp': 'empty' },
    plugins: BASE ? [BASE_SWAP] : [],
    alias: {
      '@/lib/supabase/client': path.join(dir, 'supabase.ts'),
      'next/navigation': path.join(dir, 'nav.ts'),
      'next/link': path.join(dir, 'link.ts'),
      '@': path.join(web, 'src'),
    },
  })
  const css = CSS ? (fs.copyFileSync(CSS, path.join(dir, 'app.css')), '<link rel="stylesheet" href="app.css">') : ''
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko" data-skin="tines"><head><meta charset="utf-8">${css}</head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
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

async function open(width = 1280): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width, height: 1000 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(url)
  await page.waitForSelector('form button[type="submit"]', { timeout: 15_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  return { page, errors }
}
async function fillValid(p: Page) {
  await p.fill('input[autocomplete="name"]', '홍길동')
  await p.fill('input[type="email"]', 'learner@example.com')
  await p.fill('input[autocomplete="new-password"]', 'abcd1234')
}
const boxes = (p: Page) => p.locator('input[type="checkbox"]')
const describedBy = (p: Page, i: number) => boxes(p).nth(i).getAttribute('aria-describedby')
const signUps = (p: Page) => p.evaluate(() => (globalThis as unknown as { __auth: { signUp: number } }).__auth.signUp)
async function until(f: () => Promise<number>, want: number) {
  for (let i = 0; i < 100; i++) { if ((await f()) === want) return; await new Promise((r) => setTimeout(r, 50)) }
  expect(await f()).toBe(want)
}
/** 키보드로 체크한다 — 실제 CSS 에서 input 은 시각적으로 숨겨져 있어 클릭 대상이 아니다 */
async function toggle(p: Page, i: number) {
  await boxes(p).nth(i).focus()
  await p.keyboard.press('Space')
}
const TERMS = '필수 약관에 동의해주세요'
const termsError = (p: Page) => p.locator('p', { hasText: TERMS })

describe('가입 화면 필수 약관 오류(마운트 · chromium)', () => {
  it('둘 다 미동의 → 오류가 role=alert · id 를 갖고 두 필수 상자가 그 id 로 이유를 잇는다 · signUp 0', async () => {
    const { page: p, errors } = await open()
    await fillValid(p)
    await p.click('form button[type="submit"]')
    await until(() => termsError(p).count(), 1)
    const err = termsError(p)
    expect(await err.getAttribute('role')).toBe('alert')
    const id = await err.getAttribute('id')
    expect(id).toBeTruthy()
    expect((await describedBy(p, 0))?.split(' ')).toContain(id)
    expect((await describedBy(p, 1))?.split(' ')).toContain(id)
    expect(await boxes(p).nth(2).getAttribute('aria-describedby')).toBeNull() // 마케팅(선택)은 잇지 않는다
    expect(await boxes(p).nth(0).getAttribute('aria-invalid')).toBe('true')
    expect(await signUps(p)).toBe(0)
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  it('이용약관만 동의 → 개인정보 상자만 이유를 잇는다 · signUp 0', async () => {
    const { page: p } = await open()
    await fillValid(p)
    await toggle(p, 0)
    await p.click('form button[type="submit"]')
    await until(() => termsError(p).count(), 1)
    const id = await termsError(p).getAttribute('id')
    expect(id).toBeTruthy()
    expect(await describedBy(p, 0)).toBeNull()
    expect((await describedBy(p, 1))?.split(' ')).toContain(id)
    expect(await signUps(p)).toBe(0)
    await p.close()
  }, 60_000)

  it('필드 오류(FormField)는 그대로 · 약관 동의 후 약관 오류와 연결이 사라진다 · signUp 0(이메일 형식 오류로 막힘)', async () => {
    const { page: p } = await open()
    await p.click('form button[type="submit"]')
    await until(() => p.locator('p[role="alert"]', { hasText: '이메일을 입력해주세요' }).count(), 1)
    const email = p.locator('input[type="email"]')
    expect(await email.getAttribute('aria-invalid')).toBe('true')
    expect(await email.getAttribute('aria-describedby')).toMatch(/-error/)
    await toggle(p, 0)
    await toggle(p, 1)
    await until(() => termsError(p).count(), 0)
    expect(await describedBy(p, 0)).toBeNull()
    expect(await describedBy(p, 1)).toBeNull()
    expect(await signUps(p)).toBe(0)
    await p.close()
  }, 60_000)

  it.runIf(!!SHOTS)('PC 1280 · 1440 — 약관 오류 상태 화면', async () => {
    for (const w of [1280, 1440]) {
      const { page: p, errors } = await open(w)
      await fillValid(p)
      await p.click('form button[type="submit"]')
      await until(() => termsError(p).count(), 1)
      const ov = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
      expect(ov.doc).toBeLessThanOrEqual(ov.vw)
      await termsError(p).scrollIntoViewIfNeeded()
      await p.screenshot({ path: path.join(SHOTS!, `pc-${w}-signup-terms-error.png`), fullPage: true })
      expect(errors).toEqual([])
      expect(await signUps(p)).toBe(0)
      await p.close()
    }
  }, 120_000)
})
