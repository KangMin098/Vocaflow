// apps/web/src/components/csat/diagnosis/__tests__/RecordModal.draft-context.test.tsx
// U02 — 시험 기록 답안은 고른 회차에 묶인다. 실제 RecordModal 을 브라우저(chromium)에 마운트해 반례를 재현한다:
// A 답안 → B 선택이면 빈 답안 · 저장 잠김 · A→B→A 되살림 없음 · 종류/학년 변경 초기화 · 같은 회차 재렌더/탭 왕복 유지 ·
// 응시일/다시 푼 기출 편집 유지 · 실패 뒤 다시 저장은 같은 clientKey · 새 회차는 새 clientKey · B 저장은 B 답안과 기존 필드만 ·
// 같은 프레임 두 번 저장 1 POST · 맥락이 바뀐 뒤 늦게 온 옛 응답은 새 초안을 완료로 만들지 않는다.
// node 환경에 DOM 이 없어 esbuild 로 묶은 실제 컴포넌트를 127.0.0.1 정적 서버 + Playwright chromium 으로 돌린다.
// fetch · router · analytics 는 대역이다(실제 네트워크 POST · Auth · DB 없음). 응답은 테스트가 직접 풀어 주는 지연 응답이다.
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
// esbuild 는 vite 를 거쳐 온다(web 직접 의존 아님) — 쓰는 함수 하나만 타입으로 적는다
const esbuild = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }

const EXAMS = [
  { id: 'H1-A', label: '2025 고1 3월 학평', organizer: 'edu_office', kind: 'hakpyeong', grade: 1, year: 2025, month: 3 },
  { id: 'H1-B', label: '2024 고1 6월 학평', organizer: 'edu_office', kind: 'hakpyeong', grade: 1, year: 2024, month: 6 },
  { id: 'H2-C', label: '2025 고2 3월 학평', organizer: 'edu_office', kind: 'hakpyeong', grade: 2, year: 2025, month: 3 },
  { id: 'M-D', label: '2025 6월 모평', organizer: 'kice', kind: 'mock', grade: 3, year: 2025, month: 6 },
]

const NAV_DOUBLE = `
const w = globalThis
w.__nav = { push: [], refresh: 0, replace: [] }
const router = { push: (h) => w.__nav.push.push(h), refresh: () => { w.__nav.refresh++ }, replace: (h) => w.__nav.replace.push(h), back: () => {}, prefetch: () => {} }
export function useRouter() { return router }
`
const LINK_DOUBLE = `
import { createElement } from 'react'
export default function Link({ href, children, prefetch, ...rest }) { return createElement('a', { href, ...rest }, children) }
`
const TRACK_DOUBLE = `export function track(e) { (globalThis.__tracked ??= []).push(e) }`
const ENTRY = `
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { RecordModal } from '@/components/csat/diagnosis/RecordModal'
const EXAMS = ${JSON.stringify(EXAMS)}
window.__posts = []
window.__pending = []
// fetch 대역 — 요청을 적어 두고 테스트가 __respond 로 풀 때까지 기다린다
window.fetch = (url, init) => {
  window.__posts.push({ url: String(url), method: init?.method, body: JSON.parse(init?.body ?? 'null') })
  return new Promise((res) => {
    window.__pending.push((ok, json) => res({ ok, status: ok ? 200 : 400, json: async () => json }))
  })
}
window.__respond = (i, ok, json) => { const f = window.__pending[i]; window.__pending[i] = null; f?.(ok, json) }
function App() {
  const [p, setP] = useState({ exams: EXAMS, endpoint: undefined, userId: undefined })
  window.__setProps = (patch) => flushSync(() => setP((q) => ({ ...q, ...patch, exams: patch.exams ?? [...q.exams] })))
  window.__examsWithout = (id) => EXAMS.filter((e) => e.id !== id)
  return <RecordModal exams={p.exams} today="2026-11-01" closeHref="/csat/diagnosis" diagnosisBase="/csat/diagnosis" endpoint={p.endpoint} userId={p.userId} />
}
createRoot(document.getElementById('root')).render(<App />)
`

const WIDTH = Number(process.env.U02_WIDTH ?? 1280)
const SHOTS = process.env.U02_SHOTS
const shot = (page: Page, name: string) => (SHOTS ? page.screenshot({ path: path.join(SHOTS, `pc-${WIDTH}-${name}.png`) }) : Promise.resolve())

