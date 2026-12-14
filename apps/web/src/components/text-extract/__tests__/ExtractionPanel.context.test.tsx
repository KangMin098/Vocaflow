// apps/web/src/components/text-extract/__tests__/ExtractionPanel.context.test.tsx
// T-0350 — 추출 패널은 지금 보이는 글(본문 · textId · ownerId)의 단어 · 예문만 담는다. 실제 ExtractionPanel 을 브라우저(chromium)에 마운트해
// 반례를 하나씩 재현한다: 완료 A→B 즉시 숨김 · 진행 중 A→B→A 옛 응답 거부 · textId/ownerId 변경 무효화 · 저장 getUser 대기 중 전환 0 쓰기 ·
// 같은 프레임 두 번 담기 1 쓰기 · 실패 뒤 다시 담기 · 옛 어원/오류/판정 콜백 무시 · 정상 B 저장은 B 예문 + 현재 text_id · 계정 불일치 거부 유지.
// node 환경에 DOM 이 없어 esbuild 로 묶은 실제 컴포넌트를 127.0.0.1 정적 서버 + Playwright chromium 으로 돌린다. Supabase · 학급 조회는 대역(실제 Auth/DB 없음).
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
// esbuild 는 vite 를 거쳐 온다(web 직접 의존 아님) — 쓰는 함수 하나만 타입으로 적는다
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }

const A = 'The ancient mariner navigated treacherous glaciers. Albatross circled overhead in ominous silence.'
const B = 'Quarterly revenue forecasts depend on volatile commodity prices. Aggressive procurement strategies matter.'

const SUPABASE_DOUBLE = `
const w = globalThis
w.__db = { calls: [], upserts: [] }
w.__hold = {}
w.__pending = {}
w.__fail = {}
let rootCall = 0
const gate = (kind, value) => {
  if (!w.__hold[kind]) return Promise.resolve(value)
  return new Promise((res) => { (w.__pending[kind] ??= []).push(() => res(value)) })
}
w.__release = (kind) => { const q = w.__pending[kind] ?? []; w.__pending[kind] = []; q.forEach((f) => f()) }
const empty = { data: [], error: null }
function rootsChain() {
  const n = ++rootCall
  const p = { select: () => p, in: (_c, words) => gate('roots', { data: words.map((x) => ({ word: x, word_roots: { root: 'ROOT' + n, gloss_ko: 'g' } })), error: null }) }
  return p
}
const client = {
  auth: { getUser: () => { w.__db.calls.push('getUser'); return gate('getUser', { data: { user: { id: 'u1' } }, error: null }) } },
  from: (t) => {
    if (t === 'word_root_links') return rootsChain()
    if (t === 'vocabularies') return { upsert: (rows) => { w.__db.upserts.push(rows); return gate('upsert', w.__fail.upsert ? { error: { message: '저장 실패(대역)' }, count: null } : { error: null, count: rows.length }) } }
    return { select: () => ({ in: () => Promise.resolve(empty) }) }
  },
  rpc: (fn, args) => {
    w.__db.calls.push(fn)
    if (fn === 'extract_vocabulary_for_user_v2') {
      const pref = ['mariner', 'albatross', 'glaciers', 'revenue', 'commodity', 'procurement']
      const rows = [...args.p_words.filter((x) => pref.includes(x)), ...args.p_words.filter((x) => !pref.includes(x))].slice(0, 3).map((x, i) => ({ word: x, matched_via_surface: x, meaning_ko: x + ' 뜻', composite_score: 10 - i, pos: 'noun', cefr_level: 'B2', v_level: 6, text_v_level: 4, user_v_level: 0, v_threshold: 5, auto_n: 3, total_candidates: args.p_words.length, strategy_used: 'text', score_breakdown: { track_boost: 0, gap: 1, freq: 1, form: 0 }, evaluation: {} }))
      return gate('extract', w.__fail.extract ? { data: null, error: { message: 'A 추출 오류(대역)' } } : { data: rows, error: null })
    }
    if (fn === 'set_word_familiarity') return gate('familiarity', { error: w.__fail.familiarity ? { message: 'x' } : null })
    if (fn === 'unresolved_dict_words') return gate('unresolved', { data: [], error: null })
    return Promise.resolve({ data: null, error: null })
  },
}
export function createClient() { return client }
`
const CLASS_DOUBLE = `export async function fetchTeacherClasses() { return { classes: [] } }`
const ENTRY = `
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ExtractionPanel } from '@/components/text-extract/ExtractionPanel'
import { ToastProvider } from '@/components/ui/Toast'
const texts = { A: ${JSON.stringify(A)}, B: ${JSON.stringify(B)} }
window.__saved = []
function App() {
  const [c, setC] = useState({ t: 'A', id: 't1', owner: undefined })
  // flushSync — 전환 직후 같은 작업 안에서 DOM 을 읽어 「그리기 전」 상태를 본다
  window.__setCtx = (t, id, owner) => flushSync(() => setC({ t, id, owner }))
  return <ToastProvider><ExtractionPanel text={texts[c.t]} textId={c.id} ownerId={c.owner} defaultStrategy="text" onSaved={(n) => window.__saved.push(n)} /></ToastProvider>
}
const root = createRoot(document.getElementById('root'))
root.render(<App />)
window.__unmount = () => flushSync(() => root.unmount())
// 화면에서 사라진 뒤에도 남아 있는 옛 손잡이(React props 의 onClick)를 잡아 둔다 — 지난 맥락에서 불려도 쓰지 않아야 한다
window.__grab = () => {
  const props = (el) => el && el[Object.keys(el).find((k) => k.startsWith('__reactProps'))]
  const save = [...document.querySelectorAll('button')].find((b) => /개 담기/.test(b.textContent ?? ''))
  const known = document.querySelector('button[aria-label$="알아요 — 추출에서 제외"]')
  window.__old = { save: props(save)?.onClick, known: props(known)?.onClick }
  return Boolean(window.__old.save && window.__old.known)
}
window.__fireOld = () => { window.__old.save?.(); window.__old.known?.() }
`

