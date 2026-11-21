// apps/web/tests/e2e/csat-goal-edition-continuity.spec.ts
//
// **학습지도 v5 — 교재 판 잇기 실제 확인(작업 B · 2026-11-21).** 고3 kice3 교재가 새 판으로 바뀐 뒤(옛 판 closed · 새 판 spec.replaces = 옛 판),
//   새 합성 계정 둘로 계획 줄이 어떻게 이어지는지 본다:
//   (a) started — 옛 판을 계획에 넣고 꼭지 하나를 마친 학습자: 옛 판 그대로(kept) · 계획 표에 「새 판이 나왔어요」 한 줄 · 남은 꼭지 링크 200
//   (b) fresh   — 옛 판을 계획에 넣었지만 꼭지를 시작하지 않은 학습자: 새 판으로 옮겨짐(moved) · 이번 주 꼭지 링크가 새 판 · 링크 200
//   두 경우 모두 중복 꼭지 0 · 끊긴 꼭지 링크 0.
// 셋업: 기준 · 목표 · 응답지는 화면 동선, 계획은 앱 API(새 판을 고름 — 은행 목록엔 열린 판만 있다). 「옛 판이 열려 있을 때 저장한 계획」 은
//   이제 화면으로 만들 수 없어서, 앱이 방금 저장한 계획 행을 그대로 복사해 교재 id 만 옛 판으로 바꾼 새 행을 하나 **추가**한다(서비스 키 · 이 합성 계정 행만 · 기존 행 수정 · 삭제 없음).
// 실행: CSAT_MAP_ENGINE=v5 CSAT_MAP_REACH_RULE=judgeable3 CSAT_MAP_BANK_AUX=1 CSAT_MAP_CELL_MIX=1 CSAT_MAP_BAND_FIT=1 서버에서
//   EDITION_E2E=1 CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:<port> — 없으면 건너뛴다(건너뜀은 통과가 아니다).
// ⚠️ 개발 DB 에 쓴다(합성 계정의 응답지 · 목표 · 계획 · 꼭지 진행). 분석 이벤트는 가로챈다.
import crypto from 'node:crypto'

import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

import { serviceClient } from './utils/db'
import { freshAccount } from './utils/fresh-account'

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const KEY2024 = '514323434251511231154125423324225434434125533'
const sheet = (wrong: number[]) => [...KEY2024].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10)
const inMonths = (n: number) => new Date(Date.now() + n * 30 * 86_400_000).toISOString().slice(0, 10)
type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}
async function getView(req: APIRequestContext): Promise<Json> {
  const r = await req.get('/api/csat/goal-reach', { timeout: 180_000 }); expect(r.status(), 'GET goal-reach').toBe(200); return (await r.json()) as Json
}
async function mustPost(req: APIRequestContext, body: Json): Promise<Json> {
  const r = await req.post('/api/csat/goal-reach', { data: body, timeout: 180_000 })
  const j = (await r.json()) as Json
  expect(r.status(), `${body.action}: ${JSON.stringify(j).slice(0, 200)}`).toBe(200)
  return j
}

/** 닫힌 옛 판 → 열린 새 판(바로 다음) 짝 — kice3 · 개발 DB 에서 읽기만 */
async function editionPairs(): Promise<Map<string, { oldId: string; oldTitle: string }>> {
  const db = serviceClient()!
  const { data, error } = await db.from('bank_product').select('id, state, title, spec').in('state', ['open', 'closed']).limit(2000)
  if (error) throw error
  const rows = (data ?? []) as Json[]
  const byId = new Map(rows.map((r) => [r.id as string, r]))
  const out = new Map<string, { oldId: string; oldTitle: string }>()
  for (const r of rows) {
    const prev = byId.get(r.spec?.replaces)
    if (r.state === 'open' && r.spec?.basis === 'kice3' && prev?.state === 'closed') out.set(r.id, { oldId: prev.id, oldTitle: prev.title })
  }
  return out
}

