// apps/web/src/app/(auth)/reset-password/__tests__/reset-password-targets-a11y.test.tsx
// T-0458 — 비밀번호 재설정 화면의 탈출 · 복귀 컨트롤 3개(「대신 재설정 메일 받기」 · 「← 로그인으로」 · 「회원가입 →」)가
//   44px 이상이고 키보드 초점이 보이는지, 모드 전환 뒤 초점이 이메일 입력으로 가는지 잰다(기준 커밋에서는 body 로 떨어졌다).
//   실제 ResetPasswordPage(+ FormField · Input · ToastProvider)를 esbuild 로 묶어 127.0.0.1 + Playwright chromium 에 마운트하고
//   실제 앱 CSS(T0458_CSS — 크기 · 초점 측정에 필수)를 입힌다. Supabase 브라우저 클라이언트는 대역 — 인증 호출 수를 센다(모두 0).
//   T0458_BASE=1 이면 page.tsx 를 기준 커밋(e4c65896) 내용으로 바꿔 같은 반례가 실패하는 것을 본다(측정 높이를 남긴다).
//   T0458_SHOTS=<dir> 이면 PC 1280 · 1440 두 모드 화면을 남긴다.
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
const BASE = process.env.T0458_BASE === '1'
const PAGE_FILE = path.join(web, 'src/app/(auth)/reset-password/page.tsx')
const CSS = process.env.T0458_CSS
const SHOTS = process.env.T0458_SHOTS

const SUPABASE_DOUBLE = `
globalThis.__auth = { getSession: 0, resetPasswordForEmail: 0, updateUser: 0, other: 0 }
const client = {
  auth: {
    getSession: async () => { globalThis.__auth.getSession++; return { data: { session: null }, error: null } },
    resetPasswordForEmail: async () => { globalThis.__auth.resetPasswordForEmail++; return { error: null } },
    updateUser: async () => { globalThis.__auth.updateUser++; return { error: null } },
    getUser: async () => ({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
}
export function createClient() { return client }
`
const NAV_DOUBLE = `
export const useRouter = () => ({ push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} })
export const usePathname = () => '/reset-password'
const sp = new URLSearchParams(location.search)
export const useSearchParams = () => sp
export const redirect = () => {}
`
const LINK_DOUBLE = `
import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href: typeof href === 'string' ? href : '#', ref }) })
`
const ENTRY = `
import { createRoot } from 'react-dom/client'
import ResetPasswordPage from '@/app/(auth)/reset-password/page'
import { ToastProvider } from '@/components/ui/Toast'
createRoot(document.getElementById('root')).render(<ToastProvider><div style={{ maxWidth: 440, margin: '40px auto' }}><ResetPasswordPage /></div></ToastProvider>)
`
const BASE_SWAP = {
  name: 'base-swap',
  setup(b: { onLoad: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void }) {
    const src = execFileSync('git', ['show', 'e4c65896:apps/web/src/app/(auth)/reset-password/page.tsx'], { cwd: web, encoding: 'utf8' })
    b.onLoad({ filter: /[\\/]\(auth\)[\\/]reset-password[\\/]page\.tsx$/ }, () => ({ contents: src, loader: 'tsx', resolveDir: path.dirname(PAGE_FILE) }))
  },
}

let browser: Browser
let server: http.Server
let url = ''
const measured: Record<string, unknown> = {}

beforeAll(async () => {
  if (!CSS) throw new Error('T0458_CSS (실제 앱 CSS) 가 필요하다 — 크기 · 초점은 CSS 없이 잴 수 없다')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0458-'))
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
  fs.copyFileSync(CSS, path.join(dir, 'app.css'))
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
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
  console.log('MEASURED', JSON.stringify(measured))
  await browser?.close()
  server?.close()
})

type Focus = { tag: string; text: string; type: string | null; h: number; w: number; outline: string }
async function open(query: string, width = 1280): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(url + query)
  await page.waitForSelector('form button[type="submit"]', { timeout: 15_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  return { page, errors }
}
const active = (p: Page) =>
  p.evaluate((): Focus => {
    const el = document.activeElement as HTMLElement
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: (el.textContent ?? '').trim(), type: el.getAttribute('type'), h: r.height, w: r.width, outline: `${cs.outlineStyle} ${cs.outlineWidth}` }
  })