const WIDTH = Number(process.env.T0350_WIDTH ?? 1280)
const SHOTS = process.env.T0350_SHOTS
const shot = (page: Page, name: string) => (SHOTS ? page.screenshot({ path: path.join(SHOTS, `pc-${WIDTH}-${name}.png`), fullPage: true }) : Promise.resolve())

let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0350-'))
  fs.writeFileSync(path.join(dir, 'supabase.ts'), SUPABASE_DOUBLE)
  fs.writeFileSync(path.join(dir, 'classes.ts'), CLASS_DOUBLE)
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
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.css': 'empty' },
    alias: {
      '@/lib/supabase/client': path.join(dir, 'supabase.ts'),
      '@/lib/teacher/class-actions': path.join(dir, 'classes.ts'),
      // 기준 재현용(선택) — T0350_PANEL_SOURCE 로 고정 ref 의 패널 파일을 넣으면 같은 반례가 그 코드에서 실패하는 것을 본다
      ...(process.env.T0350_PANEL_SOURCE ? { '@/components/text-extract/ExtractionPanel': path.resolve(process.env.T0350_PANEL_SOURCE) } : {}),
      'server-only': path.join(web, 'src/test/server-only-stub.ts'),
      'node:async_hooks': path.join(web, 'src/test/async-hooks-stub.ts'),
      '@': path.join(web, 'src'),
    },
  })
  // 화면 확인용(선택) — T0350_CSS 로 실제 globals.css + Tailwind 결과를 넣으면 스크린숏이 실제 스타일로 그려진다
  const css = process.env.T0350_CSS ? (fs.copyFileSync(process.env.T0350_CSS, path.join(dir, 'app.css')), '<link rel="stylesheet" href="app.css">') : ''
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8">${css}</head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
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

