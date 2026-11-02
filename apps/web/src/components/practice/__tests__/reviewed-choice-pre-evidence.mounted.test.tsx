// apps/web/src/components/practice/__tests__/reviewed-choice-pre-evidence.mounted.test.tsx
// T-0399 — 실제 ArticlePracticeBridge → 실제 DcpPlayer · DcpItems · PreEvidence · MeaningEvidence · BlankContextCompare 를
// chromium 에 마운트해, 빈칸 · 내용 일치에서 **답 공개 전** 선택적 본문 짚기가 붙고 결과 뒤 그 스냅샷 · 검증된 비교가 바르게 갈리는지 본다.
// 대역(double): 제출(submit prop · 기존 개발용 주입 지점) · 인증 원천(StoryAuthSourceContext) · next/link · next/image · 서버 action 모듈.
// 문항 · 영수증은 손으로 만들지 않는다 — T-0327 고정 공개 입력과 T-0323 실제 helper 의 동결 영수증(해시 고정)을 쓴다.
// 실제 Auth · DB · 서버 action 요청 0. PRE_SHOTS_DIR 을 주면 PC 1280/1440 화면과 측정값을 남긴다.
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import { join, resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const FIX = resolve(WEB, '../../output/claude-team/reviewed-choice-evidence-bridge/fixture')
const SHOTS = process.env.PRE_SHOTS_DIR ? resolve(process.env.PRE_SHOTS_DIR) : null

const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved> | undefined): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  'next/navigation': `export function useRouter() { return { push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} } }
export function usePathname() { return '/text/t1/practice' }
export function useSearchParams() { return new URLSearchParams() }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) {
  return createElement('a', { ...rest, href: typeof href === 'string' ? href : String(href.pathname ?? ''), ref, onClick: (e) => { e.preventDefault() } })
})`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, width, height, sizes, priority, fill, ...rest }) { return createElement('span', { ...rest, 'data-img': src }) }`,
  'server-only': `export {}`,
  // 서버 action 모듈 — 브릿지는 submit prop 으로만 제출한다. 기본 경로가 불리면 실패로 센다
  '@/lib/learner/article-practice-actions': `export async function submitArticlePractice() { window.__serverCalls++; throw new Error('server action must not be called') }`,
  '@/lib/learner/dcp-actions': `export async function gradeDcpItem() { window.__serverCalls++; throw new Error('server action must not be called') }
