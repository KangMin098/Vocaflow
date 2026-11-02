// apps/web/src/app/(auth)/login/__tests__/login-status-read-failure.test.tsx
// T-0513 — 로그인 직후 계정 상태(user_profiles.status) 조회가 실패하면(오류 · 예외) 들여보내지 않는다:
//   signOut 1회 · 「계정 상태를 지금 확인하지 못했어요. 잠시 뒤 다시 로그인해 주세요.」 · 이동 없음 · 정지 · 해지 문구는 쓰지 않는다.
//   대조: active 는 기존대로 이동 · suspended · deleted 는 기존 문구.
//   실제 LoginPage 를 esbuild 로 묶어 127.0.0.1 + Playwright chromium 에 마운트하고 실제 앱 CSS(T0513_CSS)를 입힌다.
//   대역: supabase(signIn 성공 · status 조회 계획 · signOut 횟수) · router(기록) · next/link. 실제 Auth · DB 없음.
//   T0513_BASE=<commit> 이면 page.tsx 를 그 커밋 내용으로 바꿔 같은 반례가 실패하는 것을 본다.
//   T0513_SHOTS=<dir> 이면 PC 1280 · 1440 상태 확인 실패 화면을 남긴다.
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DELETED_MESSAGE, SUSPENDED_MESSAGE } from '@/lib/auth/errors'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }
const BASE = process.env.T0513_BASE
const PAGE_FILE = path.join(web, 'src/app/(auth)/login/page.tsx')
const CSS = process.env.T0513_CSS
const SHOTS = process.env.T0513_SHOTS

const UNVERIFIED = '계정 상태를 지금 확인하지 못했어요. 잠시 뒤 다시 로그인해 주세요.'

const SUPABASE_DOUBLE = `
const status = new URLSearchParams(location.search).get('status') || 'active'
globalThis.__signIn = 0
globalThis.__signOut = 0
globalThis.__statusReads = 0
// 브라우저 세션의 지금 주인(공유 저장소 흉내) · 인증 사건 구독자 — 다른 탭 로그인은 __current 를 바꾸고 SIGNED_IN 을 알린다
globalThis.__current = null
const listeners = new Set()
globalThis.__emit = (event) => { for (const l of [...listeners]) l(event, globalThis.__current ? { user: { id: globalThis.__current } } : null) }
globalThis.__otherTabSignIn = (id) => { globalThis.__current = id; globalThis.__emit('SIGNED_IN') }
globalThis.__heldStatus = null
globalThis.__releaseStatus = () => { const f = globalThis.__heldStatus; globalThis.__heldStatus = null; if (f) f() }
const client = {
  auth: {
    signInWithPassword: async () => { globalThis.__signIn++; globalThis.__current = 'u1'; globalThis.__emit('SIGNED_IN'); return { data: { user: { id: 'u1' }, session: {} }, error: null } },
    signOut: async () => { globalThis.__signOut++; globalThis.__signedOutWho = globalThis.__current; globalThis.__current = null; globalThis.__emit('SIGNED_OUT'); return { error: null } },
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: globalThis.__current ? { user: { id: globalThis.__current } } : null }, error: null }),
    onAuthStateChange: (cb) => { listeners.add(cb); return { data: { subscription: { unsubscribe() { listeners.delete(cb) } } } } },
  },
  from: () => ({
    select() { return this }, eq() { return this },
    maybeSingle: async () => {
      globalThis.__statusReads++
      if (status === 'hold-error') {
        await new Promise((r) => { globalThis.__heldStatus = r })
        return { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } }
      }
      if (status === 'throw') throw new Error('Failed to fetch')
      if (status === 'error') return { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } }
      return { data: { status }, error: null }
    },
  }),
}
export function createClient() { return client }
`
const NAV_DOUBLE = `
globalThis.__nav = []
const router = { push(h) { globalThis.__nav.push(['push', h]) }, replace(h) { globalThis.__nav.push(['replace', h]) }, refresh() { globalThis.__nav.push(['refresh']) }, prefetch() {}, back() {} }
export const useRouter = () => router
export const usePathname = () => '/login'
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
import LoginPage from '@/app/(auth)/login/page'
const root = createRoot(document.getElementById('root'))
root.render(<div style={{ maxWidth: 440, margin: '40px auto' }}><LoginPage /></div>)
globalThis.__unmount = () => root.unmount()
`
const baseSwap = (commit: string) => ({
  name: 'base-swap',
  setup(b: { onLoad: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void }) {
    const src = execFileSync('git', ['show', `${commit}:apps/web/src/app/(auth)/login/page.tsx`], { cwd: web, encoding: 'utf8' })
    b.onLoad({ filter: /[\\/]\(auth\)[\\/]login[\\/]page\.tsx$/ }, () => ({ contents: src, loader: 'tsx', resolveDir: path.dirname(PAGE_FILE) }))
  },
})