let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'u02-'))
  fs.writeFileSync(path.join(dir, 'nav.ts'), NAV_DOUBLE)
  fs.writeFileSync(path.join(dir, 'link.ts'), LINK_DOUBLE)
  fs.writeFileSync(path.join(dir, 'track.ts'), TRACK_DOUBLE)
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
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
    // board.module.css 는 실제 클래스 이름 지도로 묶는다 — app.css 로 나와 스크린숏이 실제 모달 스타일로 그려진다
    loader: { '.module.css': 'local-css', '.css': 'empty' },
    alias: {
      'next/navigation': path.join(dir, 'nav.ts'),
      'next/link': path.join(dir, 'link.ts'),
      '@/lib/analytics/client': path.join(dir, 'track.ts'),
      // 기준 재현용(선택) — U02_MODAL_SOURCE 로 고정 ref 의 모달 파일을 넣으면 같은 반례가 그 코드에서 실패하는 것을 본다
      ...(process.env.U02_MODAL_SOURCE ? { '@/components/csat/diagnosis/RecordModal': path.resolve(process.env.U02_MODAL_SOURCE) } : {}),
      '@': path.join(web, 'src'),
    },
  })
  // 실제 화면과 같은 치수 — 토큰 + CSAT 스킨(모달 높이 --csat-modal-h 가 여기서 온다). 스킨은 :root[data-skin]:has([data-design-scope="csat"]) 에 걸린다
  const src = path.join(web, '../../packages/design-tokens/src')
  const sheets = ['tokens.css', 'skins/csat-reference.css', 'skins/csat-app.css'].map((f, i) => {
    fs.writeFileSync(path.join(dir, `s${i}.css`), fs.readFileSync(path.join(src, f), 'utf8').replace(/@import [^;]+;/g, ''))
    return `<link rel="stylesheet" href="s${i}.css">`
  })
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko" data-skin="csat"><head><meta charset="utf-8">${sheets.join('')}<link rel="stylesheet" href="app.css"></head><body><div id="root" data-design-scope="csat"></div><script type="module" src="app.js"></script></body></html>`)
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

type Post = { url: string; method: string; body: Record<string, unknown> & { choices: Record<string, number | null>; clientKey: string } }
type W = {
  __posts: Post[]
  __respond: (i: number, ok: boolean, json: unknown) => void
  __setProps: (p: Record<string, unknown>) => void
  __examsWithout: (id: string) => unknown[]
  __nav: { push: string[]; refresh: number; replace: string[] }
  __tracked?: unknown[]
}

async function fresh(): Promise<Page> {
  // PC 1280 기본 · U02_WIDTH=1440 으로 같은 반례를 다른 폭에서 · U02_SHOTS=<dir> 이면 화면을 남긴다
  const page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  // 바깥 네트워크는 막는다 — 실제 POST 가 나갈 길이 없다
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.goto(url)
  await page.waitForSelector('#dx-modal-title', { timeout: 10_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  ;(page as Page & { __errors: string[] }).__errors = errors
  return page
}
const errorsOf = (page: Page) => (page as Page & { __errors: string[] }).__errors
const selects = (page: Page) => page.locator('select')
const pickGroup = (page: Page, g: string) => selects(page).nth(0).selectOption(g)
const pickGrade = (page: Page, g: number) => selects(page).nth(1).selectOption(String(g))
const pickExam = (page: Page, id: string) => page.locator('select:has(option[value=""])').selectOption(id)
const examTab = (page: Page) => page.click('nav[aria-label="기록 단계"] button:has-text("시험")')
const sheetTab = (page: Page) => page.click('nav[aria-label="기록 단계"] button:has-text("답안")')
const bubble = (page: Page, no: number, v: number) => page.click(`button[aria-label="${no}번 ${v}"]`)
const chosen = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('button[role="radio"][aria-checked="true"]')].map((b) => b.getAttribute('aria-label')))
const saveBtn = (page: Page) => page.locator('button:has-text("채점하고 저장"), button:has-text("채점하는 중")')
const posts = (page: Page) => page.evaluate(() => (window as unknown as W).__posts)
const respond = (page: Page, i: number, ok: boolean, json: unknown) => page.evaluate(([i, ok, json]) => (window as unknown as W).__respond(i as number, ok as boolean, json), [i, ok, json] as const)
const settle = (page: Page) => page.evaluate(() => new Promise((r) => setTimeout(r, 50)))
const OK = { sessionId: 's1', raw: 80, grade: 2, wrong: [3], ready: true }

/** A 회차를 고르고 답안 탭에서 1번 3 · 2번 4 를 적는다 */
async function answerA(page: Page) {
  await pickExam(page, 'H1-A')
  await sheetTab(page)
  await bubble(page, 1, 3)
  await bubble(page, 2, 4)
  expect(await chosen(page)).toEqual(['1번 3', '2번 4'])
}

