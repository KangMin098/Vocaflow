// apps/web/src/app/(auth)/login/__tests__/login-submit-focus.test.tsx
// T-0468 — 로그인 제출 버튼이 disabled 로 키보드 초점을 body 로 떨어뜨리지 않는지(aria-disabled), 같은 프레임 이중 Enter 에도
//   signIn 이 1회뿐인지, 헤더 「회원가입」 링크가 44px · 초점 표시를 갖는지 잰다. 인증 흐름(signIn · 프로필 확인 · 오류 문구 · 이동)은 그대로다.
//   실제 LoginPage 를 esbuild 로 묶어 127.0.0.1 + Playwright chromium 에 마운트하고 실제 앱 CSS(T0468_CSS)를 입힌다.
//   대역: supabase.auth.signInWithPassword(호출 수 · 결과 계획 ok/error/reject/hold) · user_profiles(active) · router(기록) · next/link. 실제 Auth 없음.
//   T0468_BASE=1 이면 page.tsx 를 기준 커밋(e4c65896) 내용으로 바꿔 같은 반례가 실패하는 것을 본다(초점 BODY 를 남긴다).
//   T0468_SHOTS=<dir> 이면 PC 1280 · 1440 오류 상태(초점은 제출 버튼) 화면을 남긴다.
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
const BASE = process.env.T0468_BASE === '1'
const PAGE_FILE = path.join(web, 'src/app/(auth)/login/page.tsx')
const CSS = process.env.T0468_CSS
const SHOTS = process.env.T0468_SHOTS

const SUPABASE_DOUBLE = `
const plan = new URLSearchParams(location.search).get('plan') || 'ok'
globalThis.__signIn = 0
globalThis.__held = []
globalThis.__release = () => { const q = globalThis.__held; globalThis.__held = []; q.forEach((f) => f()) }
const client = {
  auth: {
    signInWithPassword: async (c) => {
      globalThis.__signIn++
      globalThis.__lastEmail = c && c.email
      globalThis.__lastPasswordMatches = !!c && c.password === 'abcd1234'
      if (plan === 'reject') throw new Error('Failed to fetch')
      if (plan === 'error') return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } }
      if (plan === 'hold') await new Promise((r) => globalThis.__held.push(r))
      return { data: { user: { id: 'u1' }, session: {} }, error: null }
    },
    signOut: async () => ({ error: null }),
    // T-0513 — 확인된 세션만 공유 클라이언트에 싣는다(setSession)
    setSession: async () => ({ data: { session: { user: { id: 'u1' } }, user: { id: 'u1' } }, error: null }),
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  from: () => ({ select() { return this }, eq() { return this }, maybeSingle: async () => ({ data: { status: 'active' }, error: null }) }),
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
createRoot(document.getElementById('root')).render(<div style={{ maxWidth: 440, margin: '40px auto' }}><LoginPage /></div>)
`
const BASE_SWAP = {
  name: 'base-swap',
  setup(b: { onLoad: (o: { filter: RegExp }, f: (a: { path: string }) => unknown) => void }) {
    const src = execFileSync('git', ['show', 'e4c65896:apps/web/src/app/(auth)/login/page.tsx'], { cwd: web, encoding: 'utf8' })
    b.onLoad({ filter: /[\\/]\(auth\)[\\/]login[\\/]page\.tsx$/ }, () => ({ contents: src, loader: 'tsx', resolveDir: path.dirname(PAGE_FILE) }))
  },
}

let browser: Browser
let server: http.Server
let url = ''
const measured: Record<string, unknown> = {}

beforeAll(async () => {
  if (!CSS) throw new Error('T0468_CSS (실제 앱 CSS) 가 필요하다 — 크기 · 초점 표시는 CSS 없이 잴 수 없다')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0468-'))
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
    // node_modules 가 없는 격리 worktree 에서는 NODE_PATH(설치된 main 의존성, 읽기 전용)로 찾는다
    nodePaths: [path.join(web, 'node_modules'), ...(process.env.NODE_PATH?.split(path.delimiter).filter(Boolean) ?? [])],
    loader: { '.css': 'empty', '.png': 'empty', '.svg': 'empty', '.webp': 'empty' },
    plugins: BASE ? [BASE_SWAP] : [],
    alias: {
      '@/lib/supabase/client': path.join(dir, 'supabase.ts'),
      // T-0513 — 로그인 · 상태 확인은 시도 전용 클라이언트(@supabase/supabase-js)에서 한다 — 같은 계획 대역으로 받는다
      '@supabase/supabase-js': path.join(dir, 'supabase.ts'),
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

type Plan = 'ok' | 'error' | 'reject' | 'hold'
async function open(plan: Plan, width = 1280): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(`${url}?next=%2Fjoin%2FABC234&plan=${plan}`)
  await page.waitForSelector('form button[type="submit"]', { timeout: 15_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  await page.fill('input[type="email"]', 'learner@example.com')
  await page.fill('input[autocomplete="current-password"]', 'abcd1234')
  return { page, errors }
}
const submit = (p: Page) => p.locator('form button[type="submit"]')
const signIns = (p: Page) => p.evaluate(() => (globalThis as unknown as { __signIn: number }).__signIn)
const nav = (p: Page) => p.evaluate(() => (globalThis as unknown as { __nav: unknown[][] }).__nav)
const focusState = (p: Page) =>
  p.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, type: el.getAttribute('type'), text: (el.textContent ?? '').trim(), h: r.height, w: r.width, outline: `${cs.outlineStyle} ${cs.outlineWidth}` }
  })
async function until(f: () => Promise<boolean>) {
  for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)) }
}
/** Tab 으로 제출 버튼까지 — 키보드 사용자의 실제 경로 */
async function tabToSubmit(p: Page) {
  await p.locator('input[autocomplete="current-password"]').focus()
  for (let i = 0; i < 6; i++) {
    await p.keyboard.press('Tab')
    const f = await focusState(p)
    if (f.tag === 'BUTTON' && f.type === 'submit') return
  }
  throw new Error('Tab 으로 로그인 버튼에 닿지 못했다')
}

