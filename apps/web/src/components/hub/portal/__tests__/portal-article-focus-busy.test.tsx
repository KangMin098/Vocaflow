// apps/web/src/components/hub/portal/__tests__/portal-article-focus-busy.test.tsx
// @vitest-environment node
// T-0512 — /hub 「새로 발행된 글」 행: 누른 뒤 요청 중에도 키보드 초점이 그 행에 남는다(disabled 가 초점을 body 로 떨어뜨렸다).
//   요청 중 반복 Enter 는 동작 1회(기존 inFlight). 거절 · { ok:false } 뒤 초점은 행 · 안내(role=alert). 성공 이동은 그대로.
// 실제 PortalArticles 를 실제 Chromium(실제 http://127.0.0.1)에 마운트한다 — 기준선(T-0493 완료 커밋 d5df879c 원문)과 현재 원문을 나란히.
// 대역: @/lib/articles/start-learning(호출 기록 · 테스트가 응답) · next/navigation · @/lib/analytics/client. 실제 Auth · DB 0, 외부 요청 0.
// PC 1280 · 1440 은 실제 앱 CSS(globals.css + tailwind.config.ts)로 찍는다.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import path, { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const REPO = resolve(WEB, '../..')
const REL = 'apps/web/src/components/hub/portal/PortalArticles.tsx'
const SRC = resolve(REPO, REL)
const BASE = 'd5df879c'
const OUT = resolve(REPO, 'output/claude-team/hub-portal-article-focus')
const SOURCES = { baseline: execFileSync('git', ['show', `${BASE}:${REL}`], { cwd: REPO, encoding: 'utf8' }), current: fs.readFileSync(SRC, 'utf8') }

