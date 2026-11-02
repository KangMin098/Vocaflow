// apps/web/src/components/csat/judgment/__tests__/summary-pilot.pc.test.tsx
// U02-SUMMARY-EXACT-PILOT-20261101 — PC(1280 · 1440) 통제 실행. 실제 bound-item loader 가 실 입력 스냅숏(r-summary-pilot.input.json)으로 만든
// 문항을 공유 화면과 같은 부모(TypeJudgment stages={['first']})에 넘겨 실제 SummaryTool 을 chromium 에서 조작한다:
// (A)/(B) 후보 → 지지/반박 문장 잇기(키보드) → 조합 위치 → 명시적 해설 보기 → 내 선택 대 해설 대조. 초점 표시 · 44px 버튼 · 가로 넘침도 잰다.
// 해설은 실제 제품 provider(judgmentRouteProvider)가 부르는 fetch 를 대역으로 받는다 — 응답은 수용된 해설(r-summary.reveal.json)이며
// route-summary-pilot.test.ts 가 실제 route · loader · loadJudgmentReveal 이 같은 값을 냄을 보인다. 실제 POST · Auth · DB 없음.
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import pilotInput from '@/lib/csat/judgment/fixtures/r-summary-pilot.input.json'
import accepted from '@/lib/csat/judgment/fixtures/r-summary.reveal.json'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/csat/lecture/store', () => ({ lectureMeta: () => null }))

import { loadBoundJudgmentItem } from '@/app/api/csat/item/[slug]/judgment/bound-item'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }

type Input = { item: Record<string, unknown> & { id: string }; units: Record<string, unknown>; inputHash: string; analyses: unknown[] }
const real = pilotInput as unknown as Input
function db() {
  const q = (data: unknown) => {
    const chain: Record<string, unknown> = {}
    for (const k of ['select', 'eq', 'limit']) chain[k] = () => chain
    chain.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(ok)
    return chain
  }
  return {
    from: (t: string) => q(t === 'csat_items' ? [real.item] : real.analyses),
    rpc: async (fn: string) => (fn.startsWith('csat_ec_') ? { data: [], error: null } : fn === 'csat_current_units_many' ? { data: [real.units], error: null } : { data: real.inputHash, error: null }),
  } as never
}

const WIDTH = Number(process.env.U02S_WIDTH ?? 1280)
const SHOTS = process.env.U02S_SHOTS
const shot = (page: Page, name: string) => (SHOTS ? page.screenshot({ path: path.join(SHOTS, `pc-${WIDTH}-${name}.png`), fullPage: true }) : Promise.resolve())

let browser: Browser
let server: http.Server
let url = ''
let firstInput = ''

