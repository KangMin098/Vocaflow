// apps/web/src/components/csat/judgment/__tests__/summary-request-compare.test.tsx
// U02-SUMMARY-ASKED-NOW-COMPARE-20261102 — 해설 요청 순간 (A)/(B) 선택 · 후보어별 지지/반박 · 극성의 깊은 복사본과
// 지금 판단 · 등록 해설 비교. 순수 규칙(r-summary) + 실제 SummaryTool 을 chromium 에 마운트해 선언된 provider 대역으로
// 요청 → 대기 중 조작 → 응답, 같은 프레임 중복 누름, 실패 → 조작 → 재시도, 문항 결속 교체 뒤 늦은 응답, 공개 관문을 잰다.
// 실제 CSS(토큰 + CSAT 스킨 + 모듈 CSS)로 PC 1280/1440(U02S_WIDTH) 비교 단추 · 44px · 초점 · 넘침을 함께 확인한다. 실제 Auth · DB · route 없음.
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
import { initialState, link, pick, setPolarity, snapshotSummary, summaryCompare, summarySnapshotOnRequest } from '@/lib/csat/judgment/r-summary'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/csat/lecture/store', () => ({ lectureMeta: () => null }))

import { loadBoundJudgmentItem } from '@/app/api/csat/item/[slug]/judgment/bound-item'

describe('요청 순간 스냅샷 규칙', () => {
  it('깊은 복사 — 지금 state 의 pick · notes · links 를 공유하지 않는다', () => {
    const cur = setPolarity(link(pick(initialState(), 'A', 'effective'), 'A:effective', 'u8', 'support'), 'A:effective', 'pos')
    const snap = snapshotSummary(cur)
    expect(snap).toEqual(cur)
    expect(snap.pick).not.toBe(cur.pick)
    expect(snap.notes['A:effective']).not.toBe(cur.notes['A:effective'])
    expect(snap.notes['A:effective'].links).not.toBe(cur.notes['A:effective'].links)
    cur.pick.A = 'common'
    cur.notes['A:effective'].links.u7 = 'refute'
    cur.notes['A:effective'].polarity = 'neg'
    expect(snap.pick.A).toBe('effective')
    expect(snap.notes['A:effective']).toEqual({ links: { u8: 'support' }, polarity: 'pos' })
  })
  it('hidden · error 는 새로 복사, loading · shown 은 그 요청 것을 지킨다', () => {
    const a = pick(initialState(), 'A', 'effective')
    const b = pick(initialState(), 'B', 'success')
    const first = summarySnapshotOnRequest(null, a, 'hidden')!
    expect(first).toEqual(a)
    expect(summarySnapshotOnRequest(first, b, 'loading')).toBe(first)
    expect(summarySnapshotOnRequest(first, b, 'shown')).toBe(first)
    expect(summarySnapshotOnRequest(first, b, 'error')).toEqual(b)
  })
  it('비교 — 칸 선택 · 관계 그대로/바꿈/지움/새로 이음 · 극성 변화, 지금 칸에 없는 후보의 기록도 남긴다', () => {
    let asked = pick(initialState(), 'A', 'effective')
    asked = link(asked, 'A:effective', 'u8', 'support')
    asked = link(asked, 'A:effective', 'u7', 'refute')
    asked = link(asked, 'A:effective', 'u3', 'support')
    asked = setPolarity(asked, 'A:effective', 'pos')
    let now = pick(asked, 'A', 'effective') // A 해제
    now = pick(now, 'B', 'success')
    now = link(now, 'A:effective', 'u3', 'support') // 지움
    now = link(now, 'A:effective', 'u7', 'support') // 반박 → 지지
    now = link(now, 'B:success', 'u9', 'support') // 새로
    now = setPolarity(now, 'A:effective', 'neg')
    const c = summaryCompare(asked, now)
    expect(c.picks).toEqual({ A: { asked: 'effective', now: null, changed: true }, B: { asked: null, now: 'success', changed: true } })
    expect(c.relations.map((r) => [r.key, r.unitId, r.asked, r.now, r.change])).toEqual([
      ['A:effective', 'u8', 'support', 'support', 'same'],
      ['A:effective', 'u7', 'refute', 'support', 'changed'],
      ['A:effective', 'u3', 'support', null, 'removed'],
      ['B:success', 'u9', null, 'support', 'added'],
    ])
    expect(c.polarity.map((p) => [p.key, p.asked, p.now, p.change])).toEqual([['A:effective', 'pos', 'neg', 'changed']])
    expect(summaryCompare(initialState(), initialState())).toEqual({ picks: { A: { asked: null, now: null, changed: false }, B: { asked: null, now: null, changed: false } }, relations: [], polarity: [] })
  })
})

// ───────────── 실제 SummaryTool 마운트 ─────────────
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

