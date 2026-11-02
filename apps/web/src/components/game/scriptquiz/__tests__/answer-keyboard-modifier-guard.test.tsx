// apps/web/src/components/game/scriptquiz/__tests__/answer-keyboard-modifier-guard.test.tsx
// @vitest-environment node
// T-0487 — 답하기 전 조합 키(Ctrl/Cmd/Alt) · IME 조합 · 자동 반복 키는 답을 채점하지 않는다. 평범한 1~4 · O/X · 화살표는 그대로.
// 실제 ScriptQuiz 를 실제 Chromium(실제 http://127.0.0.1)에 마운트한다. 기준선(수정 전 main e4c65896 원문)과 현재 원문을 같은 하네스로
//   나란히 구워 반례가 기준선에서 실패함을 함께 보인다. 대역: supabase client · 채점 서버 액션(호출 수를 셈) · 추천 · next/navigation ·
//   next/link · 인증 원천. 실제 Auth · DB 0, 외부 요청 0. 화면 측정은 실제 앱 CSS(globals.css + tailwind.config.ts)로 PC 1280 · 1440.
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
const REL = 'apps/web/src/components/game/scriptquiz/ScriptQuiz.tsx'
const SRC = resolve(REPO, REL)
const GUARD = resolve(WEB, 'src/components/library/story/use-story-auth-guard.ts')
const BASE = 'e4c65896b'
const OUT = resolve(REPO, 'output/claude-team/scriptquiz-keyboard-modifiers')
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
  '@/lib/supabase/client': `export function createClient() {
  return { auth: { getUser: async () => ({ data: { user: { id: window.__uid } }, error: null }) }, from: () => ({ insert: async () => ({ error: null }) }) }
}`,
  '@/lib/scriptquiz/grade-actions': `export async function gradeScriptQuizAnswer(source, questionId, idx) { window.__grades.push(idx); return { ok: true, correct: idx === 0, correctIndex: 0, sourceSnippet: '' } }`,
  '@/lib/recommend/use-next-action': `export function useNextAction() { return null }`,
  'next/navigation': `export function useSearchParams() { return new URLSearchParams('') }
export function usePathname() { return '/scriptquiz/play' }
export function useRouter() { return { push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} } }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ScriptQuiz } from '__src__'
import { StoryAuthSourceContext } from '__guard__'
window.__grades = []; window.__uid = 'aaaaaaaa-0000-4000-8000-00000000000a'
const source = { subscribe() { return () => {} }, currentUserId: async () => window.__uid, testOnlyKnownUserId: () => window.__uid }
const root = createRoot(document.getElementById('root'))
flushSync(() => root.render(createElement(StoryAuthSourceContext.Provider, { value: source }, createElement(ScriptQuiz, { viewerId: window.__uid }))))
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
        b.onResolve({ filter: /^__guard__$/ }, () => ({ path: GUARD }))
        b.onResolve({ filter: /^(@\/lib\/supabase\/client|@\/lib\/scriptquiz\/grade-actions|@\/lib\/recommend\/use-next-action|next\/navigation|next\/link)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onLoad({ filter: /scriptquiz[\\/]ScriptQuiz\.tsx$/ }, () => ({ contents: source, loader: 'tsx', resolveDir: path.dirname(SRC) }))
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
const grades = (p: Page) => p.evaluate(() => (window as unknown as { __grades: number[] }).__grades.slice())

/** 시작해 첫 문항(답하기 전)까지. 원하는 유형(choice | truefalse)이 나올 때까지 평범한 1 로 넘긴다. */
async function openQuestion(mode: Mode, want: 'choice' | 'truefalse', width = 1280): Promise<Page> {
  const p = await browser.newPage({ viewport: { width, height: 900 } })
  p.on('pageerror', (e) => pageErrors.push(String(e)))
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
  await p.goto(`${url}/${mode}`)
  await p.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
  await tick(p)
  await p.getByRole('button', { name: /시작하기/ }).click()
  for (let i = 0; i < 6; i++) {
    await tick(p)
    const tf = (await p.locator('#root').innerText()).includes('O / X (← →)')
    if ((want === 'truefalse') === tf) {
      await p.evaluate(() => { (window as unknown as { __grades: number[] }).__grades.length = 0 })
      return p
    }
    await p.keyboard.press('1')
    await p.getByRole('button', { name: /다음 문항|결과 보기/ }).waitFor()
    await p.getByRole('button', { name: /다음 문항/ }).click()
  }
  throw new Error(`no ${want} question within 6 items`)
}

/** 같은 문항에 키 하나를 보내고 채점 호출 수를 센다 */
async function pressCount(mode: Mode, want: 'choice' | 'truefalse', send: (p: Page) => Promise<void>) {
  const p = await openQuestion(mode, want)
  await send(p)
  await tick(p, 80)
  const g = await grades(p)
  const answered = (await p.getByRole('button', { name: /다음 문항|결과 보기/ }).count()) > 0
  await p.close()
  return { grades: g.length, answered }
}

type KeyInit = { key: string; code: string; metaKey?: boolean; isComposing?: boolean; repeat?: boolean }
const dispatch = (init: KeyInit) => async (p: Page) => {
  const json = JSON.stringify(init)
  await p.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, ${json})))`)
}