beforeAll(async () => {
  const out = await loadBoundJudgmentItem(db(), 'H1906G1#40', 3)
  if (!out.item) throw new Error(`파일럿 문항을 만들지 못함: ${out.reason}`)
  firstInput = JSON.stringify(out.item)
  const reveal = JSON.stringify((accepted as unknown as { reveal: unknown[] }).reveal[0])
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'u02s-'))
  fs.writeFileSync(
    path.join(dir, 'entry.tsx'),
    `
import { createRoot } from 'react-dom/client'
import { TypeJudgment } from '@/components/csat/judgment/TypeJudgment'
import { judgmentRouteProvider } from '@/lib/csat/judgment/provider'
const item = ${firstInput}
window.__posts = []
// 제품 provider 의 fetch 만 대역 — 요청을 적어 두고 수용된 해설을 돌려준다(원장 · 인증 · 관문은 route 테스트가 본다)
window.fetch = async (u, init) => {
  window.__posts.push({ url: String(u), body: JSON.parse(init?.body ?? 'null') })
  return new Response(JSON.stringify({ ok: true, exposureId: 91, judgment: ${reveal} }), { status: 200, headers: { 'content-type': 'application/json' } })
}
const reveal = judgmentRouteProvider('H1906G1-40')
createRoot(document.getElementById('root')).render(<main style={{ maxWidth: 1120, margin: '0 auto', padding: 24 }}><TypeJudgment item={item} reveal={reveal} stages={['first']} /></main>)
`,
  )
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')],
    bundle: true,
    outdir: dir,
    entryNames: 'app',
    format: 'esm',
    jsx: 'automatic',
    logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.module.css': 'local-css', '.css': 'empty' },
    alias: { '@': path.join(web, 'src') },
  })
  // 실제 CSAT 문항 화면의 색 · 치수 — 토큰 + CSAT 스킨(:root[data-skin]:has([data-design-scope="csat"]) 에 --t1 · --bd 등이 걸린다)
  const src = path.join(web, '../../packages/design-tokens/src')
  const sheets = ['tokens.css', 'skins/csat-reference.css', 'skins/csat-app.css'].map((f, i) => {
    fs.writeFileSync(path.join(dir, `s${i}.css`), fs.readFileSync(path.join(src, f), 'utf8').replace(/@import [^;]+;/g, ''))
    return `<link rel="stylesheet" href="s${i}.css">`
  })
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko" data-skin="csat"><head><meta charset="utf-8">${sheets.join('')}<link rel="stylesheet" href="app.css"></head><body style="margin:0"><div id="root" data-design-scope="csat"></div><script type="module" src="app.js"></script></body></html>`)
  server = http.createServer((q, s) => {
    const f = path.join(dir, new URL(q.url ?? '/', 'http://x').pathname.slice(1) || 'index.html')
    if (!f.startsWith(dir) || !fs.existsSync(f)) return void (s.writeHead(404), s.end())
    s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' })
    fs.createReadStream(f).pipe(s)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}/index.html`
  browser = await chromium.launch()
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

/** 실제 Tab 이동으로만 대상에 닿는다(포커스 순서 · :focus-visible 를 함께 확인) */
async function tabTo(page: Page, selector: string) {
  for (let i = 0; i < 120; i++) {
    if (await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, selector)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`Tab 으로 닿지 못함: ${selector}`)
}

type W = { __posts: { url: string; body: Record<string, unknown> }[] }
const posts = (page: Page) => page.evaluate(() => (window as unknown as W).__posts)
const focusRing = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const cs = getComputedStyle(el)
    const ring = cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px' ? 'outline' : cs.boxShadow !== 'none' ? 'shadow' : 'none'
    return `${ring}:${el.getAttribute('data-unit') ?? el.getAttribute('data-cand') ?? el.textContent?.slice(0, 12)}`
  })

describe(`SummaryTool 파일럿 — PC ${WIDTH} 실제 부모 + 실제 도구`, () => {
  it('첫 입력에 정답 · 정답 해시 · 해설 없음', () => {
    expect(firstInput).not.toMatch(/"answer"|"answers"|answerHash|28fcf8f3|choice_analysis|answer_locus|design_intent|why_correct|verdict/)
  })

  it('A/B → 지지/반박 → 조합 → 명시 해설 → 내 선택 대 해설 대조 · 키보드 · 초점 · 44px · 넘침', async () => {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
    await page.goto(url)
    await page.waitForSelector('[data-summary="true"]', { timeout: 10_000 }).catch((e) => {
      throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
    })
    expect(await page.locator('[data-reveal-body]').count()).toBe(0)
    expect(await page.evaluate(() => document.body.innerHTML)).not.toMatch(/why_correct|verdict|정답 ②/)
    await shot(page, '1-initial')

    // (A) effective — 키보드로 고르고 지지 문장 u8 · 반박 문장 u7 을 잇는다(먼저 Tab 으로 키보드 조작 상태 — :focus-visible 판정)
    await tabTo(page, 'button[data-cand="A:effective"]')
    expect(await focusRing(page)).not.toMatch(/^none:/)
    await page.keyboard.press('Enter')
    await page.waitForSelector('[data-workbench]')
    await tabTo(page, '[data-unit="u8"]')
    expect(await focusRing(page)).not.toMatch(/^none:/)
    await page.keyboard.press('Enter')
    await tabTo(page, 'button[data-rel="refute"]')
    await page.keyboard.press('Space')
    await tabTo(page, '[data-unit="u7"]')
    await page.keyboard.press(' ')
    expect(await page.getAttribute('[data-unit="u8"]', 'aria-pressed')).toBe('true')
    expect(await page.getAttribute('[data-unit="u7"]', 'aria-pressed')).toBe('true')
    expect(await page.textContent('[data-workbench]')).toMatch(/지지[\s\S]*8번 문장[\s\S]*반박[\s\S]*7번 문장/)
    await shot(page, '2-A-support-refute')

    // (B) success — 지지 u9
    await tabTo(page, 'button[data-cand="B:success"]')
    await page.keyboard.press('Enter')
    await tabTo(page, 'button[data-rel="support"]')
    await page.keyboard.press('Enter')
    await page.click('[data-unit="u9"]')
    expect(await page.getAttribute('[data-combo]', 'data-combo')).toBe('2')
    expect(await page.getAttribute('[data-choice="2"]', 'aria-current')).toBe('true')
    await shot(page, '3-combination')

    // 44px · 넘침 — 해설 전
    const geo = await page.evaluate(() => {
      const small = [...document.querySelectorAll('button')].filter((b) => {
        const r = b.getBoundingClientRect()
        return r.width > 0 && (r.height < 44 || r.width < 44)
      }).map((b) => b.textContent)
      const de = document.documentElement
      return { small, overflowX: de.scrollWidth - de.clientWidth }
    })
    expect(geo.small).toEqual([])
    expect(geo.overflowX).toBeLessThanOrEqual(0)

    // 아직 해설 요청 없음 — 명시적으로 누를 때만
    expect(await posts(page)).toEqual([])
    await tabTo(page, 'button[data-reveal]')
    expect(await focusRing(page)).not.toMatch(/^none:/)
    await page.keyboard.press('Enter')
    await page.waitForSelector('[data-reveal-body]')
    const ps = await posts(page)
    expect(ps).toHaveLength(1)
    expect(ps[0].url).toBe('/api/csat/item/H1906G1-40/judgment')
    expect(Object.keys(ps[0].body).sort()).toEqual(['analysisVersion', 'clientExposureId', 'source'])
    expect(ps[0].body).toMatchObject({ analysisVersion: 3, source: 'judgment_scene' })

    // 내 선택 대 해설 대조 — 고른 조합(②)이 보존되고 해설 정답 낱말과 칸별로 대조된다
    const cmp = await page.evaluate(() =>
      [...document.querySelectorAll('[data-reveal-body] tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent?.trim())),
    )
    expect(cmp).toEqual([
      ['(A)', 'effective', 'effective', '= 같음'],
      ['(B)', 'success', 'success', '= 같음'],
    ])
    expect(await page.locator('[data-reveal-choice]').count()).toBe(5)
    expect(await page.textContent('[data-reveal-body]')).toContain('겹침')
    expect(await page.getAttribute('[data-choice="2"]', 'aria-current')).toBe('true')
    const after = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(after).toBeLessThanOrEqual(0)
    await shot(page, '4-revealed-compare')
    // 도구 쪽 판단 칸은 자체 스크롤이라 전체 화면 캡처에 다 안 들어온다 — 대조 영역만 따로 남긴다
    if (SHOTS) await page.locator('[data-reveal-body]').screenshot({ path: path.join(SHOTS, `pc-${WIDTH}-5-compare-table.png`) })
    expect(errors).toEqual([])
    await page.close()
  }, 90_000)
})
