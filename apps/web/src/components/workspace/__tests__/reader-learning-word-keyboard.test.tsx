// apps/web/src/components/workspace/__tests__/reader-learning-word-keyboard.test.tsx
//
// T-0451 — 리더 본문의 학습 단어(data-word)는 키보드로도 기억 카드를 연다.
//   (a) SSR: 학습 단어 스팬 role=button · tabindex=0 · aria-label(낱말 포함)
//   (b) chromium: Tab 으로 닿는다 · Enter → onWordHover 1회(그 단어 · DOMRect) · Space 도 같다
//   (c) 회귀: 마우스 머무름은 지연 뒤 열고 떠나면 취소 · 지원 토큰 키보드 · 낱말 고르기 그대로 · 평범한 낱말은 Tab 자리가 아니다
//   (d) PC 1280 · 1440: 학습 단어 초점 링 · 가로 넘침 0 · 페이지 오류 0(+ 화면 저장)
// 실제 ReadingUniverse 를 esbuild 로 묶어 chromium 에 마운트(이중 없음 · 외부 요청 0). onWordHover · onSupportTap · onWordLookup 은 기록용 콜백.
//   UNIVERSE_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다. APP_CSS 필수(브라우저 사례) · SHOTS 가 있으면 화면 저장.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import type { Word } from '@/types/library'
import { ReadingUniverse } from '../ReadingUniverse'

const WEB = resolve(__dirname, '../../../..')
const TARGET = 'src/components/workspace/ReadingUniverse.tsx'
const tracked = { id: 'w1', text: 'lantern', meaning: '등불', pronunciation: '', pos: 'noun', status: 'shaky', exampleSentence: '' } as Word
const support = { category: 'foreign_word', form: 'monsieur', gloss: '씨(프랑스어 경칭)' }
const PARAS = [{ id: 0, sentences: [{ id: 0, parts: [{ text: 'The keeper lifted the ' }, { text: 'lantern', word: tracked }, { text: ' for ' }, { text: 'Monsieur', support }, { text: ' and waited by the harbor.' }] }] }]

describe('(a) SSR — 학습 단어 스팬', () => {
  it('role=button · tabindex=0 · aria-label 에 낱말', () => {
    const noop = () => {}
    const html = renderToString(<ReadingUniverse paragraphs={PARAS as never} isFocusMode={false} onWordHover={noop} onSentencePlay={noop} playingSentenceId={null} onWordLookup={noop} />)
    const tag = html.match(/<span[^>]*data-word="w1"[^>]*>/)?.[0] ?? ''
    expect(tag).toContain('role="button"')
    expect(tag).toContain('tabindex="0"')
    expect(tag).toMatch(/aria-label="lantern[^"]*"/)
  })
})

// ── 브라우저 ─────────────────────────────────────────────
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}
const ENTRY = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { ReadingUniverse } from '@/components/workspace/ReadingUniverse'
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts'
window.__hover = []; window.__support = []; window.__lookup = []; window.__space = 0
// 실제 리더 페이지(text/[id])처럼 문서 단축키 훅을 같은 화면에 함께 건다 — Space = 읽기 재생(TTS) 토글
const SHORTCUTS = { onSpace: () => { window.__space += 1 } }
function Shortcuts() { useKeyboardShortcuts(SHORTCUTS); return null }
createRoot(document.getElementById('root')).render(h('main', { style: { padding: 24, maxWidth: 760, margin: '0 auto' } },
  h(Shortcuts),
  h('a', { href: '#', id: 'before' }, '앞 링크'),
  h(ReadingUniverse, {
    paragraphs: ${JSON.stringify(PARAS)},
    isFocusMode: false,
    showSupport: true,
    onWordHover: (w, r) => window.__hover.push({ id: w.id, text: w.text, rect: r && typeof r.width === 'number' ? { x: r.x, y: r.y, w: r.width, h: r.height } : null }),
    onSupportTap: (t) => window.__support.push(t.form),
    onWordLookup: (s) => window.__lookup.push(s),
    onSentencePlay: () => {},
    playingSentenceId: null,
  })))