const req = createRequire(resolve(WEB, 'package.json'))
const vitestRequire = createRequire(req.resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace?: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  '@/lib/articles/start-learning': `export function startArticleLearning(id) { return new Promise((resolve, reject) => { window.__calls.push({ id, resolve, reject }) }) }`,
  'next/navigation': `export function useRouter() { return { push: (u) => window.__nav.push(u), replace() {}, refresh() {}, prefetch() {}, back() {} } }`,
  '@/lib/analytics/client': `export function track() {}`,
}
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { PortalArticles } from '__src__'
window.__calls = []; window.__nav = []
const articles = [
  { id: 'a1', title: 'How Cities Learn to Breathe', cefr: 'B1', minutes: 4 },
  { id: 'a2', title: 'The Quiet Science of Sleep', cefr: 'B2', minutes: 6 },
]
const root = createRoot(document.getElementById('root'))
flushSync(() => root.render(createElement('main', { style: { maxWidth: '720px', margin: '40px auto', padding: '0 24px' } }, createElement(PortalArticles, { articles }))))
window.__ready = true`

function inlineImports(file: string, seen = new Set<string>()): string {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec: string) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
async function appCss(): Promise<string> {
  const postcss = req('postcss') as typeof import('postcss').default
  const tailwindcss = req('tailwindcss') as (o: { config: string }) => import('postcss').AcceptedPlugin
  const globals = resolve(WEB, 'src/app/globals.css')
  return (await postcss([tailwindcss({ config: resolve(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css
}
async function build(source: string, css: string): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(@\/lib\/articles\/start-learning|next\/navigation|@\/lib\/analytics\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onLoad({ filter: /portal[\\/]PortalArticles\.tsx$/ }, () => ({ contents: source, loader: 'tsx', resolveDir: path.dirname(SRC) }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

type Mode = 'baseline' | 'current'
let server: http.Server
let browser: Browser
let url = ''
let external = 0
const pageErrors: string[] = []
const pages: Record<string, string> = {}

beforeAll(async () => {
  const css = await appCss()
  pages['/baseline'] = await build(SOURCES.baseline, css)
  pages['/current'] = await build(SOURCES.current, css)
  server = http.createServer((q, s) => { const b = pages[q.url ?? '']; s.writeHead(b ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); s.end(b ?? '') })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
}, 180_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
  expect(pageErrors).toEqual([])
})

const tick = (p: Page, ms = 40) => p.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const calls = (p: Page) => p.evaluate(() => (window as unknown as { __calls: unknown[] }).__calls.length)
const active = (p: Page) => p.evaluate(() => {
  const el = document.activeElement as HTMLElement | null
  return { tag: el?.tagName ?? null, text: (el?.textContent ?? '').trim().slice(0, 40), busy: el?.getAttribute('aria-busy') ?? null, ariaDisabled: el?.getAttribute('aria-disabled') ?? null }
})
const respond = (p: Page, how: 'reject' | 'notok' | 'ok') => p.evaluate((h) => {
  const c = (window as unknown as { __calls: { resolve: (v: unknown) => void; reject: (e: unknown) => void }[] }).__calls[0]!
  if (h === 'reject') c.reject(new Error('network'))
  else if (h === 'notok') c.resolve({ ok: false, error: '지금은 이 글을 열 수 없어요.' })
  else c.resolve({ ok: true, textId: 't-1' })
}, how)

async function openFocused(mode: Mode, width = 1280): Promise<Page> {
  const p = await browser.newPage({ viewport: { width, height: 700 } })
  p.on('pageerror', (e) => pageErrors.push(String(e)))
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
  await p.goto(`${url}/${mode}`)
  await p.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
  await p.keyboard.press('Tab')
  expect((await active(p)).text).toContain('How Cities Learn')
  return p
}

describe('기준선(d5df879c) 반례', () => {
  it('Enter 뒤 요청 중 초점이 body 로 떨어진다', async () => {
    const p = await openFocused('baseline')
    await p.keyboard.press('Enter')
    await tick(p)
    expect((await active(p)).tag).toBe('BODY')
    expect(await calls(p)).toBe(1)
    await p.close()
  }, 60_000)
  it('거절 뒤 안내는 나오지만 초점은 행에 없다', async () => {
    const p = await openFocused('baseline')
    await p.keyboard.press('Enter')
    await tick(p)
    await respond(p, 'reject')
    await tick(p, 80)
    expect(await p.getByRole('alert').count()).toBe(1)
    expect((await active(p)).tag).toBe('BODY')
    await p.close()
  }, 60_000)
})

describe('수정 후', () => {
  it('Enter 뒤 요청 중: 초점은 그 행 · aria-busy/aria-disabled · Enter 두 번 더 눌러도 동작 1회', async () => {
    const p = await openFocused('current')
    await p.keyboard.press('Enter')
    await tick(p)
    const a = await active(p)
    expect([a.tag, a.busy, a.ariaDisabled]).toEqual(['BUTTON', 'true', 'true'])
    expect(a.text).toContain('How Cities Learn')
    await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.keyboard.press('Space')
    await tick(p)
    expect(await calls(p)).toBe(1)
    await p.close()
  }, 60_000)
  it.each(['reject', 'notok'] as const)('%s 뒤: 초점은 행 · 안내(role=alert) · 잠금 풀림 · 다시 누르면 새 요청 1회', async (how) => {
    const p = await openFocused('current')
    await p.keyboard.press('Enter')
    await tick(p)
    await respond(p, how)
    await tick(p, 80)
    expect(await p.getByRole('alert').count()).toBe(1)
    const a = await active(p)
    expect([a.tag, a.busy, a.ariaDisabled]).toEqual(['BUTTON', null, null])
    expect(a.text).toContain('How Cities Learn')
    await p.keyboard.press('Enter')
    await tick(p)
    expect(await calls(p)).toBe(2)
    await p.close()
  }, 60_000)
  it('성공은 그대로 이동 1회', async () => {
    const p = await openFocused('current')
    await p.keyboard.press('Enter')
    await tick(p)
    await respond(p, 'ok')
    await tick(p, 80)
    expect(await p.evaluate(() => (window as unknown as { __nav: string[] }).__nav)).toEqual(['/text/t-1?mode=read'])
    await p.close()
  }, 60_000)
})

describe('PC 1280 / 1440 — 실제 앱 CSS', () => {
  it.each([1280, 1440])('%i: 요청 중 · 거절 뒤 초점 고리 보임 · 행 44px 이상 · 넘침 없음', async (width) => {
    const p = await openFocused('current', width)
    await p.keyboard.press('Enter')
    await tick(p)
    const ring = () => p.evaluate(() => {
      const el = document.activeElement as HTMLElement
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect()
      return { ok: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !/rgba\([^)]*,\s*0\)$/.test(cs.outlineColor), h: r.height, cursor: cs.cursor }
    })
    const pending = await ring()
    expect(pending.ok).toBe(true)
    expect(pending.h).toBeGreaterThanOrEqual(44)
    expect(pending.cursor).toBe('progress')
    fs.mkdirSync(OUT, { recursive: true })
    const save = async (name: string) => {
      const f = resolve(OUT, `pc-current-${width}-${name}.png`)
      await p.screenshot({ path: f })
      fs.writeFileSync(`${f}.sha256`, createHash('sha256').update(fs.readFileSync(f)).digest('hex') + '\n')
    }
    await save('pending')
    await respond(p, 'reject')
    await tick(p, 80)
    expect((await ring()).ok).toBe(true)
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    await save('rejected')
    await p.close()
  }, 60_000)
})
