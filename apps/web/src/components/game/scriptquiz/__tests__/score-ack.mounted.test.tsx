// apps/web/src/components/game/scriptquiz/__tests__/score-ack.mounted.test.tsx
// T-0385 — 실제 ScriptQuiz(+ 실제 recordGameScoreWithStatus · 신원 경계 · 결과 화면)를 chromium 에 마운트해
//   마지막 문항 뒤 점수 적재 결과를 받았다는 응답 · 모름 · 기록 안 함으로 구분해 말하는지, 옛 계정 수명에 게시하지 않는지 본다.
// 선언한 대역: @/lib/supabase/client(auth.getUser = 서버 신원 · from('scores').insert 는 기록하고 테스트가 응답) ·
//   채점 서버 액션(선택 0 이 정답) · 추천 · next/navigation · next/link · 인증 원천(동기 신원 주입). 실제 Auth · DB 0, 외부 요청 0.
// SQ_CSS · SQ_SHOTS 를 주면 PC 1280 · 1440 을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const SRC = resolve(WEB, 'src/components/game/scriptquiz/ScriptQuiz.tsx')
const GUARD = resolve(WEB, 'src/components/library/story/use-story-auth-guard.ts')
const CSS = process.env.SQ_CSS ? fs.readFileSync(resolve(process.env.SQ_CSS), 'utf8') : ''
const SHOTS = process.env.SQ_SHOTS ? resolve(process.env.SQ_SHOTS) : null