describe('RecordModal — 답안 초안은 고른 회차에 묶인다 (마운트 · chromium)', () => {
  it('A 답안 → B 선택: 답안이 비고 저장이 잠기며, B 를 적으면 B 회차 · B 답안만 POST 한다', async () => {
    const page = await fresh()
    await answerA(page)
    await shot(page, 'A-answered')
    await examTab(page)
    await pickExam(page, 'H1-B')
    await shot(page, 'B-exam-tab')
    await sheetTab(page)
    expect(await chosen(page)).toEqual([])
    expect(await saveBtn(page).isDisabled()).toBe(true)
    expect(await page.locator('nav[aria-label="기록 단계"] button:has-text("답안")').textContent()).toBe('답안')
    await shot(page, 'B-sheet-blank')
    await bubble(page, 5, 1)
    expect(await saveBtn(page).isDisabled()).toBe(false)
    await saveBtn(page).click()
    const [p] = await posts(page)
    expect(p.url).toBe('/api/csat/diagnosis/sessions')
    expect(p.method).toBe('POST')
    expect(Object.keys(p.body).sort()).toEqual(['choices', 'clientKey', 'examId', 'mode', 'takenAt'])
    expect(p.body.examId).toBe('H1-B')
    expect(p.body.mode).toBe('live')
    expect(p.body.takenAt).toBe('2026-11-01')
    expect(Object.keys(p.body.choices)).toHaveLength(45)
    expect(Object.entries(p.body.choices).filter(([, v]) => v != null)).toEqual([['5', 1]])
    expect(errorsOf(page)).toEqual([])
    await page.close()
  }, 60_000)

  it('A → B → A: 앞선 A 답안이 되살아나지 않는다', async () => {
    const page = await fresh()
    await answerA(page)
    await examTab(page)
    await pickExam(page, 'H1-B')
    await pickExam(page, 'H1-A')
    await sheetTab(page)
    expect(await chosen(page)).toEqual([])
    expect(await saveBtn(page).isDisabled()).toBe(true)
    await page.close()
  }, 60_000)

  it('종류 · 학년 변경은 회차를 지우고 답안 초안도 지운다', async () => {
    const page = await fresh()
    await answerA(page)
    await examTab(page)
    await pickGrade(page, 2)
    expect(await page.locator('#dx-modal-title').textContent()).toBe('새 시험 기록')
    await pickGrade(page, 1)
    await pickExam(page, 'H1-A')
    await sheetTab(page)
    expect(await chosen(page)).toEqual([])
    await bubble(page, 1, 3)
    await examTab(page)
    await pickGroup(page, 'mock')
    await pickExam(page, 'M-D')
    await sheetTab(page)
    expect(await chosen(page)).toEqual([])
    await page.close()
  }, 60_000)

  it('같은 회차 재렌더 · 탭 왕복 · 응시일 · 다시 푼 기출 편집은 답안을 지키고 그 값으로 보낸다', async () => {
    const page = await fresh()
    await answerA(page)
    await page.evaluate(() => (window as unknown as W).__setProps({}))
    expect(await chosen(page)).toEqual(['1번 3', '2번 4'])
    await examTab(page)
    await pickExam(page, 'H1-A')
    await page.fill('input[type="date"]', '2026-10-20')
    await page.click('button[role="switch"]')
    await sheetTab(page)
    expect(await chosen(page)).toEqual(['1번 3', '2번 4'])
    await saveBtn(page).click()
    const [p] = await posts(page)
    expect(p.body).toMatchObject({ examId: 'H1-A', mode: 'retake', takenAt: '2026-10-20' })
    expect(Object.entries(p.body.choices).filter(([, v]) => v != null)).toEqual([['1', 3], ['2', 4]])
    await page.close()
  }, 60_000)

  it('실패 뒤 다시 저장은 같은 clientKey, 새 회차로 바꾸면 새 clientKey', async () => {
    const page = await fresh()
    await answerA(page)
    await saveBtn(page).click()
    await respond(page, 0, false, { error: '저장 실패(대역)' })
    await page.waitForSelector('[role="alert"]:has-text("저장 실패(대역)")')
    await shot(page, 'A-save-failed')
    await saveBtn(page).click()
    let ps = await posts(page)
    expect(ps).toHaveLength(2)
    expect(ps[1].body.clientKey).toBe(ps[0].body.clientKey)
    await respond(page, 1, false, { error: '다시 실패(대역)' })
    await page.waitForSelector('[role="alert"]:has-text("다시 실패(대역)")')
    await examTab(page)
    await pickExam(page, 'H1-B')
    expect(await page.locator('[role="alert"]').count()).toBe(0)
    await sheetTab(page)
    await bubble(page, 1, 2)
    await saveBtn(page).click()
    ps = await posts(page)
    expect(ps).toHaveLength(3)
    expect(ps[2].body.examId).toBe('H1-B')
    expect(ps[2].body.clientKey).not.toBe(ps[0].body.clientKey)
    expect(ps[2].body.clientKey).toMatch(/^[0-9a-f-]{36}$/)
    await page.close()
  }, 60_000)

  it('관리자 대리 기록: endpoint · userId 를 그대로 싣는다', async () => {
    const page = await fresh()
    await page.evaluate(() => (window as unknown as W).__setProps({ endpoint: '/api/admin/csat/diagnosis/sessions', userId: 'learner-7' }))
    await answerA(page)
    await saveBtn(page).click()
    const [p] = await posts(page)
    expect(p.url).toBe('/api/admin/csat/diagnosis/sessions')
    expect(Object.keys(p.body).sort()).toEqual(['choices', 'clientKey', 'examId', 'mode', 'takenAt', 'userId'])
    expect(p.body.userId).toBe('learner-7')
    await respond(page, 0, true, OK)
    await page.waitForSelector('text=기록했어요')
    expect(await page.evaluate(() => (window as unknown as W).__tracked ?? [])).toEqual([])
    await page.close()
  }, 60_000)

  it('같은 프레임에 저장을 두 번 눌러도 POST 는 하나', async () => {
    const page = await fresh()
    await answerA(page)
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent === '채점하고 저장') as HTMLButtonElement
      b.click()
      b.click()
    })
    await settle(page)
    expect(await posts(page)).toHaveLength(1)
    await respond(page, 0, true, OK)
    await page.waitForSelector('text=기록했어요')
    const w = await page.evaluate(() => ({ refresh: (window as unknown as W).__nav.refresh, replace: (window as unknown as W).__nav.replace, tracked: ((window as unknown as W).__tracked ?? []).length }))
    // 학습자 저장은 다시 읽기(refresh) 대신 저장한 기록의 팝업 주소로 — 다시 마운트돼도 결과가 남는다
    expect(w).toEqual({ refresh: 0, replace: [`/csat/diagnosis?tab=records&record=${OK.sessionId}`], tracked: 1 })
    await page.close()
  }, 60_000)

  for (const [name, patch] of [
    ['회차 목록에서 A 가 빠짐', 'drop'],
    ['대리 대상 userId 변경', 'user'],
  ] as const) {
    it(`보낸 뒤 맥락 무효화(${name}): 늦은 성공 · 실패가 새 초안을 완료/오류로 만들지 않는다`, async () => {
      const page = await fresh()
      await answerA(page)
      await saveBtn(page).click()
      expect(await saveBtn(page).textContent()).toBe('채점하는 중…')
      await page.evaluate((k) => {
        const w = window as unknown as W
        w.__setProps(k === 'drop' ? { exams: w.__examsWithout('H1-A') } : { userId: 'other-learner' })
      }, patch)
      if (patch === 'user') {
        await sheetTab(page)
        expect(await chosen(page)).toEqual([])
      }
      await respond(page, 0, true, OK)
      await settle(page)
      const after = await page.evaluate(() => ({
        done: document.body.textContent?.includes('기록했어요') ?? false,
        refresh: (window as unknown as W).__nav.refresh,
        replaced: (window as unknown as W).__nav.replace.length,
        tracked: ((window as unknown as W).__tracked ?? []).length,
      }))
      expect(after).toEqual({ done: false, refresh: 0, replaced: 0, tracked: 0 })
      await shot(page, `late-${patch}`)
      // 새 초안은 바로 쓸 수 있다 — 옛 저장 잠금이 남지 않는다
      await examTab(page)
      await pickExam(page, 'H1-B')
      await sheetTab(page)
      await bubble(page, 3, 5)
      await saveBtn(page).click()
      const ps = await posts(page)
      expect(ps).toHaveLength(2)
      expect(ps[1].body.examId).toBe('H1-B')
      expect(ps[1].body.clientKey).not.toBe(ps[0].body.clientKey)
      await respond(page, 1, false, { error: '새 초안 실패(대역)' })
      await page.waitForSelector('[role="alert"]:has-text("새 초안 실패(대역)")')
      expect(errorsOf(page)).toEqual([])
      await page.close()
    }, 60_000)
  }

  it('키보드: 답안 줄 숫자 키 · 화살표, 보이는 초점, Tab 은 모달 안에 머문다', async () => {
    const page = await fresh()
    await pickExam(page, 'H1-A')
    await sheetTab(page)
    await page.focus('div[aria-label^="1번"]')
    await page.keyboard.press('3')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('5')
    // 3 → 1번 3 · 2번 줄로, ↑ → 1번 줄로, 5 → 1번 5 로 고쳐 쓰고 다시 2번 줄로
    expect(await chosen(page)).toEqual(['1번 5'])
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toMatch(/^2번/)
    const focusStyle = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement
      const cs = getComputedStyle(el)
      return { outline: cs.outlineStyle, shadow: cs.boxShadow }
    })
    expect(focusStyle.outline !== 'none' || focusStyle.shadow !== 'none').toBe(true)
    await shot(page, 'keyboard-focus')
    for (let i = 0; i < 60; i++) await page.keyboard.press('Tab')
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true)
    await page.close()
  }, 60_000)
})