const COUNTER: [string, 'choice' | 'truefalse', (p: Page) => Promise<void>][] = [
  ['Ctrl+2 (탭 전환)', 'choice', (p) => p.keyboard.press('Control+2')],
  ['Meta+1', 'choice', dispatch({ key: '1', code: 'Digit1', metaKey: true })],
  ['Alt+1', 'choice', (p) => p.keyboard.press('Alt+1')],
  ['IME 조합 중 1', 'choice', dispatch({ key: '1', code: 'Digit1', isComposing: true })],
  ['자동 반복 1', 'choice', dispatch({ key: '1', code: 'Digit1', repeat: true })],
  ['Alt+ArrowLeft (뒤로)', 'truefalse', (p) => p.keyboard.press('Alt+ArrowLeft')],
  ['Ctrl+X (잘라내기)', 'truefalse', (p) => p.keyboard.press('Control+x')],
  ['Ctrl+O', 'truefalse', (p) => p.keyboard.press('Control+o')],
]

describe('기준선(e4c65896) 반례 — 조합 · 조합 중 · 반복 키가 답으로 채점된다', () => {
  it.each(COUNTER)('%s → 채점 1 · 답한 상태', async (_n, want, send) => {
    expect(await pressCount('baseline', want, send)).toEqual({ grades: 1, answered: true })
  }, 60_000)
})

describe('수정 후', () => {
  it.each(COUNTER)('%s → 채점 0 · 답하기 전 그대로', async (_n, want, send) => {
    expect(await pressCount('current', want, send)).toEqual({ grades: 0, answered: false })
  }, 60_000)
  it.each([
    ['평범한 2', 'choice', (p: Page) => p.keyboard.press('2')],
    ['평범한 o', 'truefalse', (p: Page) => p.keyboard.press('o')],
    ['평범한 ArrowRight', 'truefalse', (p: Page) => p.keyboard.press('ArrowRight')],
  ] as const)('%s → 채점 1(기존 동작)', async (_n, want, send) => {
    expect(await pressCount('current', want, send)).toEqual({ grades: 1, answered: true })
  }, 60_000)
  it('답한 뒤 Enter 는 그대로 다음 문항으로', async () => {
    const p = await openQuestion('current', 'choice')
    await p.keyboard.press('1')
    await p.getByRole('button', { name: /다음 문항/ }).waitFor()
    const before = await p.locator('#root').innerText()
    await p.keyboard.press('Enter')
    await tick(p, 80)
    expect(await p.locator('#root').innerText()).not.toBe(before)
    expect(await p.getByRole('button', { name: /다음 문항|결과 보기/ }).count()).toBe(0)
    await p.close()
  }, 60_000)
})

describe('PC 1280 / 1440 — 실제 앱 CSS', () => {
  it.each([1280, 1440])('%i: Tab 초점이 보이고 44px · 넘침 없음 · Ctrl+2 뒤에도 문항 그대로 · 평범한 키 1회', async (width) => {
    const p = await openQuestion('current', 'choice', width)
    let focused = null as null | { tag: string; w: number; h: number; ring: boolean; text: string }
    for (let i = 0; i < 25; i++) {
      await p.keyboard.press('Tab')
      focused = await p.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el)
        const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !/rgba\([^)]*,\s*0\)$/.test(cs.outlineColor)) || (cs.boxShadow !== 'none' && /\s[1-9]\d*(\.\d+)?px/.test(cs.boxShadow))
        return { tag: el.tagName, w: r.width, h: r.height, ring, text: (el.textContent ?? '').trim().slice(0, 40) }
      })
      if (focused.tag === 'BUTTON' && /^\s*1/.test(focused.text)) break
    }
    expect(focused?.tag).toBe('BUTTON')
    expect(focused!.h).toBeGreaterThanOrEqual(44)
    expect(focused!.ring).toBe(true)
    await p.keyboard.press('Control+2')
    await tick(p, 60)
    expect(await grades(p)).toEqual([])
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    fs.mkdirSync(OUT, { recursive: true })
    const shot = resolve(OUT, `pc-current-${width}-after-ctrl2.png`)
    await p.screenshot({ path: shot })
    fs.writeFileSync(`${shot}.sha256`, createHash('sha256').update(fs.readFileSync(shot)).digest('hex') + '\n')
    await p.keyboard.press('2')
    await tick(p, 80)
    expect((await grades(p)).length).toBe(1)
    await p.close()
  }, 60_000)
})
