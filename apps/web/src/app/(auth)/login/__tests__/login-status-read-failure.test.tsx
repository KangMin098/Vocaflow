// apps/web/src/app/(auth)/login/__tests__/login-status-read-failure.test.tsx
// T-0513 — 로그인 직후 계정 상태 확인이 끝나기 전에는 공유 브라우저 세션을 바꾸지 않는다(2026-11-03 계약 변경).
//   로그인 · 상태 조회는 시도 전용 클라이언트(persistSession=false)에서 하고, 확인된 세션만 기존 공유 클라이언트(setSession)로 싣는다.
//   실패 · 차단 · 낡은 시도는 공유 세션(다른 탭의 B 포함)을 건드리지 않고, 공유 signOut 을 부르지 않는다.
//
// **실제 설치된 SDK**(@supabase/supabase-js · auth-js 2.104.1)를 공유 · 시도 클라이언트 모두에 쓴다. 공유 클라이언트는 기억 저장소(탭 공유
//   저장소 흉내 · 다른 탭이 B 를 쓸 수 있다)와 같은 storageKey 의 BroadcastChannel 을 갖는다. 네트워크는 페이지 안의 fetch 대역이 받는다
//   (합성 토큰 · 실제 Auth · DB 없음 · 외부 요청 0). 실제 LoginPage 를 esbuild 로 묶어 chromium 에 마운트하고 실제 앱 CSS(T0513_CSS)를 입힌다.
//   T0513_BASE=<commit> 이면 page.tsx 를 그 커밋 내용으로 바꿔 같은 반례가 실패하는 것을 본다.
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

const UNVERIFIED = '계정 상태를 지금 확인하지 못했어요. 잠시 뒤 다시 로그인해 주세요.'
const SB_URL = 'http://synthetic.invalid'
const STORAGE_KEY = 'sb-synthetic-auth-token'