async function fresh(): Promise<Page> {
  // PC 1280 기본 · T0350_WIDTH=1440 으로 같은 반례를 다른 폭에서 · T0350_SHOTS=<dir> 이면 화면을 남긴다
  const page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(url)
  await page.waitForSelector('button:has-text("추출 분석")', { timeout: 10_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  ;(page as Page & { __errors: string[] }).__errors = errors
  return page
}
const extract = async (page: Page) => {
  await page.click('button:has-text("추출 분석")')
  await page.waitForSelector('button:has-text("개 담기")')
}
const body = (page: Page) => page.evaluate(() => document.body.textContent ?? '')
const settle = (page: Page) => page.evaluate(() => new Promise((r) => setTimeout(r, 50)))

const writes = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __db: { calls: string[]; upserts: unknown[] } }
    return { upserts: w.__db.upserts.length, familiarity: w.__db.calls.filter((c) => c === 'set_word_familiarity').length }
  })

describe('ExtractionPanel — 맥락에 묶인 결과 · 안전한 담기 (마운트 · chromium)', () => {
  it('지난 맥락의 손잡이(담기 · 알아요)를 새 맥락 커밋 뒤 / 언마운트 뒤에 불러도 쓰기 0 · 판정 RPC 0', async () => {
    const page = await fresh()
    await extract(page)
    expect(await page.evaluate(() => (window as unknown as { __grab: () => boolean }).__grab())).toBe(true)
    await page.evaluate(() => { const w = window as unknown as { __setCtx: (t: string, id: string) => void; __fireOld: () => void }; w.__setCtx('B', 't1'); w.__fireOld() })
    await settle(page)
    expect(await writes(page)).toEqual({ upserts: 0, familiarity: 0 })
    // 언마운트 뒤
    await page.evaluate(() => { const w = window as unknown as { __setCtx: (t: string, id: string) => void }; w.__setCtx('A', 't1') })
    await extract(page)
    await page.evaluate(() => { const w = window as unknown as { __grab: () => boolean; __unmount: () => void; __fireOld: () => void }; w.__grab(); w.__unmount(); w.__fireOld() })
    await settle(page)
    expect(await writes(page)).toEqual({ upserts: 0, familiarity: 0 })
    expect((page as Page & { __errors: string[] }).__errors).toEqual([])
    await page.close()
  }, 60_000)

  it('완료된 A → B 전환: 같은 작업 안(그리기 전)에 A 단어 · 담기 · 인쇄 내보내기가 사라진다', async () => {
    const page = await fresh()
    await extract(page)
    expect(await body(page)).toContain('mariner')
    await shot(page, 'A-extracted')
    const snap = await page.evaluate(() => {
      ;(window as unknown as { __setCtx: (t: string, id: string) => void }).__setCtx('B', 't1')
      const t = document.body.textContent ?? ''
      return { mariner: t.includes('mariner'), save: /개 담기/.test(t), print: t.includes('인쇄'), selected: document.querySelectorAll('[aria-label$="담기 선택"]').length }
    })
    expect(snap).toEqual({ mariner: false, save: false, print: false, selected: 0 })
    await shot(page, 'B-after-switch')
    await page.close()
  }, 60_000)

  it('진행 중 A → B → A: 옛 A 응답은 되살아나지 않는다(옛 오류도 새 화면에 안 뜬다)', async () => {
    const page = await fresh()
    await page.evaluate(() => { (window as unknown as { __hold: Record<string, boolean> }).__hold.extract = true })
    await page.click('button:has-text("추출 분석")')
    await page.waitForFunction(() => (window as unknown as { __pending: Record<string, unknown[]> }).__pending.extract?.length === 1)
    await page.evaluate(() => {
      const w = window as unknown as { __setCtx: (t: string, id: string) => void }
      w.__setCtx('B', 't1')
      w.__setCtx('A', 't1')
    })
    await page.evaluate(() => { const w = window as unknown as { __release: (k: string) => void }; w.__release('extract') })
    await settle(page)
    const t = await body(page)
    expect(t).not.toContain('mariner')
    expect(t).not.toMatch(/개 담기/)
    // 옛 A 요청이 오류로 끝나도 새 화면에 오류가 뜨지 않는다
    await page.evaluate(() => { const w = window as unknown as { __fail: Record<string, boolean>; __setCtx: (t: string, id: string) => void }; w.__fail.extract = true })
    await page.click('button:has-text("추출 분석")')
    await page.waitForFunction(() => (window as unknown as { __pending: Record<string, unknown[]> }).__pending.extract?.length === 1)
    await page.evaluate(() => { const w = window as unknown as { __setCtx: (t: string, id: string) => void; __release: (k: string) => void }; w.__setCtx('B', 't1'); w.__release('extract') })
    await settle(page)
    expect(await body(page)).not.toContain('A 추출 오류')
    await page.close()
  }, 60_000)

  it('같은 본문이어도 textId 또는 ownerId 가 바뀌면 무효화 · 정확히 같은 맥락 재렌더는 유지', async () => {
    const page = await fresh()
    await extract(page)
    const same = await page.evaluate(() => { (window as unknown as { __setCtx: (t: string, id: string) => void }).__setCtx('A', 't1'); return document.body.textContent?.includes('mariner') })
    expect(same).toBe(true)
    const byId = await page.evaluate(() => { (window as unknown as { __setCtx: (t: string, id: string) => void }).__setCtx('A', 't2'); return document.body.textContent?.includes('mariner') })
    expect(byId).toBe(false)
    await extract(page)
    const byOwner = await page.evaluate(() => { (window as unknown as { __setCtx: (t: string, id: string, o: string) => void }).__setCtx('A', 't2', 'u1'); return document.body.textContent?.includes('mariner') })
    expect(byOwner).toBe(false)
    // ownerId 없음(undefined) ↔ null — 같은 본문 · textId 여도 다른 맥락(담기 검사가 둘을 다르게 다룬다)
    await page.evaluate(() => { (window as unknown as { __setCtx: (t: string, id: string, o?: string) => void }).__setCtx('A', 't2', undefined) })
    await extract(page)
    const toNull = await page.evaluate(() => { (window as unknown as { __setCtx: (t: string, id: string, o: null) => void }).__setCtx('A', 't2', null); return { m: document.body.textContent?.includes('mariner'), sel: document.querySelectorAll('[aria-label$="담기 선택"]').length } })
    expect(toNull).toEqual({ m: false, sel: 0 })
    await extract(page)
    const toUndef = await page.evaluate(() => { (window as unknown as { __setCtx: (t: string, id: string, o?: string) => void }).__setCtx('A', 't2', undefined); return document.body.textContent?.includes('mariner') })
    expect(toUndef).toBe(false)
    await page.close()
  }, 60_000)

  it('담기의 getUser 가 기다리는 동안 맥락이 바뀌면 쓰기 0 · onSaved 0', async () => {
    const page = await fresh()
    await extract(page)
    await page.evaluate(() => { (window as unknown as { __hold: Record<string, boolean> }).__hold.getUser = true })
    await page.click('button:has-text("개 담기")')
    await page.waitForFunction(() => (window as unknown as { __pending: Record<string, unknown[]> }).__pending.getUser?.length === 1)
    await page.evaluate(() => { const w = window as unknown as { __setCtx: (t: string, id: string) => void; __release: (k: string) => void }; w.__setCtx('B', 't1'); w.__release('getUser') })
    await settle(page)
    const r = await page.evaluate(() => { const w = window as unknown as { __db: { upserts: unknown[] }; __saved: unknown[] }; return { upserts: w.__db.upserts.length, saved: w.__saved.length } })
    expect(r).toEqual({ upserts: 0, saved: 0 })
    expect(await body(page)).not.toContain('단어장에 추가했어요')
    await page.close()
  }, 60_000)

  it('같은 프레임 두 번 담기 → 쓰기 1 · 실패하면 다시 담을 수 있다', async () => {
    const page = await fresh()
    await extract(page)
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /개 담기/.test(x.textContent ?? '')) as HTMLButtonElement; b.click(); b.click() })
    await page.waitForSelector('text=단어장에 추가했어요')
    expect(await page.evaluate(() => (window as unknown as { __db: { upserts: unknown[] } }).__db.upserts.length)).toBe(1)
    await page.evaluate(() => { (window as unknown as { __fail: Record<string, boolean> }).__fail.upsert = true })
    await page.click('button:has-text("개 담기")')
    // aa934e5b3 — upsert 실패는 DB 원문(여기서는 대역 '저장 실패(대역)')이 아니라 고정 문구(SAVE_FAILED_MESSAGE)로 보인다
    await page.waitForSelector('text=단어를 담지 못했어요')
    expect(await body(page)).not.toContain('저장 실패(대역)')
    await page.evaluate(() => { (window as unknown as { __fail: Record<string, boolean> }).__fail.upsert = false })
    await page.click('button:has-text("개 담기")')
    await settle(page)
    const r = await page.evaluate(() => { const w = window as unknown as { __db: { upserts: unknown[] }; __saved: unknown[] }; return { upserts: w.__db.upserts.length, saved: w.__saved.length } })
    expect(r).toEqual({ upserts: 3, saved: 2 })
    await page.close()
  }, 60_000)

  it('옛 어원 응답 · 옛 판정 실패는 새 추출 결과를 덮지 않는다', async () => {
    const page = await fresh()
    await page.evaluate(() => { (window as unknown as { __hold: Record<string, boolean> }).__hold.roots = true })
    await extract(page)
    await page.evaluate(() => { (window as unknown as { __hold: Record<string, boolean> }).__hold.roots = false })
    // 판정(실패 예정)을 걸어 두고 같은 맥락에서 다시 추출
    await page.evaluate(() => { const w = window as unknown as { __hold: Record<string, boolean>; __fail: Record<string, boolean> }; w.__hold.familiarity = true; w.__fail.familiarity = true })
    await page.click('button[aria-label$="알아요 — 학습에서 제외"], button:has-text("알아요")')
    await extract(page)
    await settle(page)
    expect(await body(page)).toContain('ROOT2')
    await page.evaluate(() => { const w = window as unknown as { __release: (k: string) => void }; w.__release('roots'); w.__release('familiarity') })
    await settle(page)
    const t = await body(page)
    expect(t).toContain('ROOT2')
    expect(t).not.toContain('ROOT1')
    expect(t).not.toContain('판정을 저장하지 못했어요')
    await page.close()
  }, 60_000)

  it('정상 B 담기: B 문장 예문 · 현재 text_id 만 · 계정 불일치는 그대로 거부', async () => {
    const page = await fresh()
    await page.evaluate(() => { (window as unknown as { __setCtx: (t: string, id: string) => void }).__setCtx('B', 't9') })
    await extract(page)
    // 키보드로 담기 — 보이는 초점(외곽선 > 0 또는 그림자 번짐 > 0) · Enter 로 동작
    await page.focus('button:has-text("개 담기")')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    const f = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement
      const cs = getComputedStyle(el)
      const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !/rgba\(.*,\s*0\)$/.test(cs.outlineColor)
      // 여러 겹 그림자 중 하나라도 불투명 · 번짐(blur 또는 spread) > 0 이면 보인다
      const layers = [...cs.boxShadow.matchAll(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+([\d.]+)px)?/g)]
      const shadow = layers.some((m) => !/,\s*0\)$/.test(m[1]) && (parseFloat(m[4]) > 0 || parseFloat(m[5] ?? '0') > 0))
      return { text: el.textContent?.trim(), visible: outline || shadow, h: el.getBoundingClientRect().height, shadow: cs.boxShadow, outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor }
    })
    expect(f.text).toMatch(/개 담기/)
    expect(f.visible).toBe(true)
    await page.keyboard.press('Enter')
    await page.waitForSelector('text=단어장에 추가했어요')
    await shot(page, 'B-saved')
    const rows = await page.evaluate(() => (window as unknown as { __db: { upserts: Array<Array<{ word: string; example_sentence: string; text_id: string }>> } }).__db.upserts[0])
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) {
      expect(r.text_id).toBe('t9')
      expect(B).toContain(r.example_sentence)
      expect(A).not.toContain(r.example_sentence)
    }
    await page.evaluate(() => { (window as unknown as { __setCtx: (t: string, id: string, o: string) => void }).__setCtx('B', 't9', 'someone-else') })
    await extract(page)
    await page.click('button:has-text("개 담기")')
    await page.waitForSelector('text=로그인 상태가 바뀌었어요')
    expect(await page.evaluate(() => (window as unknown as { __db: { upserts: unknown[] } }).__db.upserts.length)).toBe(1)
    expect((page as Page & { __errors: string[] }).__errors).toEqual([])
    await page.close()
  }, 60_000)
})
