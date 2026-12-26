// apps/web/tests/e2e/work-f-helpers.ts
//
// 작업 F(e2e 줄) — 학습지도 한 바퀴(work-f-goal-loop) · 기출분석 한 바퀴(work-f-analysis-loop) 가 함께 쓰는 도우미.
//   · 시각은 여기 한 곳에서만 읽는다(`realNow`). 테스트 시계(CSAT_GOAL_TEST_NOW)는 서버 쪽 값이고, 여기서는 그 값과 맞출 날짜만 만든다.
//   · 두 단계 실행(서버 시계를 옮긴 1단계 → 실제 시각 2단계)이 같은 합성 계정을 이어 쓰도록, 로그인 상태를
//     저장소 밖 자료 폴더(`WORKF_STATE_DIR`, 기본 D:/workspace/projects/_workspace-materials/work-f-data/e2e/state)에 둔다. 비밀번호는 남기지 않는다.
//   · 「키보드만」 은 Tab · 화살표 · Space · Enter 로만 움직인다(`tabTo` — 요소에 직접 focus() 를 주지 않는다).

import fs from 'node:fs'
import path from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect, type BrowserContext, type Page } from '@playwright/test'

export const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
export const STATE_DIR = process.env.WORKF_STATE_DIR || 'D:/workspace/projects/_workspace-materials/work-f-data/e2e/state'
const DAY = 86_400_000

/** 이 실행의 실제 시각 — 테스트 안의 날짜 계산은 모두 이것에서 나온다(WORKF_REAL_NOW 로 고정할 수 있다) */
export function realNow(): Date {
  const fixed = process.env.WORKF_REAL_NOW
  return fixed ? new Date(fixed) : new Date()
}
/** 실제 시각에서 n일 전의 서울 날짜(YYYY-MM-DD) */
export const daysAgo = (n: number, now: Date = realNow()) => new Date(now.getTime() - n * DAY + 9 * 3_600_000).toISOString().slice(0, 10)
/** 실제 시각에서 약 n달 뒤 날짜 */
export const inMonths = (n: number, now: Date = realNow()) => new Date(now.getTime() + n * 30 * DAY).toISOString().slice(0, 10)

export type Storage = Awaited<ReturnType<BrowserContext['storageState']>>

/** 단계 사이에 넘길 것 — 로그인 상태와 보고용 이메일 · 고른 칸 */
export interface LoopState {
  email: string
  storage: Storage
  basis: 'g1' | 'g2' | 'kice3'
  bankCell: string | null
  noBankCell: string | null
  productId: string | null
  lessonDone: boolean
  savedAt: string
}
export function saveLoopState(name: string, s: LoopState) {
  fs.mkdirSync(STATE_DIR, { recursive: true })
  fs.writeFileSync(path.join(STATE_DIR, `${name}.json`), JSON.stringify(s))
}
export function loadLoopState(name: string): LoopState | null {
  const file = path.join(STATE_DIR, `${name}.json`)
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as LoopState) : null
}

/** 정답(1~45번)에서 지정한 문항만 다른 답으로 바꾼 45자리 */
export const sheetOf = (key: string, wrong: number[]) => [...key].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')

/** 공개된 정답 — 학습지도 응답지 · 기출분석 응답지 진입에 쓴다 */
export const KEYS: Record<string, string> = {
  '2024': '514323434251511231154125423324225434434125533',
  '2025': '215314345231152241353125443324122545344125234',
  H2603G1: '444513544221122432125535434523112143543135253',
  H2609G1: '324524354341254134121324354345121242553115523',
  H2603G2: '132522145223114145152422433443155445243135233',
  H2509G2: '153523244312135241212131332423255145334254445',
  M2706: '213531145341522543132122334424122145433515554',
}

/** 화면 오류 수집 — 콘솔 오류 · 페이지 오류 · 5xx 응답 */
export function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  return errors
}

/** 분석 이벤트는 가로챈다(DB 에 쓰지 않는다) — 보낸 이름만 모은다 */
export async function muteAnalytics(ctx: BrowserContext): Promise<string[]> {
  const events: string[] = []
  await ctx.route('**/api/analytics/event', (route) => { events.push(route.request().postData() ?? ''); return route.fulfill({ json: { ok: true } }) })
  return events
}