const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  '@/lib/supabase/client': `export function createClient() {
  return {
    auth: { getUser: async () => { window.__getUser++; return { data: { user: window.__serverUid ? { id: window.__serverUid } : null }, error: null } } },
    from: (table) => ({ insert: (row) => new Promise((resolve, reject) => { window.__inserts.push({ table, row: JSON.parse(JSON.stringify(row)), resolve, reject }) }) }),
  }
}`,
  '@/lib/scriptquiz/grade-actions': `export async function gradeScriptQuizAnswer(source, questionId, idx) { return { ok: true, correct: idx === 0, correctIndex: 0, sourceSnippet: '' } }`,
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
window.__inserts = []; window.__getUser = 0
const listeners = new Set()
const source = { subscribe(l) { listeners.add(l); return () => listeners.delete(l) }, currentUserId: async () => window.__uid, testOnlyKnownUserId: () => window.__uid }
window.__auth = (uid) => { window.__uid = uid; for (const l of [...listeners]) l({ event: uid ? 'SIGNED_IN' : 'SIGNED_OUT', userId: uid }) }
let root = null
window.__mount = (viewerId, serverUid) => {
  window.__uid = viewerId; window.__serverUid = serverUid === undefined ? viewerId : serverUid
  root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(StoryAuthSourceContext.Provider, { value: source }, createElement(ScriptQuiz, { viewerId }))))
}
window.__ready = true`

async function buildHarness(): Promise<string> {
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
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const A = 'aaaaaaaa-0000-4000-8000-00000000000a'
const B = 'bbbbbbbb-0000-4000-8000-00000000000b'

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type Ins = { table: string; row: Record<string, unknown>; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __inserts: Ins[]; __getUser: number; __mount: (v: string | null, s?: string | null) => void; __auth: (u: string | null) => void; __ready?: boolean }

beforeAll(async () => {
  const html = await buildHarness()
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
  expect(pageErrors).toEqual([])
})

async function fresh(width = 1280) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate(() => sessionStorage.clear())
}
beforeEach(() => fresh())

const tick = (ms = 30) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const inserts = () => page.evaluate(() => (window as unknown as W).__inserts.map((i) => ({ table: i.table, user_id: i.row.user_id, module: i.row.module })))
const answerInsert = (v: unknown) => page.evaluate((x) => (window as unknown as W).__inserts[0]!.resolve(x), v)
const rejectInsert = () => page.evaluate(() => (window as unknown as W).__inserts[0]!.reject(new Error('network')))
const status = () => page.locator('[data-score-status]')
const pending = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('srs_text_pending') ?? '[]').length as number)
const resultShown = async () => (await page.getByText('오늘 잘 마쳤어요').count()) > 0

/** 시작 → 5문항(숫자 키 1 = 정답, 마지막만 2 = 오답) → 마지막 「결과 보기」 직전까지 */
async function playToLast(viewer: string | null, serverUid?: string | null) {
  await page.evaluate(([v, s]) => (window as unknown as W).__mount(v as string | null, s as string | null | undefined), [viewer, serverUid] as const)
  await tick()
  await page.getByRole('button', { name: /시작하기/ }).click()
  for (let q = 0; q < 5; q++) {
    await tick()
    // 선지는 문항 유형마다 모양이 달라(번호 단추 · O/X) 화면이 안내하는 숫자 키로 고른다
    await page.keyboard.press(q === 4 ? '2' : '1')
    await page.getByRole('button', { name: q === 4 ? /결과 보기/ : /다음 문항/ }).waitFor()
    if (q < 4) await page.getByRole('button', { name: /다음 문항/ }).click()
  }
}
async function finish() {
  await page.getByRole('button', { name: /결과 보기/ }).click()
  await tick()
}

describe('ScriptQuiz 마무리 — 점수 기록 상태를 사실대로', () => {
  it('오류 없는 INSERT 응답 → 「기록 서버가 받았어요」만 · 결과 · 답 그대로 · INSERT 1회', async () => {
    await playToLast(A)
    await finish()
    expect(await inserts()).toEqual([{ table: 'scores', user_id: A, module: 'scriptquiz' }])
    expect(await resultShown()).toBe(false) // 응답 전에는 결과를 게시하지 않는다(기존 계약)
    await answerInsert({ error: null })
    await tick(80)
    expect(await resultShown()).toBe(true)
    expect(await status().getAttribute('data-score-status')).toBe('accepted')
    expect(await status().innerText()).toBe('이번 결과를 기록 서버가 받았어요.')
    expect(await status().getAttribute('role')).toBe('status')
    expect(await pending()).toBe(1)
  })

  it('INSERT 가 { error } 로 응답 → 받았다고 말하지 않는다 · 확인 못함 · 결과는 같은 계정에 그대로', async () => {
    await playToLast(A)
    await finish()
    await answerInsert({ error: { message: 'new row violates row-level security policy for table "scores"', code: '42501' } })
    await tick(80)
    expect(await resultShown()).toBe(true)
    expect(await status().getAttribute('data-score-status')).toBe('unconfirmed')
    const t = await page.locator('#root').innerText()
    expect(t).not.toContain('받았어요')
    expect(t).not.toContain('row-level security') // 원문 비노출
    expect((await inserts()).length).toBe(1) // 재시도 없음
    expect(await page.getByRole('button', { name: /다시 저장|저장 다시/ }).count()).toBe(0)
  })

  it('INSERT 예외 → 확인 못함 · 처리 안 된 거부 없음', async () => {
    await playToLast(A)
    await finish()
    await rejectInsert()
    await tick(80)
    expect(await status().getAttribute('data-score-status')).toBe('unconfirmed')
    expect(pageErrors).toEqual([])
  })

  it('비로그인(확인된 null) → INSERT 0 · 「기록하지 않았어요」', async () => {
    await playToLast(null)
    await finish()
    await tick(80)
    expect(await inserts()).toEqual([])
    expect(await status().getAttribute('data-score-status')).toBe('signed_out')
  })

  it('화면 신원 A · 서버 신원 B → INSERT 0 · 「기록하지 않았어요」(저장 확인 없음)', async () => {
    await playToLast(A, B)
    await finish()
    await tick(80)
    expect(await inserts()).toEqual([])
    expect(await status().getAttribute('data-score-status')).toBe('owner_changed')
    expect(await page.locator('#root').innerText()).not.toContain('받았어요')
  })

  it('INSERT 대기 중 A→B → 늦은 응답의 결과 · 상태 · 대기 결과를 게시하지 않는다', async () => {
    await playToLast(A)
    await finish()
    await page.evaluate((u) => (window as unknown as W).__auth(u), B)
    await tick()
    await answerInsert({ error: null })
    await tick(80)
    expect(await resultShown()).toBe(false)
    expect(await status().count()).toBe(0)
    expect(await pending()).toBe(0)
  })

  it('INSERT 대기 중 A→B→A → 옛 수명의 응답은 돌아온 A 에도 게시하지 않는다', async () => {
    await playToLast(A)
    await finish()
    await page.evaluate((u) => (window as unknown as W).__auth(u), B)
    await tick()
    await page.evaluate((u) => (window as unknown as W).__auth(u), A)
    await tick()
    await answerInsert({ error: null })
    await tick(80)
    expect(await status().count()).toBe(0)
    expect(await pending()).toBe(0)
  })

  it('마무리를 Enter · Space · 클릭으로 거듭 눌러도 INSERT 는 1회', async () => {
    await playToLast(A)
    const btn = page.getByRole('button', { name: /결과 보기/ })
    await btn.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space').catch(() => {})
    await btn.click({ timeout: 500 }).catch(() => {})
    await tick()
    expect((await inserts()).length).toBe(1)
    await answerInsert({ error: null })
    await tick(80)
    expect((await inserts()).length).toBe(1)
    expect(await status().getAttribute('data-score-status')).toBe('accepted')
  })

  it('결과 화면의 다시 풀기는 새 퀴즈 — 상태 안내를 지우고, 이전 기록을 다시 보내지 않는다', async () => {
    await playToLast(A)
    await finish()
    await answerInsert({ error: { message: 'x' } })
    await tick(80)
    expect(await status().count()).toBe(1)
    await page.getByRole('button', { name: '다시 풀기' }).click()
    await tick()
    expect(await status().count()).toBe(0)
    expect((await inserts()).length).toBe(1)
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 받았어요 · 확인 못함(키보드 초점 · 넘침)', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      for (const [name, reply] of [['accepted', { error: null }], ['unconfirmed', { error: { message: 'x' } }]] as const) {
        await fresh(width)
        await playToLast(A)
        await finish()
        await answerInsert(reply)
        await tick(120)
        await page.keyboard.press('Tab')
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(over).toBeLessThanOrEqual(0)
        for (const b of await page.getByRole('button').all()) {
          if (!(await b.isVisible())) continue
          const box = await b.boundingBox()
          if (box && box.height > 0) expect(box.height, await b.innerText()).toBeGreaterThanOrEqual(44)
        }
        await status().scrollIntoViewIfNeeded()
        await page.screenshot({ path: resolve(SHOTS!, `pc${width}-${name}.png`) })
      }
    }
  })
})