beforeAll(async () => {
  const out = await loadBoundJudgmentItem(db(), 'H1906G1#40', 3)
  if (!out.item) throw new Error(`파일럿 문항을 만들지 못함: ${out.reason}`)
  const reveal = JSON.stringify((accepted as unknown as { reveal: unknown[] }).reveal[0])
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'u02sc-'))
  fs.writeFileSync(
    path.join(dir, 'entry.tsx'),
    `
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SummaryTool } from '@/components/csat/judgment/SummaryTool'
const base = ${JSON.stringify(out.item)}
const accepted = ${reveal}
// 선언된 provider 대역 — 부를 때마다 기록하고, 테스트가 resolve/reject 를 직접 정한다
window.__calls = []
window.__pending = []
const provider = (it) => { window.__calls.push({ id: it.id, a: it.version.analysisVersion }); return new Promise((res, rej) => window.__pending.push({ res, rej })) }
window.__ok = (i) => window.__pending[i].res(accepted)
window.__fail = (i) => window.__pending[i].rej(new Error('net'))
function App() {
  const [item, setItem] = useState(base)
  window.__rebind = () => setItem({ ...base, version: { ...base.version, unitsHash: base.version.unitsHash + 'x' } })
  return <main style={{ maxWidth: 1120, margin: '0 auto', padding: 24 }}><SummaryTool item={item} reveal={provider} /></main>
}
createRoot(document.getElementById('root')).render(<App />)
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
  server?.closeAllConnections()
  server?.close()
}, 90_000)

type W = { __calls: unknown[]; __ok: (i: number) => void; __fail: (i: number) => void; __rebind: () => void }
async function open() {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(url)
  await page.waitForSelector('[data-summary="true"]', { timeout: 10_000 })
  return { page, errors }
}
const calls = (page: Page) => page.evaluate(() => (window as unknown as W).__calls.length)
const ok = (page: Page, i: number) => page.evaluate((n) => (window as unknown as W).__ok(n), i)
const fail = (page: Page, i: number) => page.evaluate((n) => (window as unknown as W).__fail(n), i)
async function choose(page: Page, key: string) {
  await page.click(`button[data-cand="${key}"]`)
  await page.waitForSelector('[data-workbench]')
}
const rel = (page: Page, r: 'support' | 'refute') => page.click(`button[data-rel="${r}"]`)
const unit = (page: Page, id: string) => page.click(`[data-unit="${id}"]`)
const pol = (page: Page, p: string) => page.click(`button[data-pol="${p}"]`)
const cell = (page: Page, sel: string) => page.evaluate((s) => [...(document.querySelector(s)?.children ?? [])].map((c) => c.textContent?.trim()), sel)

describe(`SummaryTool 요청 당시 · 지금 · 등록 해설 — PC ${WIDTH}`, () => {
  it('공개 전에는 비교 · 정답이 없고, 요청 → 대기 중 조작 → 응답 뒤 당시 값은 요청 순간 그대로', async () => {
    const { page, errors } = await open()
    await choose(page, 'A:effective')
    await unit(page, 'u8') // 지지
    await rel(page, 'refute')
    await unit(page, 'u7') // 반박
    await pol(page, 'pos')
    expect(await page.locator('[data-summary-compare]').count()).toBe(0)
    await page.click('button[data-reveal]')
    expect(await calls(page)).toBe(1)
    // 대기 중 조작 — 지금 값만 바뀐다
    await choose(page, 'A:common')
    await rel(page, 'support')
    await unit(page, 'u9')
    await choose(page, 'A:effective')
    await unit(page, 'u7') // 반박 → 지지
    await rel(page, 'refute')
    await unit(page, 'u8') // 지지 → 반박
    await pol(page, 'pos') // 극성 해제
    await choose(page, 'B:success')
    expect(await page.locator('[data-reveal-body]').count()).toBe(0)
    expect(await page.locator('[data-summary-compare]').count()).toBe(0)
    await ok(page, 0)
    await page.waitForSelector('[data-summary-compare]')
    expect(await calls(page)).toBe(1)
    expect(await cell(page, '[data-compare-pick="A"]')).toEqual(['(A)', 'effective', 'effective', 'effective'])
    expect(await cell(page, '[data-compare-pick="B"]')).toEqual(['(B) · 바뀜', '고르지 않음', 'success', 'success'])
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-compare-rel]')].map((r) => `${r.getAttribute('data-compare-rel')}=${r.getAttribute('data-change')}`))
    expect(rows).toEqual(['A:effective|u8=changed', 'A:effective|u7=changed', 'A:common|u9=added'])
    expect(await page.getAttribute('[data-compare-pol="A:effective"]', 'data-change')).toBe('removed')
    // 지금 칸에 없는 후보(common)의 기록도 구분해 남긴다
    expect(await page.textContent('[data-compare-rel="A:common|u9"]')).toContain('지금 칸에 없음')
    // 등록 해설 · 해설 근거 표시
    expect(await page.textContent('[data-summary-compare]')).toMatch(/해설 요청 당시[\s\S]*지금[\s\S]*등록 해설/)
    expect(await page.textContent('[data-summary-compare]')).not.toMatch(/처음|초기|독립|숙달/)
    await shot(page, '1-compare')

    // 비교 단추 → 지금 원문 근거 강조
    await page.click('[data-compare-rel="A:effective|u8"] button[data-compare-point="u8"]')
    expect(await page.getAttribute('[data-unit="u8"]', 'data-state')).toBe('focus')
    // 키보드로도 — 초점 표시 · 44px
    await page.focus('[data-compare-rel="A:common|u9"] button[data-compare-point="u9"]')
    await page.keyboard.press('Enter')
    expect(await page.getAttribute('[data-unit="u9"]', 'data-state')).toBe('focus')

    // 공개 뒤 조작은 지금 열만 바꾼다
    await choose(page, 'B:failure')
    expect(await cell(page, '[data-compare-pick="B"]')).toEqual(['(B) · 바뀜', '고르지 않음', 'failure', 'success'])
    expect(await cell(page, '[data-compare-pick="A"]')).toEqual(['(A)', 'effective', 'effective', 'effective'])
    const geo = await page.evaluate(() => {
      const small = [...document.querySelectorAll('[data-summary-compare] button')].filter((b) => {
        const r = b.getBoundingClientRect()
        return r.width > 0 && (r.height < 44 || r.width < 44)
      }).map((b) => b.textContent)
      const de = document.documentElement
      const box = document.querySelector('[data-summary-compare]') as HTMLElement
      return { small, overflowX: de.scrollWidth - de.clientWidth, boxOverflow: box.scrollWidth - box.clientWidth }
    })
    expect(geo).toEqual({ small: [], overflowX: 0, boxOverflow: 0 })
    if (SHOTS) await page.locator('[data-summary-compare]').screenshot({ path: path.join(SHOTS, `pc-${WIDTH}-2-compare-table.png`) })
    expect(errors).toEqual([])
    await page.close()
  }, 90_000)

  it('같은 프레임 중복 누름(click · Enter · Space)은 호출 1회 · 스냅샷을 덮지 않는다, 아무것도 안 고른 당시도 그대로', async () => {
    const { page, errors } = await open()
    await page.evaluate(() => {
      const b = document.querySelector('button[data-reveal]') as HTMLButtonElement
      b.click()
      b.click()
      b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      b.click()
    })
    await page.focus('button[data-reveal]').catch(() => undefined)
    await page.keyboard.press('Space').catch(() => undefined)
    expect(await calls(page)).toBe(1)
    await choose(page, 'A:effective')
    await unit(page, 'u8')
    await ok(page, 0)
    await page.waitForSelector('[data-summary-compare]')
    expect(await calls(page)).toBe(1)
    expect(await cell(page, '[data-compare-pick="A"]')).toEqual(['(A) · 바뀜', '고르지 않음', 'effective', 'effective'])
    expect(await page.getAttribute('[data-compare-rel="A:effective|u8"]', 'data-change')).toBe('added')
    expect(errors).toEqual([])
    await page.close()
  }, 60_000)

  it('실패 → 조작 → 재시도는 그때 값을 새로 복사한다', async () => {
    const { page, errors } = await open()
    await choose(page, 'A:effective')
    await page.click('button[data-reveal]')
    await fail(page, 0)
    await page.waitForSelector('[data-reveal-status="error"]')
    expect(await page.locator('[data-summary-compare]').count()).toBe(0)
    await choose(page, 'A:discouraging')
    await unit(page, 'u7')
    await page.click('button[data-reveal]')
    expect(await calls(page)).toBe(2)
    await choose(page, 'B:failure')
    await ok(page, 1)
    await page.waitForSelector('[data-summary-compare]')
    expect(await cell(page, '[data-compare-pick="A"]')).toEqual(['(A)', 'discouraging', 'discouraging', 'effective'])
    expect(await cell(page, '[data-compare-pick="B"]')).toEqual(['(B) · 바뀜', '고르지 않음', 'failure', 'success'])
    expect(await page.getAttribute('[data-compare-rel="A:discouraging|u7"]', 'data-change')).toBe('same')
    expect(errors).toEqual([])
    await page.close()
  }, 60_000)

  it('결속 교체 — 당시 · 지금 모두 지워지고 이전 요청의 늦은 응답이 새 결속에 나타나지 않는다', async () => {
    const { page, errors } = await open()
    await choose(page, 'A:effective')
    await page.click('button[data-reveal]')
    await page.evaluate(() => (window as unknown as W).__rebind())
    await page.waitForFunction(() => !document.querySelector('[data-workbench]'))
    await ok(page, 0)
    await page.waitForTimeout(200)
    expect(await page.locator('[data-reveal-body]').count()).toBe(0)
    expect(await page.locator('[data-summary-compare]').count()).toBe(0)
    expect(await page.getAttribute('button[data-cand="A:effective"]', 'aria-pressed')).toBe('false')
    expect(errors).toEqual([])
    await page.close()
  }, 60_000)
})
