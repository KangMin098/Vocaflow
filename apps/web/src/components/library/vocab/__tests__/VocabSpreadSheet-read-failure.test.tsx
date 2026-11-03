// apps/web/src/components/library/vocab/__tests__/VocabSpreadSheet-read-failure.test.tsx
//
// T-0460 — 단어장 지면(VocabSpreadSheet) 조회 실패를 「지면 없음」으로 위장하지 않는다.
//   라우트(`api/vocab/[setId]/spread`)는 404(없음 · 빈 세트) 와 500 · 503(못 읽음)을 가른다 — 화면도 가른다.
//   (a) 503 (b) 500 (c) 네트워크 실패 → 「지면을 불러오지 못했어요」 + 「다시 불러오기」
//   (d) 404 → 지금처럼 아무것도 그리지 않음 (e) 503 뒤 수동 다시 불러오기 200 → 지면 · 요청은 정확히 2회(자동 재시도 없음)
//   (f) 200 → 기존 지면 그대로
//   (g) PC 1280 · 1440: 실제 앱 CSS — 다시 불러오기 44px · 초점 링 · 가로 넘침 0(+ 화면 저장)
// 실제 VocabSpreadSheet 를 esbuild 로 묶어 chromium 에 마운트하고, /api/vocab/*/spread 만 page.route 로 답한다(그 밖 외부 요청 0).
//   APP_CSS(컴파일된 앱 CSS) · SHOTS(화면 저장) 선택.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page, type Route } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const SET_ID = '11111111-1111-4111-8111-111111111111'
const ENTRY = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { VocabSpreadSheet } from '@/components/library/vocab/VocabSpreadSheet'
createRoot(document.getElementById('root')).render(h('main', { style: { padding: 24, maxWidth: 720 } },
  h('p', { id: 'before' }, '세트 상세'),
  h('div', { id: 'spread' }, h(VocabSpreadSheet, { setId: ${JSON.stringify(SET_ID)} })),
  h('p', { id: 'after' }, '낱말 미리보기')))
window.__ready = true`

const SPREAD = {
  title: '항해 단어',
  studyPlan: { days: 1, perDay: 1, dayLabels: ['Day 1'] },
  parts: [{
    label: 'Part 1', principle: null,
    days: [{
      n: 1, label: 'Day 1', passes: 1,
      entries: [{ no: '001', word: 'harbor', ipa: null, senses: [{ n: 1, pos: 'n.', meaning: '항구', exampleEn: null, exampleKo: null }], derived: [], inflections: [], synonyms: [], antonyms: [], collocations: [], note: null, crossRefs: [], day: 1 }],
      test: { meaning: [], cloze: [] },
    }],
  }],
  reviews: [], indexSize: 1, indexHead: [{ word: 'harbor', day: 1 }], guide: null, colophon: null, apparatus: [], previewDays: 1, truncated: false,
}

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
let spreadCalls = 0
/** 차례대로 쓸 응답 — 'abort' 는 네트워크 실패 */
let plan: Array<number | 'abort'> = []
const pageErrors: string[] = []

async function answer(r: Route) {
  spreadCalls++
  const next = plan.length > 1 ? plan.shift()! : plan[0]
  if (next === 'abort') return r.abort('failed')
  if (next === 200) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SPREAD) })
  return r.fulfill({ status: next, contentType: 'application/json', body: JSON.stringify({ error: String(next) }) })
}

beforeAll(async () => {
  const html = await build(CSS)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  await page.route('**/*', (r) => {
    const url = r.request().url()
    if (url.startsWith(`${origin}/api/vocab/${SET_ID}/spread`)) return answer(r)
    return url.startsWith(origin) ? r.continue() : (external++, r.abort())
  })
}, 120_000)
afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})
beforeEach(() => {
  pageErrors.length = 0
  spreadCalls = 0
})

async function open(responses: Array<number | 'abort'>) {
  plan = [...responses]
  await page.goto(origin + '/')
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
  await page.waitForFunction(() => !document.querySelector('#spread')?.textContent?.includes('지면을 여는 중'))
  await page.waitForTimeout(50)
}
const spreadText = () => page.locator('#spread').innerText()
const retry = () => page.getByRole('button', { name: '다시 불러오기' })

describe('지면 조회 실패는 「지면 없음」이 아니다', () => {
  it.each([
    ['(a) 503', 503],
    ['(b) 500', 500],
    ['(c) 네트워크 실패', 'abort'],
  ] as const)('%s → 불러오지 못함 · 다시 불러오기 · 요청 1회', async (_n, res) => {
    await open([res])
    expect(await spreadText()).toContain('지면을 불러오지 못했어요')
    expect(await page.locator('#spread [role="status"]').count()).toBe(1)
    expect(await retry().count()).toBe(1)
    await page.waitForTimeout(300)
    expect(spreadCalls).toBe(1)
  })

  it('(d) 404 → 지금처럼 아무것도 그리지 않음', async () => {
    await open([404])
    expect((await spreadText()).trim()).toBe('')
    expect(await retry().count()).toBe(0)
  })

  it('(e) 503 뒤 「다시 불러오기」(Enter) → 200 지면 · 요청 정확히 2회', async () => {
    await open([503, 200])
    await retry().focus()
    await page.keyboard.press('Enter')
    await page.locator('#spread', { hasText: 'harbor' }).waitFor()
    expect(await retry().count()).toBe(0)
    await page.waitForTimeout(300)
    expect(spreadCalls).toBe(2)
  })

  it('(f) 200 → 기존 지면 그대로(오류 문구 없음)', async () => {
    await open([200])
    const t = await spreadText()
    expect(t).toContain('harbor')
    expect(t).not.toContain('불러오지 못했어요')
    expect(pageErrors).toEqual([])
  })
})

describe.runIf(!!CSS)('(g) PC — 실제 앱 CSS 실패 상태', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 다시 불러오기 44px · 초점 링 · 가로 넘침 0`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await open([503])
      await page.locator('#before').click()
      await page.keyboard.press('Tab')
      await page.waitForTimeout(400)
      const m = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          text: (el.textContent ?? '').trim(), w: r.width, h: r.height,
          ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        }
      })
      console.log(`[pc ${width}]`, JSON.stringify(m))
      expect(m.text).toBe('다시 불러오기')
      expect(m.h).toBeGreaterThanOrEqual(44)
      expect(m.w).toBeGreaterThanOrEqual(44)
      expect(m.ring).toBe(true)
      expect(m.overflow).toBe(false)
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.screenshot({ path: resolve(SHOTS, `vocab-spread-read-failure-${width}.png`), fullPage: false })
      }
    }, 60_000)
  }
})