for (const who of ['started', 'fresh'] as const) {
  test(`판 잇기 — ${who === 'started' ? '(a) 옛 판 꼭지를 시작한 학습자' : '(b) 옛 판을 시작하지 않은 학습자'}`, async ({ browser }) => {
    test.skip(process.env.EDITION_E2E !== '1' || process.env.CSAT_GOAL_E2E !== 'v5' || !serviceClient(), 'EDITION_E2E=1 · CSAT_GOAL_E2E=v5 · 서비스 키에서만(건너뜀은 통과가 아니다)')
    test.setTimeout(900_000)
    const acc = await freshAccount(browser, `edition-${who}`)
    console.log(`[edition] ${who} ${acc.email}`)
    const ctx = await browser.newContext({ storageState: acc.storageState as never, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    const req = ctx.request
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })

    // 기준 · 목표 · 응답지(2024 수능 20 · 24번 틀림 → 주제 칸이 채울 칸)
    if (await page.getByTestId('basis-kice3').count()) {
      await page.getByTestId('basis-kice3').check()
      await afterReload(page, () => page.getByTestId('basis-save').click())
    }
    await page.getByTestId('goal-grade').selectOption('1')
    await page.getByTestId('goal-date').fill(inMonths(5))
    await page.getByTestId('goal-hours').fill('6')
    await afterReload(page, () => page.getByTestId('goal-save').click())
    await page.getByTestId('open-sheet').click()
    await page.getByTestId('sheet-exam').selectOption('2024')
    await page.getByTestId('sheet-date').fill(daysAgo(5))
    await page.getByTestId('sheet-finished-yes').check()
    await page.getByTestId('sheet-bulk').fill(sheet([20, 24]))
    await page.getByTestId('sheet-bulk-fill').click()
    await afterReload(page, () => page.getByTestId('sheet-save').click())

    // 계획 — 열린 줄 가운데 「옛 판이 닫힌 새 판」 교재가 뜨는 칸 하나에 새 판을 넣어 저장(앱 API · 서버가 교재를 다시 확인)
    const pairs = await editionPairs()
    const g0 = await getView(req)
    const lines0 = ((g0.view.lines ?? []) as Json[]).filter((l) => !l.closed)
    const offers = (g0.bank?.offers ?? {}) as Record<string, Json[]>
    const hit = lines0.map((l) => ({ cell: l.cell as string, o: (offers[l.cell] ?? []).find((o) => pairs.has(o.id)) })).find((x) => x.o)
    expect(hit, '열린 계획 줄에 새 판 교재가 하나는 보여야 한다').toBeTruthy()
    const cell = hit!.cell, newId = hit!.o!.id as string, { oldId } = pairs.get(newId)!
    console.log(`[edition] ${who} 칸 ${cell} · 옛 판 ${oldId.slice(0, 8)} → 새 판 ${newId.slice(0, 8)}`)
    await mustPost(req, { action: 'plan', clientKey: crypto.randomUUID(), dailyBasics: false, choices: lines0.map((l) => ({ cell: l.cell, method: l.method, included: l.cell === cell, ...(l.cell === cell ? { product: { id: newId, lessonsPerWeek: 4 } } : {}) })) })

    // 옛 판이 열려 있을 때 저장한 계획 = 앱이 방금 쓴 행을 복사하고 교재 id 만 옛 판으로(추가만)
    const db = serviceClient()!
    const uid = await userIdOf(db, acc.email)
    const { data: last, error: le } = await db.from('csat_goal_plan').select('*').eq('user_id', uid).order('id', { ascending: false }).limit(1).single()
    expect(le).toBeNull()
    const swap = (v: unknown): unknown => JSON.parse(JSON.stringify(v).split(newId).join(oldId))
    const { id: _id, created_at: _c, client_key: _k, ...copy } = last as Json // eslint-disable-line @typescript-eslint/no-unused-vars
    const { error: ie } = await db.from('csat_goal_plan').insert({ ...copy, lines: swap(copy.lines), allocation: swap(copy.allocation), client_key: crypto.randomUUID() })
    expect(ie, `옛 판 계획 행 추가: ${ie?.message}`).toBeNull()

    // (a) 옛 판 첫 꼭지를 앱 API 로 시작 · 마침(옛 판 꼭지 id 는 서비스 키로 차례만 읽는다)
    const { data: oldLessons } = await db.from('bank_lesson').select('id, bank_unit!inner(product_id)').eq('bank_unit.product_id', oldId).limit(50)
    const oldLessonIds = ((oldLessons ?? []) as Json[]).map((l) => l.id as string)
    expect(oldLessonIds.length).toBeGreaterThan(0)
    if (who === 'started') {
      const first = await getView(req) // 시작 전 — 이 계정도 처음엔 새 판으로 읽혀야 한다(미시작)
      expect(((first.view.lines ?? []) as Json[]).find((l) => !l.closed && l.cell === cell)?.product?.id, '시작 전엔 새 판').toBe(newId)
      const lid = oldLessonIds[0] // 꼭지 하나 — 시작 기록이 판 유지를 정한다
      // 닫힌 판은 앱이 새로 시작을 받지 않는다(bank_lesson_start 400 「이 꼭지를 지금 열 수 없어요」 — 의도).
      // 「판이 열려 있을 때 시작해 한 꼭지를 마친」 상태는 그 시점의 진행 행 꼴(bank_lesson_progress) 그대로 이 합성 계정에 한 행 추가한다.
      const closedStart = await req.post('/api/csat/goal-reach', { data: { action: 'lesson_start', lessonId: lid }, timeout: 180_000 })
      expect(closedStart.status(), '닫힌 판 새 시작은 막힌다').toBe(400)
      const t0 = new Date(Date.now() - 2 * 86_400_000)
      const { error: pge } = await db.from('bank_lesson_progress').insert({ user_id: uid, lesson_id: lid, started_at: t0.toISOString(), finished_at: new Date(t0.getTime() + 900_000).toISOString(), explanation_opened: false })
      expect(pge, `진행 행 추가: ${pge?.message}`).toBeNull()
    }

    // 확인 — 서버가 내준 화면 값 + 실제 화면
    const g = await getView(req)
    const line = ((g.view.lines ?? []) as Json[]).find((l) => !l.closed && l.cell === cell)
    const notes = (g.view.editions ?? []) as Json[]
    const want = who === 'started' ? oldId : newId
    const lessons = (g.bank?.lessons?.[want] ?? []) as Json[]
    const ids = lessons.map((r) => r.lessonId as string)
    const week = ((g.bank?.week ?? []) as Json[]).filter((t) => t.kind === 'bank')
    const result: Json = { who, cell, oldId, newId, line: line?.product?.id, notes, lessons: lessons.length, done: lessons.filter((r) => r.done).length, closed: lessons.filter((r) => r.closed).length, week: week.map((t) => ({ p: t.productId, next: (t.next ?? []).length, edition: t.edition ?? null })) }
    expect(line?.product?.id, '계획 줄 교재').toBe(want)
    if (who === 'started') {
      expect(notes).toEqual([{ kind: 'kept', cell, productId: oldId, next: newId }])
      expect(lessons.filter((r) => r.done).length).toBe(1)
      expect(lessons.filter((r) => r.closed).length, '남은 꼭지가 열려야 한다').toBe(0)
    } else {
      expect(notes).toEqual([{ kind: 'moved', cell, from: oldId, to: newId }])
      expect(ids.some((x) => oldLessonIds.includes(x)), '새 판 차례에 옛 판 꼭지가 섞이면 안 된다').toBe(false)
    }
    expect(new Set(ids).size, '중복 꼭지 0').toBe(ids.length)
    expect(week.every((t) => t.productId === want)).toBe(true)

    // 화면 — 이번 주 꼭지 링크 · 계획 표 한 줄
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
    const hrefs = await page.getByTestId('week-lesson-open').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''))
    result.hrefs = hrefs.length
    expect(hrefs.length).toBeGreaterThan(0)
    expect(new Set(hrefs).size, '화면 꼭지 링크 중복 0').toBe(hrefs.length)
    expect(hrefs.every((h) => h.startsWith(`/csat/goal/lesson/${want}/`))).toBe(true)
    await expect(page.getByTestId('week-task-edition').first()).toHaveAttribute('data-edition', who === 'started' ? 'kept' : 'moved')
    if (who === 'started') await expect(page.getByTestId(`plan-edition-kept-${cell}`)).toContainText('새 판이 나왔어요')
    else await expect(page.getByTestId(`plan-edition-kept-${cell}`)).toHaveCount(0)

    // 끊긴 링크 0 — 남은(안 마친) 꼭지 전부 + 화면 링크를 따라가 200 · 꼭지 화면
    const targets = [...new Set([...hrefs, ...lessons.filter((r) => !r.done).map((r) => `/csat/goal/lesson/${want}/${r.lessonId}`)])]
    const broken: string[] = []
    for (const h of targets) {
      const r = await req.get(h, { timeout: 180_000 })
      if (r.status() !== 200) broken.push(`${r.status()} ${h}`)
    }
    await page.goto(hrefs[0], { waitUntil: 'load', timeout: 180_000 })
    await expect(page.getByTestId('bank-lesson')).toBeVisible({ timeout: 180_000 })
    result.links = targets.length; result.broken = broken
    console.log(`[edition] ${JSON.stringify(result)}`)
    expect(broken).toEqual([])
    expect(errors).toEqual([])
    await ctx.close()
  })
}

async function userIdOf(db: NonNullable<ReturnType<typeof serviceClient>>, email: string): Promise<string> {
  for (let p = 1; p <= 50; p++) {
    const { data, error } = await db.auth.admin.listUsers({ page: p, perPage: 200 })
    if (error) throw error
    const u = data.users.find((x) => x.email === email)
    if (u) return u.id
    if (data.users.length < 200) break
  }
  throw new Error('새 계정 id 를 찾지 못했다')
}
