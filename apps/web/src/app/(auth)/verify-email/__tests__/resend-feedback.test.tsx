// apps/web/src/app/(auth)/verify-email/__tests__/resend-feedback.test.tsx
// T-0464 — 인증 메일 재발송 결과가 토스트(몇 초 뒤 사라짐)에만 있지 않고 화면에 남는지(실패 role=alert · 성공 role=status),
//   누른 버튼이 disabled 로 키보드 초점을 잃지 않는지, 쿨다운 중 다시 눌러도 재발송이 0회 더인지 잰다.
//   실제 VerifyEmailPage 를 esbuild 로 묶어 127.0.0.1 + Playwright chromium 에 마운트하고 실제 앱 CSS(T0464_CSS)를 입힌다.
//   대역: supabase.auth.resend(호출 수 · 결과 계획) · useToast(호출 기록) · useSearchParams(location.search) · next/link. 실제 Auth 없음.
//   T0464_BASE=1 이면 page.tsx 를 기준 커밋(e4c65896) 내용으로 바꿔 같은 반례가 실패하는 것을 본다.
//   T0464_SHOTS=<dir> 이면 PC 1280 · 1440 실패 · 성공 화면을 남긴다.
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
const BASE = process.env.T0464_BASE === '1'
const PAGE_FILE = path.join(web, 'src/app/(auth)/verify-email/page.tsx')
const CSS = process.env.T0464_CSS
const SHOTS = process.env.T0464_SHOTS

const SUPABASE_DOUBLE = `
const plan = new URLSearchParams(location.search).get('plan') || 'ok'
globalThis.__resend = []
const client = {
  auth: {
    resend: async (args) => {
      globalThis.__resend.push(args)
      if (plan === 'reject') throw new Error('Failed to fetch')
      if (plan === 'error') return { data: null, error: { message: 'For security purposes, you can only request this after 60 seconds.' } }
      return { data: {}, error: null }
    },
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
}
export function createClient() { return client }
`
const TOAST_DOUBLE = `
globalThis.__toasts = []
const toast = { success: (m) => globalThis.__toasts.push(['success', m]), error: (m) => globalThis.__toasts.push(['error', m]), info: (m) => globalThis.__toasts.push(['info', m]), warning: (m) => globalThis.__toasts.push(['warning', m]) }
export function useToast() { return toast }
export function ToastProvider({ children }) { return children }
`
const NAV_DOUBLE = `
export const useRouter = () => ({ push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} })
export const usePathname = () => '/verify-email'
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
import VerifyEmailPage from '@/app/(auth)/verify-email/page'
createRoot(document.getElementById('root')).render(<div style={{ maxWidth: 440, margin: '40px auto' }}><VerifyEmailPage /></div>)
`
const BASE_SWAP = {
  name: 'base-swap',
  setup(b: { onLoad: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void }) {
    const src = execFileSync('git', ['show', 'e4c65896:apps/web/src/app/(auth)/verify-email/page.tsx'], { cwd: web, encoding: 'utf8' })
    b.onLoad({ filter: /[\\/]\(auth\)[\\/]verify-email[\\/]page\.tsx$/ }, () => ({ contents: src, loader: 'tsx', resolveDir: path.dirname(PAGE_FILE) }))
  },
}

let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  if (!CSS) throw new Error('T0464_CSS (실제 앱 CSS) 가 필요하다 — 초점 표시는 CSS 없이 잴 수 없다')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0464-'))
  fs.writeFileSync(path.join(dir, 'supabase.ts'), SUPABASE_DOUBLE)
  fs.writeFileSync(path.join(dir, 'toast.ts'), TOAST_DOUBLE)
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
      '@/components/ui/Toast': path.join(dir, 'toast.ts'),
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
  await browser?.close()
  server?.close()
})