// 페이지보다 먼저 실행된다 — fetch 대역 · 합성 세션 · 공유 저장소 · 기록
const SETUP = `
const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\\+/g, '-').replace(/\\//g, '_')
const jwt = (sub) => b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub, exp: 4102444800, aud: 'authenticated', role: 'authenticated', session_id: 'sess-' + sub }) + '.SYNTHETICSIG'
const user = (id) => ({ id, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' })
globalThis.__session = (id) => ({ access_token: jwt(id), refresh_token: 'SYNTHETIC_REFRESH_' + id, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: user(id) })
globalThis.__sharedStore = new Map()
globalThis.__reqs = []
globalThis.__held = null
globalThis.__release = () => { const f = globalThis.__held; globalThis.__held = null; if (f) f() }
const plan = new URLSearchParams(location.search).get('status') || 'active'
const seedB = new URLSearchParams(location.search).get('seedB') === '1'
if (seedB) globalThis.__sharedStore.set('${STORAGE_KEY}', JSON.stringify(globalThis.__session('uB')))
const ownerOf = (auth) => { try { return JSON.parse(atob(auth.split(' ')[1].split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub } catch { return null } }
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } })
const realFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  if (url.origin !== '${SB_URL}') return realFetch(input, init)
  const auth = new Headers(init && init.headers).get('authorization') || ''
  const rec = { path: url.pathname + (url.pathname.endsWith('/logout') ? url.search : ''), owner: ownerOf(auth) }
  globalThis.__reqs.push(rec)
  if (url.pathname === '/auth/v1/token') return json(globalThis.__session('u1'))
  if (url.pathname === '/auth/v1/user') return json(user(rec.owner))
  if (url.pathname === '/auth/v1/logout') return new Response(null, { status: 204 })
  if (url.pathname === '/rest/v1/user_profiles') {
    if (plan.startsWith('hold')) await new Promise((r) => { globalThis.__held = r })
    if (plan === 'throw' || plan === 'hold-throw') throw new TypeError('Failed to fetch')
    if (plan === 'error' || plan === 'hold-error') return json({ message: 'canceling statement due to statement timeout', code: '57014' }, 500)
    return json([{ status: plan === 'hold-active' ? 'active' : plan }])
  }
  return json({ message: 'unexpected' }, 404)
}
`
// 공유 브라우저 클라이언트 — 실제 supabase-js · 탭 공유 저장소 흉내(기억) · 같은 storageKey(BroadcastChannel 도 이 키)
const SHARED_CLIENT = `
import { createClient as create } from '@supabase/supabase-js'
let shared = null
const storage = { getItem: (k) => globalThis.__sharedStore.get(k) ?? null, setItem: (k, v) => { globalThis.__sharedStore.set(k, v) }, removeItem: (k) => { globalThis.__sharedStore.delete(k) } }
export function createClient() {
  if (!shared) shared = create('${SB_URL}', 'synthetic-anon', { auth: { storageKey: '${STORAGE_KEY}', storage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } })
  return shared
}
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
import './setup'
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
  fs.writeFileSync(path.join(dir, 'setup.ts'), SETUP)
  fs.writeFileSync(path.join(dir, 'shared-client.ts'), SHARED_CLIENT)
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
    define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': `"${SB_URL}"`, 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"synthetic-anon"' },
    // node_modules 가 없는 격리 worktree 에서는 NODE_PATH(설치된 main 의존성, 읽기 전용)로 찾는다
    nodePaths: [path.join(web, 'node_modules'), ...(process.env.NODE_PATH?.split(path.delimiter).filter(Boolean) ?? [])],
    loader: { '.css': 'empty', '.png': 'empty', '.svg': 'empty', '.webp': 'empty' },
    plugins: BASE ? [baseSwap(BASE)] : [],
    alias: {
      '@/lib/supabase/client': path.join(dir, 'shared-client.ts'),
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

type Status = 'active' | 'suspended' | 'deleted' | 'error' | 'throw' | 'hold-error' | 'hold-active'
async function submit(status: Status, opts: { seedB?: boolean; wait?: boolean } = {}): Promise<{ page: Page; errors: string[]; external: string[] }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors: string[] = []
  const external: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : (external.push(r.request().url()), r.abort())))
  await page.goto(`${url}?next=%2Fhub&status=${status}${opts.seedB ? '&seedB=1' : ''}`)
  await page.waitForSelector('form button[type="submit"]', { timeout: 15_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  await page.fill('input[type="email"]', 'learner@example.com')
  await page.fill('input[autocomplete="current-password"]', 'abcd1234')
  await page.locator('input[autocomplete="current-password"]').press('Enter')
  if (opts.wait === false) {
    for (let i = 0; i < 100 && !(await page.evaluate(() => (globalThis as unknown as { __held: unknown }).__held)); i++) await page.waitForTimeout(30)
    return { page, errors, external }
  }
  // 네트워크 예외면 설치된 postgrest-js 가 GET 을 스스로 몇 번 다시 보낸다(기존 동작 · 이 화면이 더한 재시도 아님) — 넉넉히 기다린다
  for (let i = 0; i < 400; i++) {
    const done = await page.evaluate(() => (globalThis as unknown as { __nav: unknown[] }).__nav.length > 0 || !!document.querySelector('[data-testid="auth-error"]'))
    if (done) break
    await page.waitForTimeout(50)
  }
  await page.waitForTimeout(150)
  return { page, errors, external }
}
type Req = { path: string; owner: string | null }
const state = (p: Page) =>
  p.evaluate((key) => {
    const g = globalThis as unknown as { __sharedStore: Map<string, string>; __reqs: Req[]; __nav: unknown[][] }
    const raw = g.__sharedStore.get(key)
    return { sharedOwner: raw ? (JSON.parse(raw) as { user: { id: string } }).user.id : null, reqs: g.__reqs, nav: g.__nav }
  }, STORAGE_KEY)
const banner = async (p: Page) => ((await p.locator('[data-testid="auth-error"]').count()) ? (await p.locator('[data-testid="auth-error"]').textContent())!.trim() : null)
const release = (p: Page) => p.evaluate(() => (globalThis as unknown as { __release: () => void }).__release())
/** 공유 세션에 닿은 요청 — B 토큰 사용 · 공유 로그아웃 */
const touchedB = (reqs: Req[]) => reqs.filter((r) => r.owner === 'uB')

describe('로그인 — 확인 전에는 공유 세션을 바꾸지 않는다(실제 SDK · chromium · 실제 CSS)', () => {
  for (const status of ['error', 'throw'] as const) {
    it(`상태 조회 ${status} → 공유 세션 그대로(비어 있음) · 공유 signOut 없음 · 「확인하지 못했어요」 · 이동 없음`, async () => {
      const { page: p, errors, external } = await submit(status)
      const s = await state(p)
        expect(s.sharedOwner).toBeNull()
      expect(s.nav).toEqual([])
      expect(await banner(p)).toBe(UNVERIFIED)
      // 시도 전용 정리: 시도 토큰(u1)으로 /logout?scope=local 한 번 — 공유 세션 · 다른 계정 토큰 없음
      expect(s.reqs.filter((r) => r.path.startsWith('/auth/v1/logout'))).toEqual([{ path: '/auth/v1/logout?scope=local', owner: 'u1' }])
      expect(s.reqs.some((r) => r.path === '/auth/v1/user')).toBe(false)
      expect(errors).toEqual([])
      expect(external).toEqual([])
      await p.close()
    }, 60_000)
  }

  it('SDK 경계(Root 반례) — 다른 탭의 B 가 공유 저장소에 있는 채 A 의 상태 조회가 실패 → B 저장 · B 토큰 · B 로그아웃 모두 그대로', async () => {
    const { page: p, errors } = await submit('hold-error', { seedB: true, wait: false })
    // 상태 조회가 걸린 사이에도 공유 저장소는 B 그대로다(시도는 공유 세션에 아무것도 쓰지 않았다)
    expect((await state(p)).sharedOwner).toBe('uB')
    await release(p)
    for (let i = 0; i < 60 && (await banner(p)) === null; i++) await p.waitForTimeout(50)
    const s = await state(p)
    expect(s.sharedOwner).toBe('uB')
    expect(touchedB(s.reqs)).toEqual([])
    expect(s.nav).toEqual([])
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  it('A→B: 상태 조회가 걸린 사이 다른 탭에서 B 로그인(BroadcastChannel SIGNED_IN) → 늦은 실패는 문구 · 이동 · 공유 변경 없음', async () => {
    const { page: p, errors } = await submit('hold-error', { wait: false })
    await p.evaluate((key) => {
      const g = globalThis as unknown as { __sharedStore: Map<string, string>; __session: (id: string) => unknown }
      const s = g.__session('uB')
      g.__sharedStore.set(key, JSON.stringify(s))
      new BroadcastChannel(key).postMessage({ event: 'SIGNED_IN', session: s })
    }, STORAGE_KEY)
    await p.waitForTimeout(100)
    await release(p)
    await p.waitForTimeout(400)
    const s = await state(p)
    expect(s.sharedOwner).toBe('uB')
    expect(touchedB(s.reqs)).toEqual([])
    expect(s.nav).toEqual([])
    expect(await banner(p)).toBeNull()
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  it('언마운트: 상태 조회가 걸린 사이 화면이 내려가면 늦은 결과는 공유 세션 · 이동을 바꾸지 않는다', async () => {
    const { page: p, errors } = await submit('hold-active', { wait: false })
    await p.evaluate(() => (globalThis as unknown as { __unmount: () => void }).__unmount())
    await release(p)
    await p.waitForTimeout(400)
    const s = await state(p)
    expect(s.sharedOwner).toBeNull()
    expect(s.nav).toEqual([])
    expect(s.reqs.some((r) => r.path === '/auth/v1/user')).toBe(false)
    expect(errors).toEqual([])
    await p.close()
  }, 60_000)

  it('성공(active): 상태 확인 뒤에만 공유 세션에 한 번 싣고(setSession → GET /auth/v1/user 1회) 복귀 경로로 이동', async () => {
    const { page: p, errors, external } = await submit('hold-active', { wait: false })
    // 상태 조회가 걸린 동안 공유 세션은 아직 비어 있다
    expect((await state(p)).sharedOwner).toBeNull()
    await release(p)
    for (let i = 0; i < 60 && (await state(p)).nav.length === 0; i++) await p.waitForTimeout(50)
    const s = await state(p)
    expect(s.sharedOwner).toBe('u1')
    expect(s.nav.filter((x) => x[0] === 'replace')).toEqual([['replace', '/hub']])
    const paths = s.reqs.map((r) => r.path)
    expect(paths).toEqual(['/auth/v1/token', '/rest/v1/user_profiles', '/auth/v1/user'])
    expect(s.reqs.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(false)
    expect(await banner(p)).toBeNull()
    expect(errors).toEqual([])
    expect(external).toEqual([])
    await p.close()
  }, 60_000)

  for (const status of ['suspended', 'deleted'] as const) {
    it(`차단(${status}): 기존 문구 · 공유 세션에 싣지 않음 · 이동 없음 · 다른 탭 B 그대로`, async () => {
      const { page: p } = await submit(status, { seedB: true })
      const s = await state(p)
      expect(await banner(p)).toBe(status === 'deleted' ? DELETED_MESSAGE : SUSPENDED_MESSAGE)
      expect(s.sharedOwner).toBe('uB')
      expect(touchedB(s.reqs)).toEqual([])
      expect(s.nav).toEqual([])
      await p.close()
    }, 60_000)
  }
})
