// apps/web/src/components/flashcard/__tests__/judge-rating-focus.test.tsx
//
// T-0457 — 플래시카드 첫 판정(FirstJudge) · 평가(SRSBar)를 키보드로 누르면 그 묶음이 inert 가 되어 초점이 body 로 떨어졌다.
//   이제 다음 묶음이 보이게 될 때 **초점을 잃었을 때만** 그 묶음의 첫 단추로 옮긴다(자동 제출 없음).
//   하네스는 FlashcardSession 과 같은 배선: flippable → FirstJudge · flipped → SRSBar · 평가 뒤 다음 카드 flippable.
//   (a) 「떠올랐어요」 Enter → 첫 평가 단추 (b) 평가 Enter → 다음 카드 「아직이에요」
//   (c) 다른 조작(북마크)에 있던 초점은 빼앗지 않는다 (d) 숨은 묶음은 Tab 에 걸리지 않는다(T-0175 aria-hidden-focus 가드)
//   (e) 누를 때마다 onJudge 정확히 1회 — 초점 이동이 판정을 만들지 않는다
//   (f) PC 1280 · 1440: 실제 앱 CSS — 자동 초점 단추의 초점 링 · 44px · 가로 넘침 0(+ 화면 저장)
// 실제 FirstJudge · SRSBar 를 esbuild 로 묶어 chromium 에 마운트한다(대역 없음 · 외부 요청 0).
//   APP_CSS(컴파일된 앱 CSS) · SHOTS(화면 저장) 선택.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const ENTRY = `import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FirstJudge } from '@/components/flashcard/FirstJudge'
import { SRSBar } from '@/components/flashcard/SRSBar'
window.__judged = []
window.__rated = []
const srs = { easinessFactor: 2.5, interval: 0, repetitions: 0, nextReviewAt: new Date('2026-11-01T00:00:00Z'), lapses: 0 }
function Harness() {
  const [phase, setPhase] = useState('flippable')
  const [card, setCard] = useState(1)
  window.__setPhase = setPhase
  return h('main', { style: { padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center' } },
    h('button', { id: 'bookmark', type: 'button', 'aria-label': '북마크 추가' }, '북마크'),
    h('p', { id: 'card' }, 'card ' + card),
    h(FirstJudge, { visible: phase === 'flippable', onJudge: (a) => { window.__judged.push(a); setPhase('flipped') } }),
    h(SRSBar, { visible: phase === 'flipped', srs, onJudge: (r) => { window.__rated.push(r); setCard((c) => c + 1); setPhase('flippable') } }))
}
createRoot(document.getElementById('root')).render(h(Harness))
window.__ready = true`

async function build(css: string): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const CSS = process.env.APP_CSS ? fs.readFileSync(resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? resolve(process.env.SHOTS) : null
let browser: Browser
let page: Page
let server: http.Server
let origin = ''
let external = 0
const pageErrors: string[] = []

beforeAll(async () => {
  const html = await build(CSS)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
}, 120_000)
afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})
beforeEach(async () => {
  pageErrors.length = 0
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(origin + '/')
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
  await page.getByRole('button', { name: '떠올랐어요' }).waitFor()
})

const active = () =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    return { tag: el?.tagName ?? null, text: (el?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30), id: el?.id ?? '' }
  })
const counts = () => page.evaluate(() => ({ judged: (window as unknown as { __judged: string[] }).__judged, rated: (window as unknown as { __rated: string[] }).__rated }))
const settle = () => page.waitForTimeout(120)

describe('판정 · 평가 뒤 초점이 body 로 떨어지지 않는다', () => {
  it('(a) 「떠올랐어요」 Enter → 초점이 첫 평가 단추(몰라요)', async () => {
    await page.getByRole('button', { name: '떠올랐어요' }).focus()
    await page.keyboard.press('Enter')
    await settle()
    const a = await active()
    expect(a.tag).toBe('BUTTON')
    expect(a.text).toContain('몰라요')
  })

  it('(b) 평가 Enter → 다음 카드의 「아직이에요」', async () => {
    await page.getByRole('button', { name: '떠올랐어요' }).focus()
    await page.keyboard.press('Enter')
    await settle()
    await page.getByRole('button', { name: /^기억나요/ }).focus()
    await page.keyboard.press('Enter')
    await settle()
    expect(await page.locator('#card').innerText()).toBe('card 2')
    const a = await active()
    expect(a.tag).toBe('BUTTON')
    expect(a.text).toBe('아직이에요')
  })

  it('(c) 북마크에 있던 초점은 묶음이 바뀌어도 그대로', async () => {
    await page.locator('#bookmark').focus()
    await page.evaluate(() => (window as unknown as { __setPhase: (p: string) => void }).__setPhase('flipped'))
    await settle()
    expect((await active()).id).toBe('bookmark')
    await page.evaluate(() => (window as unknown as { __setPhase: (p: string) => void }).__setPhase('flippable'))
    await settle()
    expect((await active()).id).toBe('bookmark')
  })

  it('(d) 숨은 평가 묶음은 Tab 에 걸리지 않는다', async () => {
    await page.locator('#bookmark').focus()
    const seen: string[] = []
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab')
      const inSrs = await page.evaluate(() => !!document.activeElement?.closest('[aria-label="SRS 평가"]'))
      expect(inSrs).toBe(false)
      seen.push((await active()).text)
    }
    expect(seen).toContain('아직이에요')
  })

  it('(e) 누를 때마다 onJudge 정확히 1회 — 초점 이동은 판정을 만들지 않는다', async () => {
    await page.getByRole('button', { name: '떠올랐어요' }).focus()
    await page.keyboard.press('Enter')
    await settle()
    await page.waitForTimeout(300)
    expect(await counts()).toEqual({ judged: ['yes'], rated: [] })
    await page.keyboard.press('Enter') // 자동 초점된 「몰라요」 를 학습자가 직접 누름
    await settle()
    await page.waitForTimeout(300)
    expect(await counts()).toEqual({ judged: ['yes'], rated: ['again'] })
    expect(pageErrors).toEqual([])
  })
})

describe.runIf(!!CSS)('(f) PC — 실제 앱 CSS 자동 초점 단추', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 초점 링 · 44px · 가로 넘침 0 · 페이지 오류 0`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await page.getByRole('button', { name: '떠올랐어요' }).focus()
      await page.keyboard.press('Enter')
      await page.waitForTimeout(500)
      const m = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          text: (el.textContent ?? '').trim().slice(0, 10), w: r.width, h: r.height,
          ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        }
      })
      console.log(`[pc ${width}]`, JSON.stringify(m))
      expect(m.text).toContain('몰라요')
      expect(m.h).toBeGreaterThanOrEqual(44)
      expect(m.w).toBeGreaterThanOrEqual(44)
      expect(m.ring).toBe(true)
      expect(m.overflow).toBe(false)
      expect(pageErrors).toEqual([])
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.screenshot({ path: resolve(SHOTS, `flashcard-judge-rating-focus-${width}.png`), fullPage: false })
      }
    }, 60_000)
  }
})