const RESEND = '인증 메일 다시 보내기'
async function open(plan: 'ok' | 'error' | 'reject', width = 1280): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width, height: 1000 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(`${url}?email=learner%40example.com&next=%2Fjoin%2FABC234&plan=${plan}`)
  await page.waitForSelector(`button:has-text("${RESEND}")`, { timeout: 15_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  return { page, errors }
}
const resendButton = (p: Page) => p.locator('button', { hasText: /다시 보내기|발송 중/ }).first()
/** 키보드로 재발송 버튼까지 간 뒤 Enter */
async function pressResend(p: Page) {
  await resendButton(p).focus()
  await p.keyboard.press('Enter')
}
const calls = (p: Page) => p.evaluate(() => (globalThis as unknown as { __resend: unknown[] }).__resend.length)
const toasts = (p: Page) => p.evaluate(() => (globalThis as unknown as { __toasts: [string, string][] }).__toasts)
const result = (p: Page) => p.locator('[role="alert"], [role="status"]').filter({ hasText: /인증 메일|다시|요청|연결|네트워크|초/ })
async function until(f: () => Promise<boolean>) {
  for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)) }
}
const focusState = (p: Page) =>
  p.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const cs = getComputedStyle(el)
    return { tag: el.tagName, text: (el.textContent ?? '').trim(), outline: `${cs.outlineStyle} ${cs.outlineWidth}` }
  })

describe('인증 메일 재발송 결과 · 초점(마운트 · chromium · 실제 CSS)', () => {
  for (const plan of ['error', 'reject'] as const) {
    it(`${plan} → 화면 안 role=alert 가 3.5초 뒤에도 남는다 · 토스트도 그대로 · 재발송 1회`, async () => {
      const { page: p, errors } = await open(plan)
      await pressResend(p)
      await until(async () => (await toasts(p)).length > 0)
      await p.waitForTimeout(3500)
      const alert = p.locator('[role="alert"]')
      expect(await alert.count()).toBe(1)
      const text = await alert.innerText()
      expect(text.length).toBeGreaterThan(0)
      const t = await toasts(p)
      expect(t.map((x) => x[0])).toEqual(['error'])
      expect(text).toBe(t[0][1]) // mapResendError 문구 그대로
      expect(await calls(p)).toBe(1)
      expect(errors).toEqual([])
      await p.close()
    }, 60_000)
  }

  it('성공 → 화면 안 role=status 「다시 보냈습니다」 · 쿨다운 표시 · 토스트 success', async () => {
    const { page: p, errors } = await open('ok')
    await pressResend(p)
    await until(async () => (await p.locator('[role="status"]', { hasText: '인증 메일을 다시 보냈습니다' }).count()) === 1)
    expect(await p.locator('[role="status"]', { hasText: '인증 메일을 다시 보냈습니다' }).count()).toBe(1)
    expect(await p.locator('button', { hasText: '초 후 다시 보내기' }).count()).toBe(1)
    expect(await p.locator('[role="alert"]').count()).toBe(0)
    expect((await toasts(p)).map((x) => x[0])).toEqual(['success'])
    expect(await calls(p)).toBe(1)
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  it('키보드 Enter → 결과가 와도 초점은 재발송 버튼에 남고 초점 표시가 보인다', async () => {
    const { page: p } = await open('ok')
    await pressResend(p)
    await until(async () => (await p.locator('button', { hasText: '초 후 다시 보내기' }).count()) === 1)
    const f = await focusState(p)
    expect(f.tag).toBe('BUTTON')
    expect(f.text).toContain('초 후 다시 보내기')
    expect(f.outline.startsWith('none')).toBe(false)
    expect(await resendButton(p).getAttribute('aria-disabled')).toBe('true')
    await p.close()
  }, 60_000)

  it('쿨다운 중 다시 누름(Enter · 클릭) → 재발송 0회 더', async () => {
    const { page: p } = await open('ok')
    await pressResend(p)
    await until(async () => (await p.locator('button', { hasText: '초 후 다시 보내기' }).count()) === 1)
    expect(await calls(p)).toBe(1)
    await resendButton(p).focus()
    await p.keyboard.press('Enter')
    await resendButton(p).click({ force: true })
    await p.waitForTimeout(300)
    expect(await calls(p)).toBe(1)
    await p.close()
  }, 60_000)

  it.runIf(!!SHOTS)('PC 1280 · 1440 — 실패(alert) · 성공(status) 화면', async () => {
    for (const w of [1280, 1440]) {
      for (const plan of ['error', 'ok'] as const) {
        const { page: p, errors } = await open(plan, w)
        await pressResend(p)
        await until(async () => (await result(p).count()) > 0)
        await p.waitForTimeout(300)
        const ov = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
        expect(ov.doc).toBeLessThanOrEqual(ov.vw)
        await p.screenshot({ path: path.join(SHOTS!, `pc-${w}-verify-resend-${plan === 'ok' ? 'sent' : 'error'}.png`), fullPage: true })
        expect(errors).toEqual([])
        await p.close()
      }
    }
  }, 120_000)
})