export async function recordDcpErrorCause() { window.__serverCalls++; return { ok: true } }`,
}

const ENTRY = `import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ArticlePracticeBridge } from '@/components/practice/ArticlePracticeBridge'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
window.__serverCalls = 0
window.__submits = []
let listener = null
const auth = {
  subscribe(l) { listener = l; return () => { listener = null } },
  currentUserId: async () => 'owner-a',
  testOnlyKnownUserId: () => 'owner-a',
}
window.__authChange = (uid) => listener && listener({ event: 'SIGNED_IN', userId: uid })
const submit = (context, itemId, answer) => new Promise((resolve, reject) => {
  window.__submits.push({ context, itemId, answer: JSON.parse(JSON.stringify(answer)), resolve, reject })
})
let root = null
window.__mount = (items) => {
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(h(StoryAuthSourceContext.Provider, { value: auth },
    h('div', { style: { maxWidth: '760px', margin: '0 auto', padding: '24px 16px' } },
      h(ArticlePracticeBridge, { articleId: 'article-1', textId: 't1', ownerId: 'owner-a', items, vocab: { kind: 'unknown' }, submit })))))
}
window.__settle = (i, how, value) => {
  const s = window.__submits[i]
  if (how === 'throw') s.reject(new Error('network'))
  else s.resolve(value)
}
window.__ready = true`

async function buildHtml(css: string): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^(next\/navigation|next\/link|next\/image|server-only|@\/lib\/learner\/article-practice-actions|@\/lib\/learner\/dcp-actions)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body style="background:var(--bg2)"><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

/** 실제 globals.css + tailwind(연습 컴포넌트 범위) — 초점 · 44px · overflow 를 실제 스타일로 잰다. */
function buildCss(): string {
  const dir = fs.mkdtempSync(join(os.tmpdir(), 'pre-ev-css-'))
  const tokens = resolve(WEB, '../../packages/design-tokens/src').split('\\').join('/')
  const input = join(dir, 'in.css')
  fs.writeFileSync(input, fs.readFileSync(resolve(WEB, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
  const cfg = join(dir, 'tw.config.cjs')
  const content = [resolve(WEB, 'src/components/practice/*.tsx'), resolve(WEB, 'src/components/ui/**/*.{ts,tsx}')].map((p) => p.split('\\').join('/'))
  fs.writeFileSync(cfg, `const base = require(${JSON.stringify(resolve(WEB, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: ${JSON.stringify(content)} };\n`)
  const outCss = join(dir, 'out.css')
  execFileSync(process.execPath, [resolve(WEB, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', input, '-o', outCss], { cwd: WEB, stdio: 'ignore' })
  const css = fs.readFileSync(outCss, 'utf8')
  fs.rmSync(dir, { recursive: true, force: true })
  return css
}

// 고정 입력 — T-0327 공개 입력 · T-0323 동결 영수증(해시 고정, reviewed-choice-evidence-bridge.test.tsx 와 같은 바이트)
const sha = (f: string) => createHash('sha256').update(fs.readFileSync(join(FIX, f))).digest('hex')
const input = JSON.parse(fs.readFileSync(join(FIX, 'public-input.exact.json'), 'utf8')) as {
  items: { id: string; type: string; payload: { passage: string; choices: string[]; stem_ko: string } }[]
}
const frozen = JSON.parse(fs.readFileSync(join(FIX, 'receipts.f0140600b.json'), 'utf8')) as { reviewedEvidence: { quotes: string[] } }[]
const itemOf = (i: (typeof input.items)[number]) => ({
  id: i.id, type: i.type, paragraphIdx: 0,
  payload: { passage: i.payload.passage, choices: i.payload.choices, stemKo: i.payload.stem_ko, underline: null, summarySentence: null },
})
const [BLANK, MATCH] = input.items.map(itemOf) as [ReturnType<typeof itemOf>, ReturnType<typeof itemOf>]
const ok = (k: number, correct: boolean, withReceipt: boolean) => ({
  ok: true, correct, attemptId: `attempt-${k}`, answerKey: { answer: 2, explanation_ko: 'EXPLANATION-MARKER' },
  ...(withReceipt ? { reviewedEvidence: frozen[k]!.reviewedEvidence } : {}),
})

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const measured: Record<string, unknown> = {}

beforeAll(async () => {
  expect(sha('public-input.exact.json')).toBe('05541f45d9c7f886838b131f0bf036268a7e3d44887018414cc8221de1cc15da')
  expect(sha('receipts.f0140600b.json')).toBe('54b4dbe60adb9e0c49210ca6f8f6e21fd27bc4b09690485296ac183dbb1b686d')
  const html = await buildHtml(buildCss())
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 180_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  if (SHOTS) fs.writeFileSync(join(SHOTS, 'pc-measurements.json'), JSON.stringify(measured, null, 2))
  expect(external).toBe(0)
})

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
})

type W = Window & { __submits: { itemId: string; answer: unknown; context: unknown }[]; __serverCalls: number; __mount: (items: unknown) => void; __settle: (i: number, how: string, v?: unknown) => void; __authChange: (u: string) => void }
const mount = (items: unknown[]) => page.evaluate((x) => (window as unknown as W).__mount(x), items)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 40)))
const settle = async (i: number, how: 'ok' | 'notok' | 'throw', v?: unknown) => {
  await page.evaluate(([n, hw, val]) => (window as unknown as W).__settle(n as number, hw as string, hw === 'notok' ? { ok: false, error: 'harness: failed' } : val), [i, how, v] as const)
  await tick()
}
const submits = () => page.evaluate(() => (window as unknown as W).__submits.map((s) => ({ itemId: s.itemId, answer: s.answer, context: s.context })))
const serverCalls = () => page.evaluate(() => (window as unknown as W).__serverCalls)
const has = (id: string) => page.locator(`[data-testid="${id}"]`).count()
const body = () => page.evaluate(() => document.body.innerText)
const preButtons = () => page.locator('[data-testid="pre-evidence-list"] button')
const choose = (n: number) => page.locator('[role="radio"]').nth(n - 1).click()
const submitBtn = () => page.getByRole('button', { name: '제출', exact: true })
const pressedIndex = () => page.$$eval('[data-testid="pre-evidence-list"] button', (bs) => bs.findIndex((b) => b.getAttribute('aria-pressed') === 'true'))

/** 결과 전 — 답 · 해설 · 검토 예시 · 빈칸 대조 · 근거 짚기 · 메모 0 */
async function expectNothingDisclosed() {
  expect(await body()).not.toContain('EXPLANATION-MARKER')
  const text = await body()
  for (const q of frozen.flatMap((f) => f.reviewedEvidence.quotes)) expect(await page.locator('[data-testid="meaning-reviewed-quote"]', { hasText: q }).count()).toBe(0)
  expect(text).not.toContain('검토된 근거 예시')
  expect(await has('meaning-reviewed-evidence')).toBe(0)
  expect(await has('meaning-evidence')).toBe(0)
  expect(await has('pre-evidence-note')).toBe(0)
  expect(await page.locator('[data-testid^="blank-context"]').count()).toBe(0)
}

describe('실제 ArticlePracticeBridge — 빈칸 · 내용 일치 제출 전 짚기', () => {
  it('빈칸: 지문 문장 후보가 답 공개 전에 붙고, 짚고 제출해도 서버에는 {choice} 만 · 성공 뒤 짚은 문장 + 검증된 비교', async () => {
    await mount([BLANK, MATCH])
    expect(await has('pre-evidence')).toBe(1)
    const n = await preButtons().count()
    expect(n).toBeGreaterThanOrEqual(2)
    await expectNothingDisclosed()
    await preButtons().nth(1).click()
    const picked = (await preButtons().nth(1).textContent())!.trim()
    await choose(3)
    await submitBtn().click()
    await tick()
    // 제출 중 — 잠김(aria-disabled) · 아직 아무것도 공개되지 않음
    expect(await preButtons().nth(0).getAttribute('aria-disabled')).toBe('true')
    await expectNothingDisclosed()
    expect(await submits()).toEqual([{ itemId: BLANK.id, answer: { choice: 3 }, context: { articleId: 'article-1', textId: 't1', ownerId: 'owner-a' } }])
    await settle(0, 'ok', ok(0, false, true))
    const note = page.getByTestId('pre-evidence-note')
    expect(await note.count()).toBe(1)
    expect(await note.textContent()).toContain(picked)
    expect(await has('meaning-evidence')).toBe(1)
    // 채점 뒤 근거 짚기(기존 관문)에서 문장을 고르면 그때 검증된 예시와 비교가 열린다 — 제출 전 짚음이 대신 열지 않는다
    expect(await page.getByTestId('meaning-reviewed-toggle').count()).toBe(0)
    await page.locator('[data-testid="meaning-evidence-list"] button').first().click()
    expect(await page.getByTestId('meaning-reviewed-toggle').count()).toBe(1)
    expect(await body()).not.toMatch(/근거(가)? (정답|맞|틀)/)
    expect(await serverCalls()).toBe(0)
  })

  it('내용 일치 · 영수증 없음: 짚은 문장 메모는 보이지만 검토 비교 · 맞았다는 말은 없다', async () => {
    await mount([MATCH])
    expect(await has('pre-evidence')).toBe(1)
    await preButtons().nth(0).click()
    await choose(1)
    await submitBtn().click()
    await tick()
    expect((await submits())[0]!.answer).toEqual({ choice: 1 })
    await settle(0, 'ok', ok(1, true, false))
    expect(await has('pre-evidence-note')).toBe(1)
    expect(await has('meaning-evidence')).toBe(0)
    expect(await page.getByTestId('meaning-reviewed-toggle').count()).toBe(0)
    expect(await body()).not.toMatch(/짚은 문장이 (맞|정답)|검토된 근거와 같/)
  })

  it('짚지 않고 제출해도 된다 — 성공 뒤 「짚지 않았어요」', async () => {
    await mount([BLANK])
    await choose(2)
    await submitBtn().click()
    await tick()
    expect((await submits())[0]!.answer).toEqual({ choice: 2 })
    await settle(0, 'ok', ok(0, true, true))
    expect(await has('pre-evidence-none')).toBe(1)
  })

  it('채점 실패({ok:false} · throw) 뒤 짚은 문장 · 고른 답은 남고, 자동 재전송 없이 다시 제출하면 그 짚음으로 성공', async () => {
    await mount([BLANK])
    await preButtons().nth(2).click()
    const picked = (await preButtons().nth(2).textContent())!.trim()
    await choose(4)
    await submitBtn().click()
    await tick()
    await settle(0, 'notok')
    expect(await pressedIndex()).toBe(2)
    await expectNothingDisclosed()
    await submitBtn().click()
    await tick()
    await settle(1, 'throw')
    expect(await pressedIndex()).toBe(2)
    await expectNothingDisclosed()
    await tick()
    expect((await submits()).length).toBe(2)
    await submitBtn().click()
    await tick()
    await settle(2, 'ok', ok(0, true, true))
    expect(await page.getByTestId('pre-evidence-note').textContent()).toContain(picked)
    expect((await submits()).map((s) => s.answer)).toEqual([{ choice: 4 }, { choice: 4 }, { choice: 4 }])
  })

  it('같은 id 의 새 판본 · 다른 문항 목록이 오면 이전 짚음을 물려받지 않는다', async () => {
    await mount([BLANK])
    await preButtons().nth(1).click()
    expect(await pressedIndex()).toBe(1)
    await mount([{ ...BLANK, payload: { ...BLANK.payload } }])
    expect(await pressedIndex()).toBe(-1)
    await mount([MATCH])
    expect(await pressedIndex()).toBe(-1)
  })

  it('계정이 바뀌면 문항 · 짚음 · 제출이 사라진다', async () => {
    await mount([BLANK])
    await preButtons().nth(0).click()
    await page.evaluate(() => (window as unknown as W).__authChange('owner-b'))
    await tick()
    expect(await has('article-practice-identity')).toBe(1)
    expect(await has('pre-evidence')).toBe(0)
    expect((await submits()).length).toBe(0)
  })

  it('제목은 그대로 붙고, 다른 유형(implication) · 한 문장 지문은 생략 — 제출 단추는 그대로', async () => {
    await mount([{ ...BLANK, id: 'title-1', type: 'title' }])
    expect(await has('pre-evidence')).toBe(1)
    await mount([{ ...BLANK, id: 'impl-1', type: 'implication' }])
    expect(await has('pre-evidence')).toBe(0)
    await mount([{ ...BLANK, id: 'one-1', payload: { ...BLANK.payload, passage: 'Only one sentence here' } }])
    expect(await has('pre-evidence')).toBe(0)
    expect(await submitBtn().count()).toBe(1)
  })

  it('완료 뒤 다시 보기는 그 제출 당시 스냅샷을 보인다', async () => {
    await mount([BLANK])
    await preButtons().nth(1).click()
    const picked = (await preButtons().nth(1).textContent())!.trim()
    await choose(3)
    await submitBtn().click()
    await tick()
    await settle(0, 'ok', ok(0, false, true))
    await page.getByRole('button', { name: /마치기/ }).first().click()
    await tick()
    expect(await has('dcp-revisit')).toBe(1)
    await page.locator('[data-testid="dcp-revisit"] button', { hasText: '1번 틀림 · 해설 보기' }).click()
    await tick()
    expect(await page.getByTestId('pre-evidence-note').textContent()).toContain(picked)
    expect(await has('pre-evidence-list')).toBe(0)
  })
})

describe('PC 1280/1440 — 키보드 · 초점 · 44px · overflow (빈칸: 짚기 → 제출 → 피드백 비교)', () => {
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const cs = getComputedStyle(el)
    const transparent = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const shadow = cs.boxShadow !== 'none' && !transparent(cs.boxShadow)
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: (el.textContent || '').trim().slice(0, 60), pressed: el.getAttribute('aria-pressed'), visible: outline || shadow, h: r.height, w: r.width }
  })
  for (const width of [1280, 1440]) {
    it(`${width}`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await mount([BLANK])
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-1-answering.png`), fullPage: true })
      // 키보드만: 첫 짚기 후보까지 Tab → Enter 로 짚기
      let f = await focusInfo()
      for (let i = 0; i < 40 && f.pressed === null; i++) { await page.keyboard.press('Tab'); f = await focusInfo() }
      expect(f.pressed).toBe('false')
      await page.keyboard.press('Enter')
      const pick = await focusInfo()
      expect(pick.pressed).toBe('true')
      expect(pick.visible).toBe(true)
      expect(pick.h).toBeGreaterThanOrEqual(44)
      // 선택지 · 제출 단추 크기 · 초점
      await page.locator('[role="radio"]').nth(1).focus()
      await page.keyboard.press('Enter')
      const radio = await focusInfo()
      expect(radio.visible).toBe(true)
      expect(radio.h).toBeGreaterThanOrEqual(44)
      await submitBtn().focus()
      const sub = await focusInfo()
      expect(sub.visible).toBe(true)
      expect(sub.h).toBeGreaterThanOrEqual(44)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-2-picked-focus.png`), fullPage: true })
      await page.keyboard.press('Enter')
      await tick()
      await settle(0, 'ok', ok(0, false, true))
      expect(await has('pre-evidence-note')).toBe(1)
      expect(await has('meaning-evidence')).toBe(1)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-3-feedback.png`), fullPage: true })
      // 채점 뒤 근거 짚기 후보를 키보드로 고른다 → 검증된 예시 비교 토글
      await page.locator('[data-testid="meaning-evidence-list"] button').first().focus()
      const post = await focusInfo()
      expect(post.visible).toBe(true)
      expect(post.h).toBeGreaterThanOrEqual(44)
      await page.keyboard.press('Enter')
      await tick()
      await page.getByTestId('meaning-reviewed-toggle').focus()
      const toggle = await focusInfo()
      expect(toggle.visible).toBe(true)
      expect(toggle.h).toBeGreaterThanOrEqual(44)
      await page.keyboard.press('Enter')
      await tick()
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-4-reviewed-compare.png`), fullPage: true })
      expect((await submits())[0]!.answer).toEqual({ choice: 2 })
      measured[width] = { pick, radio, submit: sub, post, toggle, overflow }
    })
  }
})