/** WCAG 2 A · AA 위반 목록(빈 배열이면 통과) — 범위를 준다 */
export async function axeViolations(page: Page, include: string): Promise<string[]> {
  const r = await new AxeBuilder({ page }).include(include).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return r.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length} — ${v.nodes[0]?.target.join(' ')}`)
}

/** 가로 넘침(px) — 0 이하가 정상 */
export const overflowX = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** 화면 오른쪽 끝을 넘는 요소 — 가장 바깥 것부터 몇 개(보고용: 태그 · testid · 오른쪽 끝 px) */
export const overflowCulprits = (page: Page) => page.evaluate(() => {
  const w = document.documentElement.clientWidth
  const out: string[] = []
  for (const el of Array.from(document.querySelectorAll('body *'))) {
    const r = (el as HTMLElement).getBoundingClientRect()
    // 가로 스크롤 상자 안에서 잘려 보이는 것은 페이지를 넓히지 않는다 — 건너뛴다
    let clipped = false
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const ox = getComputedStyle(a).overflowX; if ((ox === 'auto' || ox === 'scroll' || ox === 'hidden') && a.getBoundingClientRect().right <= w + 1) { clipped = true; break } }
    if (!clipped && r.right > w + 1 && r.width > 0 && !(el.parentElement && el.parentElement.getBoundingClientRect().right > w + 1)) {
      const tid = el.closest('[data-testid]')?.getAttribute('data-testid') ?? ''
      out.push(`${el.tagName.toLowerCase()}${tid ? `@${tid}` : ''}:${Math.round(r.right)}`)
      if (out.length >= 6) break
    }
  }
  return out
})

/** 지금 초점이 있는 요소의 data-testid */
export const focusedTestId = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.closest('[data-testid]')?.getAttribute('data-testid') ?? null)

/**
 * Tab 만 눌러 testId 가운데 하나에 초점이 갈 때까지 간다(최대 max 번). 닿은 testId 를 돌려준다.
 * 키보드 사용자가 실제로 지나가는 순서를 그대로 밟는다 — 닿지 못하면 오류(그 자체가 결함이다).
 */
export async function tabTo(page: Page, testIds: string | string[], max = 200): Promise<string> {
  const want = Array.isArray(testIds) ? testIds : [testIds]
  for (let i = 0; i < max; i++) {
    const at = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-testid') ?? null)
    if (at && want.includes(at)) return at
    await page.keyboard.press('Tab')
  }
  throw new Error(`Tab ${max}번으로 ${want.join(' / ')} 에 닿지 못했다`)
}

/** 초점이 있는 선택 상자를 화살표로만 움직여 value 를 맞춘다 */
export async function arrowSelect(page: Page, testId: string, value: string, max = 120) {
  const el = page.getByTestId(testId)
  for (let i = 0; i < max; i++) {
    if ((await el.inputValue()) === value) return
    await page.keyboard.press('ArrowDown')
  }
  throw new Error(`화살표로 ${testId} 를 ${value} 에 맞추지 못했다`)
}

/** 날짜 칸에 키보드로 날짜를 친다 — Tab 으로 막 들어온 날짜 칸(첫 칸 = 연)에서 연 → 화살표 → 월 → 화살표 → 일. 값이 맞았는지 돌려준다
 *  (Chromium 의 한국어 날짜 칸은 연 네 자리 뒤 다음 칸으로 저절로 넘어가지 않는다 — 2026-11-17 확인) */
export async function typeDate(page: Page, testId: string, ymd: string): Promise<boolean> {
  const [y, m, d] = ymd.split('-')
  await page.keyboard.type(y); await page.keyboard.press('ArrowRight'); await page.keyboard.type(m); await page.keyboard.press('ArrowRight'); await page.keyboard.type(d)
  return (await page.getByTestId(testId).inputValue()) === ymd
}

/** 저장 뒤 화면이 새로 열릴 때까지(학습지도는 저장하면 페이지를 다시 읽는다) */
export async function afterReload(page: Page, act: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), act()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}

/** 한 단계의 결과 — 표로 옮겨 적는다(콘솔 한 줄 · 실행 기록 파일) */
export interface StepResult { loop: string; step: string; ok: boolean; note: string }
const RESULTS: StepResult[] = []
export function record(loop: string, step: string, ok: boolean, note = '') {
  RESULTS.push({ loop, step, ok, note })
  console.log(`[work-f] ${ok ? 'PASS' : 'FAIL'} · ${loop} · ${step}${note ? ` — ${note}` : ''}`)
  const out = process.env.WORKF_RESULT_LOG
  if (out) fs.appendFileSync(out, `${JSON.stringify({ loop, step, ok, note })}\n`)
}
/** 소프트 확인 — 실패해도 다음 단계로 간다. 결과를 기록하고 expect.soft 로도 남긴다(테스트는 실패로 끝난다) */
export async function check(loop: string, step: string, fn: () => Promise<void>): Promise<boolean> {
  try {
    await fn()
    record(loop, step, true)
    return true
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).split(/\r?\n/).filter(Boolean).slice(0, 3).join(' | ').slice(0, 300)
    record(loop, step, false, msg)
    expect.soft(msg, `${loop} · ${step}`).toBe('')
    return false
  }
}