let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  if (!CSS) throw new Error('T0513_CSS (실제 앱 CSS) 가 필요하다')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0513-'))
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
    plugins: BASE ? [baseSwap(BASE)] : [],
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
  await browser?.close()
  server?.close()
})

type Status = 'active' | 'suspended' | 'deleted' | 'error' | 'throw' | 'hold-error'
async function signInWith(status: Status, width = 1280, waitForResult = true): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(`${url}?next=%2Fhub&status=${status}`)
  await page.waitForSelector('form button[type="submit"]', { timeout: 15_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  await page.fill('input[type="email"]', 'learner@example.com')
  await page.fill('input[autocomplete="current-password"]', 'abcd1234')
  await page.locator('input[autocomplete="current-password"]').press('Enter')
  if (!waitForResult) {
    for (let i = 0; i < 100; i++) {
      if (await page.evaluate(() => (globalThis as unknown as { __statusReads: number }).__statusReads > 0)) break
      await new Promise((r) => setTimeout(r, 50))
    }
    return { page, errors }
  }
  for (let i = 0; i < 100; i++) {
    const done = await page.evaluate(() => {
      const g = globalThis as unknown as { __nav: unknown[]; __statusReads: number }
      return g.__nav.length > 0 || document.querySelector('[data-testid="auth-error"]') !== null
    })
    if (done) break
    await new Promise((r) => setTimeout(r, 50))
  }
  await page.waitForTimeout(100)
  return { page, errors }
}
const counts = (p: Page) =>
  p.evaluate(() => {
    const g = globalThis as unknown as { __signIn: number; __signOut: number; __statusReads: number; __nav: unknown[][] }
    return { signIn: g.__signIn, signOut: g.__signOut, statusReads: g.__statusReads, nav: g.__nav }
  })
const banner = async (p: Page) => ((await p.locator('[data-testid="auth-error"]').count()) ? (await p.locator('[data-testid="auth-error"]').textContent())!.trim() : null)

describe('로그인 — 계정 상태 조회 실패는 들여보내지 않는다(마운트 · chromium · 실제 CSS)', () => {
  for (const status of ['error', 'throw'] as const) {
    it(`상태 조회 ${status} → 이동 없음 · signOut 1회 · 「확인하지 못했어요」 문구(정지 · 해지 문구 아님)`, async () => {
      const { page: p, errors } = await signInWith(status)
      const c = await counts(p)
      expect(c.signIn).toBe(1)
      expect(c.statusReads).toBe(1)
      expect(c.nav).toEqual([])
      expect(c.signOut).toBe(1)
      const text = await banner(p)
      expect(text).toBe(UNVERIFIED)
      expect(text).not.toMatch(/정지|해지|탈퇴/)
      expect(errors).toEqual([])
      if (SHOTS && status === 'error') {
        for (const w of [1280, 1440]) {
          await p.setViewportSize({ width: w, height: 900 })
          await p.waitForTimeout(50)
          // 키보드: 배너 뒤에도 제출 버튼에 Tab 으로 닿고 초점 표시가 보인다 · 넘침 없음
          await p.locator('input[autocomplete="current-password"]').focus()
          await p.keyboard.press('Tab')
          let onSubmit = false
          for (let i = 0; i < 4 && !onSubmit; i++) {
            onSubmit = await p.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('type') === 'submit')
            if (!onSubmit) await p.keyboard.press('Tab')
          }
          expect(onSubmit).toBe(true)
          const f = await p.evaluate(() => { const el = document.activeElement as HTMLElement; const cs = getComputedStyle(el); return { h: el.getBoundingClientRect().height, outline: cs.outlineStyle, shadow: cs.boxShadow } })
          expect(f.h).toBeGreaterThanOrEqual(44)
          expect(`${f.outline}|${f.shadow}`).not.toBe('none|none')
          const ov = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
          expect(ov.doc).toBeLessThanOrEqual(ov.vw)
          await p.screenshot({ path: path.join(SHOTS, `pc-${w}-login-status-unverified.png`), fullPage: true })
        }
      }
      await p.close()
    }, 60_000)
  }

  it('F01 — A 의 상태 조회가 걸린 사이 다른 탭에서 B 로그인 → A 의 늦은 실패는 B 를 내보내지 않는다 · 문구 · 이동 없음', async () => {
    const { page: p, errors } = await signInWith('hold-error', 1280, false)
    await p.evaluate(() => (globalThis as unknown as { __otherTabSignIn: (id: string) => void }).__otherTabSignIn('uB'))
    await p.evaluate(() => (globalThis as unknown as { __releaseStatus: () => void }).__releaseStatus())
    await p.waitForTimeout(300)
    const c = await counts(p)
    expect(c.statusReads).toBe(1)
    expect(c.signOut).toBe(0)
    expect(await p.evaluate(() => (globalThis as unknown as { __current: string | null }).__current)).toBe('uB')
    expect(c.nav).toEqual([])
    expect(await banner(p)).toBeNull()
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  it('F01 — 상태 조회가 걸린 사이 화면이 내려가면(언마운트) 늦은 실패는 아무것도 하지 않는다(signOut 0 · 이동 0)', async () => {
    const { page: p, errors } = await signInWith('hold-error', 1280, false)
    await p.evaluate(() => (globalThis as unknown as { __unmount: () => void }).__unmount())
    await p.evaluate(() => (globalThis as unknown as { __releaseStatus: () => void }).__releaseStatus())
    await p.waitForTimeout(300)
    const c = await counts(p)
    expect(c.signOut).toBe(0)
    expect(c.nav).toEqual([])
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  it('F01 대조 — 걸린 조회가 지금 A 그대로 실패하면 기존처럼 닫힌다(signOut 1 · 문구 · 이동 없음)', async () => {
    const { page: p } = await signInWith('hold-error', 1280, false)
    await p.evaluate(() => (globalThis as unknown as { __releaseStatus: () => void }).__releaseStatus())
    for (let i = 0; i < 60 && (await banner(p)) === null; i++) await p.waitForTimeout(50)
    const c = await counts(p)
    expect(c.signOut).toBe(1)
    expect(await p.evaluate(() => (globalThis as unknown as { __signedOutWho: string | null }).__signedOutWho)).toBe('u1')
    expect(c.nav).toEqual([])
    expect(await banner(p)).toBe(UNVERIFIED)
    await p.close()
  }, 60_000)

  it('대조: active → 기존대로 복귀 경로로 replace · signOut 0 · 배너 없음', async () => {
    const { page: p } = await signInWith('active')
    const c = await counts(p)
    expect(c.nav.filter((x) => x[0] === 'replace')).toEqual([['replace', '/hub']])
    expect(c.signOut).toBe(0)
    expect(await banner(p)).toBeNull()
    await p.close()
  }, 60_000)

  for (const status of ['suspended', 'deleted'] as const) {
    it(`대조: ${status} → 기존 문구 · signOut 1회 · 이동 없음 · 「확인하지 못했어요」 아님`, async () => {
      const { page: p } = await signInWith(status)
      const c = await counts(p)
      expect(c.nav).toEqual([])
      expect(c.signOut).toBe(1)
      const text = await banner(p)
      expect(text).toBe(status === 'deleted' ? DELETED_MESSAGE : SUSPENDED_MESSAGE)
      expect(text).not.toBe(UNVERIFIED)
      await p.close()
    }, 60_000)
  }
})