describe('로그인 제출 초점 · 중복 제출 · 회원가입 링크(마운트 · chromium · 실제 CSS)', () => {
  for (const plan of ['error', 'reject'] as const) {
    it(`${plan} → 버튼에서 Enter 후 오류 배너가 떠도 초점은 제출 버튼(body 아님) · 초점 표시 · signIn 1회`, async () => {
      const { page: p, errors } = await open(plan)
      await tabToSubmit(p)
      await p.keyboard.press('Enter')
      await until(async () => (await p.locator('[role="alert"]').count()) > 0)
      await p.waitForTimeout(200)
      const f = await focusState(p)
      measured[`${plan}:focus-after-error`] = f
      expect(await p.locator('[role="alert"]').count()).toBeGreaterThan(0)
      expect(f.tag).toBe('BUTTON')
      expect(f.type).toBe('submit')
      expect(f.outline.startsWith('none')).toBe(false)
      expect(await signIns(p)).toBe(1)
      expect(await nav(p)).toEqual([])
      expect(errors).toEqual([])
      await p.close()
    }, 60_000)
  }

  it('hold → 버튼 Enter 두 번 + 비밀번호 칸 Enter 에도 signIn 정확히 1회 · 진행 중 aria-disabled=true, 끝나면 해제 · 이동 1회', async () => {
    const { page: p } = await open('hold')
    await tabToSubmit(p)
    await p.keyboard.press('Enter')
    await p.keyboard.press('Enter')
    await p.locator('input[autocomplete="current-password"]').press('Enter')
    await p.waitForTimeout(200)
    expect(await signIns(p)).toBe(1)
    expect(await submit(p).getAttribute('aria-disabled')).toBe('true')
    await p.evaluate(() => (globalThis as unknown as { __release: () => void }).__release())
    await until(async () => (await nav(p)).length > 0)
    expect(await signIns(p)).toBe(1)
    expect((await nav(p)).filter((x) => x[0] === 'replace')).toEqual([['replace', '/join/ABC234']])
    await until(async () => (await submit(p).getAttribute('aria-disabled')) === null)
    expect(await submit(p).getAttribute('aria-disabled')).toBeNull()
    await p.close()
  }, 60_000)

  it('헤더 「회원가입」 링크 — 44px · Tab 초점 표시 · href 는 복귀 경로를 싣는다', async () => {
    const { page: p } = await open('ok')
    const link = p.locator('a', { hasText: '회원가입' }).first()
    await link.focus()
    await p.keyboard.press('Shift+Tab')
    await p.keyboard.press('Tab')
    const f = await focusState(p)
    measured['signup-link'] = f
    expect(f.tag).toBe('A')
    expect(f.text).toBe('회원가입')
    expect(f.h).toBeGreaterThanOrEqual(44)
    expect(f.outline.startsWith('none')).toBe(false)
    expect(await link.getAttribute('href')).toContain('/signup')
    expect(await link.getAttribute('href')).toContain('join')
    await p.close()
  }, 60_000)

  it('기존 — 빈 제출은 FormField 오류 · signIn 0', async () => {
    const { page: p } = await open('ok')
    await p.fill('input[type="email"]', '')
    await p.fill('input[autocomplete="current-password"]', '')
    await submit(p).click()
    await until(async () => (await p.locator('p[role="alert"]').count()) >= 2)
    expect(await p.locator('p[role="alert"]', { hasText: '이메일을 입력해주세요' }).count()).toBe(1)
    expect(await p.locator('p[role="alert"]', { hasText: '비밀번호를 입력해주세요' }).count()).toBe(1)
    expect(await signIns(p)).toBe(0)
    await p.close()
  }, 60_000)

  // 하이드레이션 전에 친 글자 · 자동 완성 — DOM 값은 있는데 React onChange 가 오지 않아 state 가 비어 있는 경우
  const setDomOnly = (p: Page, email: string, password: string) =>
    p.evaluate(([e, pw]) => {
      const em = document.querySelector('input[type="email"]') as HTMLInputElement
      const ps = document.querySelector('input[autocomplete="current-password"]') as HTMLInputElement
      em.value = e
      ps.value = pw
    }, [email, password])
  async function openEmpty(plan: Plan): Promise<Page> {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
    await page.goto(`${url}?next=%2Fjoin%2FABC234&plan=${plan}`)
    await page.waitForSelector('form button[type="submit"]', { timeout: 15_000 })
    return page
  }

  it('DOM 에만 있는 입력(onChange 없음)도 제출 순간 값으로 1회 시도 · 오류 없음 · 이동', async () => {
    const p = await openEmpty('ok')
    await setDomOnly(p, 'learner@example.com', 'abcd1234')
    await submit(p).click()
    await until(async () => (await signIns(p)) > 0)
    expect(await signIns(p)).toBe(1)
    expect(await p.evaluate(() => (globalThis as unknown as { __lastEmail: string }).__lastEmail)).toBe('learner@example.com')
    expect(await p.evaluate(() => (globalThis as unknown as { __lastPasswordMatches: boolean }).__lastPasswordMatches)).toBe(true)
    expect(await p.locator('p[role="alert"]').count()).toBe(0)
    await until(async () => (await nav(p)).length > 0)
    expect((await nav(p)).filter((x) => x[0] === 'replace')).toEqual([['replace', '/join/ABC234']])
    await p.close()
  }, 60_000)

  it('DOM 에만 있는 잘못된 이메일 — 타이핑과 같이 막힌다 · signIn 0 · 이동 없음 · 입력 보존', async () => {
    const p = await openEmpty('ok')
    await setDomOnly(p, 'not-an-email', 'abcd1234')
    await submit(p).click()
    await p.waitForTimeout(300)
    expect(await signIns(p)).toBe(0)
    expect(await nav(p)).toEqual([])
    expect(await p.inputValue('input[type="email"]')).toBe('not-an-email')
    await p.close()
  }, 60_000)

  it('DOM 에만 있는 이메일 + 빈 비밀번호 — 비밀번호 오류 · signIn 0 · 이메일 state 맞춤', async () => {
    const p = await openEmpty('ok')
    await setDomOnly(p, 'learner@example.com', '')
    await p.evaluate(() => { (document.querySelector('form') as HTMLFormElement).noValidate = true })
    await submit(p).click()
    await until(async () => (await p.locator('p[role="alert"]').count()) > 0)
    expect(await p.locator('p[role="alert"]', { hasText: '비밀번호를 입력해주세요' }).count()).toBe(1)
    expect(await p.locator('p[role="alert"]', { hasText: '이메일을 입력해주세요' }).count()).toBe(0)
    expect(await p.inputValue('input[type="email"]')).toBe('learner@example.com')
    expect(await signIns(p)).toBe(0)
    await p.close()
  }, 60_000)

  it('하이드레이션 전 기본 제출 계약 — form method=post(GET 이면 자격 증명이 주소에 실린다) · 칸 이름 email/password', async () => {
    const p = await openEmpty('ok')
    const c = await p.evaluate(() => {
      const f = document.querySelector('form') as HTMLFormElement
      return { attr: f.getAttribute('method'), method: f.method, names: [...f.elements].map((e) => (e as HTMLInputElement).name).filter(Boolean) }
    })
    expect(c.attr).toBe('post')
    expect(c.method).toBe('post')
    expect(c.names).toEqual(['email', 'password'])
    expect(await submit(p).getAttribute('disabled')).toBeNull()
    await p.close()
  }, 60_000)

  it('제출 값이 정본 — state 에 값이 있어도 칸이 비활성(FormData 에 없음)이면 빈 값으로 검증 · signIn 0', async () => {
    const { page: p } = await open('ok')
    await p.evaluate(() => {
      const f = document.querySelector('form') as HTMLFormElement
      f.noValidate = true
      ;(document.querySelector('input[type="email"]') as HTMLInputElement).disabled = true
    })
    await submit(p).click()
    await until(async () => (await p.locator('p[role="alert"]').count()) > 0)
    expect(await p.locator('p[role="alert"]', { hasText: '이메일을 입력해주세요' }).count()).toBe(1)
    expect(await signIns(p)).toBe(0)
    expect(await nav(p)).toEqual([])
    await p.close()
  }, 60_000)

  it.runIf(!!SHOTS)('PC 1280 · 1440 — 오류 상태, 초점은 제출 버튼', async () => {
    for (const w of [1280, 1440]) {
      const { page: p, errors } = await open('error', w)
      await tabToSubmit(p)
      await p.keyboard.press('Enter')
      await until(async () => (await p.locator('[role="alert"]').count()) > 0)
      await p.waitForTimeout(200)
      const ov = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
      expect(ov.doc).toBeLessThanOrEqual(ov.vw)
      await p.screenshot({ path: path.join(SHOTS!, `pc-${w}-login-error-focus.png`), fullPage: true })
      expect(errors).toEqual([])
      await p.close()
    }
  }, 120_000)
})