/** Tab 으로 그 글자의 컨트롤까지 간다 — 키보드 사용자가 실제로 닿는지와 그때의 초점 표시를 잰다 */
async function tabTo(p: Page, text: string): Promise<Focus> {
  await p.locator('body').click({ position: { x: 2, y: 2 } })
  for (let i = 0; i < 20; i++) {
    await p.keyboard.press('Tab')
    const f = await active(p)
    if (f.text === text) return f
  }
  throw new Error(`Tab 으로 「${text}」에 닿지 못했다`)
}
const visibleOutline = (f: Focus) => !f.outline.startsWith('none') && parseFloat(f.outline.split(' ')[1]) > 0
const authCalls = (p: Page) => p.evaluate(() => (globalThis as unknown as { __auth: Record<string, number> }).__auth)
const NO_WRITES = { resetPasswordForEmail: 0, updateUser: 0, other: 0 }

describe('재설정 화면 탈출 · 복귀 컨트롤(마운트 · chromium · 실제 CSS)', () => {
  it('update 모드 — 「대신 재설정 메일 받기」 44px · 초점 표시', async () => {
    const { page: p, errors } = await open('?mode=update')
    const f = await tabTo(p, '대신 재설정 메일 받기 →')
    measured['update:대신 재설정 메일 받기'] = { h: f.h, w: f.w, outline: f.outline }
    expect(f.tag).toBe('BUTTON')
    expect(f.h).toBeGreaterThanOrEqual(44)
    expect(f.w).toBeGreaterThanOrEqual(44)
    expect(visibleOutline(f)).toBe(true)
    expect(await authCalls(p)).toMatchObject(NO_WRITES)
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  it('update → request 전환(Enter) 뒤 초점은 이메일 입력 — body 로 떨어지지 않는다 · 인증 호출 0', async () => {
    const { page: p, errors } = await open('?mode=update')
    await tabTo(p, '대신 재설정 메일 받기 →')
    await p.keyboard.press('Enter')
    await p.waitForSelector('input[type="email"]')
    await p.waitForTimeout(300)
    const after = await active(p)
    measured['update→request focus'] = after
    expect(after.tag).toBe('INPUT')
    expect(after.type).toBe('email')
    expect(await authCalls(p)).toMatchObject(NO_WRITES)
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  for (const [text, href] of [['← 로그인으로', '/login'], ['회원가입 →', '/signup']] as const) {
    it(`request 모드 — 「${text}」 44px · 초점 표시 · href ${href}`, async () => {
      const { page: p, errors } = await open('')
      const f = await tabTo(p, text)
      measured[`request:${text}`] = { h: f.h, w: f.w, outline: f.outline }
      expect(f.tag).toBe('A')
      expect(f.h).toBeGreaterThanOrEqual(44)
      expect(f.w).toBeGreaterThanOrEqual(44)
      expect(visibleOutline(f)).toBe(true)
      expect(await p.locator('a', { hasText: text }).getAttribute('href')).toBe(href)
      expect(await authCalls(p)).toMatchObject(NO_WRITES)
      expect(errors).toEqual([])
      await p.close()
    }, 60_000)
  }

  it('기존 필드 오류(FormField)는 그대로 — 빈 이메일 제출 시 role=alert · 인증 호출 0', async () => {
    const { page: p } = await open('')
    await p.click('form button[type="submit"]')
    await p.waitForSelector('p[role="alert"]')
    expect(await p.locator('p[role="alert"]').innerText()).toContain('이메일을 입력해주세요')
    expect(await p.locator('input[type="email"]').getAttribute('aria-invalid')).toBe('true')
    expect(await authCalls(p)).toMatchObject(NO_WRITES)
    await p.close()
  }, 60_000)

  it.runIf(!!SHOTS)('PC 1280 · 1440 — update · request 두 모드 화면(초점은 탈출 · 복귀 컨트롤)', async () => {
    for (const w of [1280, 1440]) {
      for (const [mode, query, text] of [['update', '?mode=update', '대신 재설정 메일 받기 →'], ['request', '', '← 로그인으로']] as const) {
        const { page: p, errors } = await open(query, w)
        await tabTo(p, text)
        const ov = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
        expect(ov.doc).toBeLessThanOrEqual(ov.vw)
        await p.screenshot({ path: path.join(SHOTS!, `pc-${w}-reset-${mode}-focus.png`), fullPage: true })
        expect(errors).toEqual([])
        expect(await authCalls(p)).toMatchObject(NO_WRITES)
        await p.close()
      }
    }
  }, 120_000)
})