window.__ready = true`

async function build(css: string): Promise<string> {
  const override = process.env.UNIVERSE_SRC
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^@\// }, async (a) => {
          const rel = 'src/' + a.path.slice(2)
          if (override && (rel === TARGET || rel + '.tsx' === TARGET)) return { path: resolve(override) }
          return b.resolve('./' + rel, { resolveDir: WEB, kind: a.kind })
        })
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const CSS = process.env.APP_CSS ? fs.readFileSync(resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? resolve(process.env.SHOTS) : null
const LABEL = process.env.SHOT_LABEL ?? 'fixed'
type W = Window & { __ready?: boolean; __space: number; __hover: Array<{ id: string; text: string; rect: { w: number; h: number } | null }>; __support: string[]; __lookup: string[] }

describe.skipIf(!CSS)('chromium — 실제 ReadingUniverse', () => {
  let browser: Browser
  let page: Page
  let server: http.Server
  let origin = ''
  let external = 0
  const errors: string[] = []

  beforeAll(async () => {
    const html = await build(CSS)
    server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    browser = await chromium.launch()
    page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
  }, 120_000)
  afterAll(async () => {
    await browser?.close()
    server?.close()
    expect(external).toBe(0)
  })
  beforeEach(async () => {
    errors.length = 0
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(origin + '/')
    await page.waitForFunction(() => (window as unknown as W).__ready)
    await page.waitForSelector('[data-word="w1"]')
  })

  const word = () => page.locator('[data-word="w1"]')
  const hover = () => page.evaluate(() => (window as unknown as W).__hover.map((x) => ({ ...x })))
  const tabOrder = async (n: number) => {
    await page.focus('#before')
    const out: string[] = []
    for (let i = 0; i < n; i++) {
      await page.keyboard.press('Tab')
      out.push(await page.evaluate(() => { const el = document.activeElement as HTMLElement; return el.getAttribute('data-word') ? `word:${el.getAttribute('data-word')}` : el.getAttribute('data-support') ? `support:${el.textContent}` : el.getAttribute('data-lookup') ? `lookup:${el.textContent}` : `${el.tagName}:${el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 20)}` }))
    }
    return out
  }

  it('(b) Tab 으로 학습 단어에 닿는다 · Enter → onWordHover 1회(그 단어 · DOMRect) · Space 도 같다', async () => {
    const order = await tabOrder(6)
    expect(order).toContain('word:w1')
    await word().focus()
    await page.keyboard.press('Enter')
    let h = await hover()
    expect(h).toHaveLength(1)
    expect(h[0]).toMatchObject({ id: 'w1', text: 'lantern' })
    expect(h[0].rect!.w).toBeGreaterThan(0)
    await page.keyboard.press(' ')
    h = await hover()
    expect(h).toHaveLength(2)
    expect(h[1].id).toBe('w1')
    // Space 가 페이지를 스크롤하지 않았다(기본 동작 막음)
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  it('(e) F01 — 학습 단어에서 Space 1회 = 단어 카드 1 · 문서 단축키(TTS 토글) 0 · 본문에서 Space 는 그대로 TTS 1', async () => {
    const space = () => page.evaluate(() => (window as unknown as W).__space)
    await word().focus()
    await page.keyboard.press(' ')
    expect(await hover()).toHaveLength(1)
    expect(await space()).toBe(0)
    await page.keyboard.press('Enter')
    expect(await hover()).toHaveLength(2)
    expect(await space()).toBe(0)
    // 대조: 단어 밖(문서 본문)에서 Space 는 기존처럼 단축키로 간다 — 훅이 실제로 걸려 있다는 증거
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press(' ')
    expect(await space()).toBe(1)
    expect(await hover()).toHaveLength(2)
  })

  it('(c) 회귀: 마우스 머무름은 지연 뒤 열고 · 떠나면 취소 · 지원 토큰 키보드 · 평범한 낱말은 Tab 자리 아님', async () => {
    await word().hover()
    expect(await hover()).toHaveLength(0) // 즉시 열지 않는다(250ms 지연)
    await page.waitForTimeout(400)
    expect(await hover()).toHaveLength(1)
    await page.mouse.move(0, 0)
    await page.locator('[data-lookup="harbor"]').hover()
    await word().hover()
    await page.mouse.move(0, 700)
    await page.waitForTimeout(400)
    expect(await hover()).toHaveLength(1) // 떠나면 취소
    const order = await tabOrder(8)
    expect(order.some((x) => x.startsWith('lookup:'))).toBe(false)
    expect(order).toContain('support:Monsieur')
    await page.locator('[data-support]').focus()
    await page.keyboard.press('Enter')
    expect(await page.evaluate(() => (window as unknown as W).__support)).toEqual(['monsieur'])
    expect(await page.locator('[data-reader-word-picker]').count()).toBe(1)
    expect(errors).toEqual([])
  })

  it.each([1280, 1440])('(d) %ipx: 학습 단어 초점 링 보임 · 가로 넘침 0 · 페이지 오류 0', async (width) => {
    await page.setViewportSize({ width, height: 800 })
    await page.reload()
    await page.waitForSelector('[data-word="w1"]')
    // 앞 링크에서 Tab 만으로 학습 단어까지 — 닿은 자리에서 멈추고 그 상태로 잰다
    await page.focus('#before')
    const order: string[] = []
    let reached = false
    for (let i = 0; i < 6 && !reached; i++) {
      await page.keyboard.press('Tab')
      reached = await word().evaluate((el) => el === document.activeElement)
      order.push(reached ? 'word:w1' : await page.evaluate(() => (document.activeElement as HTMLElement).tagName))
    }
    const m = await word().evaluate((el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { focused: el === document.activeElement, boxShadow: cs.boxShadow, w: r.width, h: r.height } })
    const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: resolve(SHOTS, `pc-${width}-${LABEL}-learning-word-focus.png`) })
      fs.writeFileSync(resolve(SHOTS, `measure-${LABEL}-${width}.json`), JSON.stringify({ order, reached, ...m, ov, errors: [...errors] }, null, 2))
    }
    expect(reached).toBe(true)
    expect(m.focused).toBe(true)
    expect(m.boxShadow).not.toBe('none')
    expect(ov.doc).toBeLessThanOrEqual(ov.vw)
    expect(errors).toEqual([])
  })
})
