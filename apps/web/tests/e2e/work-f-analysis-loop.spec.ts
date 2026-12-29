// apps/web/tests/e2e/work-f-analysis-loop.spec.ts
//
// **작업 F · A-3 — 기출분석 한 바퀴.** 새 합성 계정으로:
//   기출 찾기 → 문항 열기 → 판단 먼저(답 + 근거 문장) → 오답 → 놓친 곳 따라가 보기 → 대조 → 담기 → 학습 정리 → 나중에 틀린 문항 다시 보기.
//   학습지도(`/csat/goal`)의 「분석할 문항」 에서 넘어오는 길(`?dx=`)도 — 수능 · 모의평가 쪽 1개, 고1 학평 1개.
//   좁은 너비(390px) · 키보드만(Tab · Space · Enter) · 접근성(axe · WCAG 2 A/AA).
//   「틀린 문항 다시 보기는 교재가 아니라 기출분석에서 한다」 는 결정이 화면에서 되는지 — 다시 보는 길이 `/csat/item/…` 로만 이어지는가.
//
// 문항: 수능 2025학년도 38번(`2025-38` — 확인 문항 + 단서 4단계가 실린 문항) · 2027학년도 6월 모의평가 18번(`M2706-18`, 응답지 진입) ·
//       2026년 9월 고1 학력평가 18번(`H2609G1-18`, 응답지 진입). 확인 문항 묶음이 실려 있어야 한다(없으면 실패한다 · 건너뛰지 않는다).
// ⚠️ 학평 문항의 판단 먼저 · 따라가기는 기능 플래그 뒤다(권리 결정 전) — **개발 서버 환경 변수로만** 켠다:
//      CSAT_MAP_ENGINE=v5 CSAT_JUDGE_FIRST_HAKPYEONG=1 NEXT_DIST_DIR=.next-workf npx next dev -p 3150
//      WORKF_PHASE=p2 PLAYWRIGHT_BASE_URL=http://localhost:3150 npx playwright test tests/e2e/work-f-analysis-loop.spec.ts
//    (코드 기본값 · DB 공개 상태는 바꾸지 않는다.) 학습지도에서 넘어오는 길은 엔진 스위치(CSAT_MAP_ENGINE=v5)도 켜야 보인다.
//    WORKF_PHASE=p2 가 아니면 전부 건너뛴다 — 건너뜀은 통과가 아니다.
// ⚠️ 개발 DB 에 실제로 쓴다(합성 계정의 판단 · 확인 문항 · 응답지 · 노출 원장). 분석 이벤트는 가로챈다.
// 실패 단계는 `[work-f] FAIL · …` 로 남고 요청서 번호(E2E-A-n · D:/workspace/projects/_workspace-materials/work-f-data/requests/e2e.md)를 주석에 단다.

import crypto from 'node:crypto'

import { expect, request, test, type Browser, type BrowserContext, type Page, type Response } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'
import { waitTheaterSettled } from './utils/judge-first'
import { BASE, KEYS, axeViolations, check, daysAgo, muteAnalytics, overflowCulprits, overflowX, record, tabTo, watchErrors, type Storage } from './work-f-helpers'

const PHASE = process.env.WORKF_PHASE
const KICE = { slug: '2025-38', id: '2025#38', answer: 4 }
/** 분석 흐름의 문구인가 — 채점하는 시험의 말이 없다(기존 스펙과 같은 기준) */
const NOT_A_TEST = /점수|정답률|맞은 개수|다시 풀|재시험|채점|취약|약점|수준이|실력이/

test.describe.configure({ mode: 'default' }) // 한 테스트의 실패(소프트 확인 포함)가 다른 테스트를 건너뛰게 하지 않는다 — 워커는 하나라 차례로 돈다
test.setTimeout(600_000)

interface Probe { ctx: BrowserContext; page: Page; errors: string[]; replies: { url: string; body: Record<string, unknown> }[] }
async function newPage(browser: Browser, storage: Storage, viewport = { width: 1440, height: 900 }): Promise<Probe> {
  const ctx = await browser.newContext({ storageState: storage, viewport, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  await muteAnalytics(ctx)
  const page = await ctx.newPage()
  const errors = watchErrors(page)
  const replies: Probe['replies'] = []
  page.on('response', (res: Response) => {
    if (!/\/api\/csat\/item\/[^/]+\/(answer|probe)$/.test(new URL(res.url()).pathname)) return
    void res.json().then((body) => replies.push({ url: new URL(res.url()).pathname, body: body as Record<string, unknown> })).catch(() => {})
  })
  return { ctx, page, errors, replies }
}
/** 서버가 그린 단추에 React 처리기가 붙을 때까지(하이드레이션 전 클릭은 버려진다) */
async function hydrated(page: Page, testId: string) {
  await expect(page.getByTestId(testId)).toBeVisible({ timeout: 180_000 })
  await expect.poll(() => page.getByTestId(testId).evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactProps'))), { timeout: 180_000 }).toBe(true)
}
/** 응답지(시험 기록)를 API 로 넣는다 — 화면 입력은 B-2 가 본다 */
async function putSheet(storage: Storage, basis: 'kice3' | 'g1', exam: string, wrong: Record<number, number>, takenAt: string): Promise<string> {
  // 개발 서버의 첫 API 호출은 라우트를 컴파일하느라 10초를 넘길 수 있다 — 요청 상한을 넉넉히(2026-11-17 2라운드에서 10초 초과로 실패)
  const api = await request.newContext({ baseURL: BASE, storageState: storage, timeout: 180_000 })
  try {
    const b = await api.post('/api/csat/goal-reach', { data: { action: 'basis', clientKey: crypto.randomUUID(), basis } })
    expect(b.status(), `기준 저장 ${await b.text()}`).toBe(200)
    const choices = Object.fromEntries([...KEYS[exam]].map((d, i) => [i + 1, wrong[i + 1] ?? Number(d)]))
    // 인증 서버가 잠깐 답하지 않으면 503(identity_unavailable) — 같은 요청 키로 두 번까지 다시 보낸다(같은 키라 기록이 둘 생기지 않는다)
    const data = { examId: exam, mode: 'live', takenAt, totalMinutes: 70, clientKey: crypto.randomUUID(), choices, flags: {} }
    let res = await api.post('/api/csat/diagnosis/sessions', { data })
    for (const wait of [5_000, 15_000]) {
      if (res.status() !== 503) break
      record('A-3 준비', `응답지 저장 503 — ${wait / 1000}초 뒤 다시`, true, (await res.text()).slice(0, 120))
      await new Promise((r) => setTimeout(r, wait))
      res = await api.post('/api/csat/diagnosis/sessions', { data })
    }
    expect(res.status(), await res.text()).toBe(200)
    return ((await res.json()) as { sessionId: string }).sessionId
  } finally {
    await api.dispose()
  }
}
/** 따라가 보기를 끝까지 — 미니 문항마다 첫 보기를 고르고(맞고 틀림은 서버가 정한다), 다시 고르기가 서면 정답을 고른다 */
async function followProbe(page: Page, answer: number) {
  const probe = page.getByTestId('cause-probe')
  for (let i = 0; i < 8 && (await probe.getAttribute('data-stage')) === 'mini'; i++) {
    await page.getByTestId('probe-option-1').click()
    await page.getByTestId('probe-submit').click()
    await expect(page.getByTestId('probe-mini-result')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('probe-next').click()
  }
  if ((await probe.getAttribute('data-stage')) === 'retry') {
    await page.getByTestId(`probe-retry-${answer}`).click()
    await page.getByTestId('probe-retry-submit').click()
  }
  await expect(page.getByTestId('probe-done')).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('probe-finish').click()
}
/** 대조에서 「더 깊이」 의 학습 정리(explain)로 — 없으면 false */
async function openSummary(page: Page): Promise<boolean> {
  const toggle = page.getByTestId('deeper-toggle')
  if (await toggle.isVisible().catch(() => false)) {
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
    const target = page.locator('[data-testid="deeper-scene"][data-scene="explain"]')
    if ((await target.count()) > 0) { await target.click(); return true }
  }
  const dock = page.locator('[data-testid="inquiry-dock"] [data-scene="explain"]')
  if (await dock.first().isVisible().catch(() => false)) { await dock.first().click(); return true }
  return false
}
/** 대조 뒤 공통 — 담기 · 학습 정리 */
async function afterContrast(L: string, page: Page) {
  await check(L, '대조 화면 접근성(axe)', async () => {
    await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
    expect(await axeViolations(page, '[data-testid="pane-contrast"]')).toEqual([])
  })
  await check(L, '담기 — 「내 기준에 담기」', async () => {
    const keep = page.getByTestId('criterion-keep')
    await expect(keep).toBeVisible()
    await keep.click()
    await expect(keep).toHaveText('내 기준에 담았어요')
  })
  // E2E-A-1(트랙 A S38): 지시문의 「Workspace에 담기」 = 「내 기준에 담기」(Workspace 는 학습자 화면에 쓰지 않는 내부 말).
  //   담은 기준은 「내 기준」(/csat/formulas)에 쌓인다 — 담은 뒤 그곳으로 가는 링크가 있고, 열면 담은 문장이 보여야 한다.
  await check(L, '담기 — 담은 기준을 다시 볼 곳으로 가는 링크(E2E-A-1)', async () => {
    const go = page.getByTestId('criterion-kept-link')
    await expect(go).toBeVisible()
    await expect(go).toHaveAttribute('href', '/csat/formulas')
  })
  const opened = await check(L, '학습 정리로 간다', async () => {
    expect(await openSummary(page), '대조 뒤 「더 깊이」 · 도크 어디에도 학습 정리가 없다').toBe(true)
    await expect(page.getByTestId('learning-summary')).toBeVisible({ timeout: 60_000 })
  })
  if (opened) {
    await check(L, '학습 정리 접근성(axe)', async () => { expect(await axeViolations(page, '[data-testid="learning-summary"]')).toEqual([]) })
    const keep = page.getByTestId('summary-keep')
    if (await keep.isVisible().catch(() => false)) {
      await keep.click()
      await check(L, '학습 정리 — 원리 보관', async () => { await expect(keep).toContainText('내 기준에 담았어요') })
    } else {
      record(L, '학습 정리 — 원리 보관 단추 없음(이 문항의 검수된 원리가 없거나 정답 확인 전)', true, (await page.getByTestId('learning-summary').textContent())?.replace(/\s+/g, ' ').slice(0, 100) ?? '')
    }
  }
}
/** 나중에 — 새 창에서 기출분석 첫 화면 · 그 문항을 다시 연다 */
async function laterReview(L: string, browser: Browser, storage: Storage, slug: string) {
  const later = await newPage(browser, storage)
  const page = later.page
  await page.goto('/csat', { waitUntil: 'domcontentloaded', timeout: 180_000 })
  const today = page.getByTestId('csat-today')
  await check(L, '나중에 — 기출분석 첫 화면 「오늘 할 일」 이 이 문항을 다시 볼 길을 말한다', async () => {
    await expect(today).toBeVisible({ timeout: 180_000 })
    const hrefs = await today.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))
    const text = (await today.textContent()) ?? ''
    console.log(`[work-f] ${L} 오늘 할 일 — ${text.replace(/\s+/g, ' ').slice(0, 200)} · 링크 ${hrefs.join(' ')}`)
    expect(hrefs.some((h) => h.includes(slug)) || /다음 다시 확인은/.test(text), '이 문항으로 가는 줄도, 다음 다시 확인 날짜도 없다').toBe(true)
  })
  await check(L, '나중에 — 다시 보는 길은 기출분석(/csat/item)으로만 간다(교재 아님)', async () => {
    const hrefs = await today.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))
    for (const h of hrefs.filter((x) => !x.startsWith('/csat/browse') && x !== '/csat' && !x.startsWith('/csat/diagnosis'))) expect(h).toMatch(/^\/csat\/item\//)
    expect(hrefs.some((h) => h.includes('/csat/goal/lesson'))).toBe(false)
  })
  await page.goto(`/csat/item/${slug}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
  await waitTheaterSettled(page, 120_000)
  await check(L, '나중에 — 그 문항을 다시 열면 처음 판단을 다시 묻지 않고 지난 판단 · 대조로 잇는다', async () => {
    await expect(page.getByTestId('judge-first')).toHaveCount(0)
    await expect(page.locator('[data-testid="judge-prior"], [data-testid="pane-contrast"], [data-testid="judge-result"], [data-testid="session-done"], [data-testid="finished-badge"]').first()).toBeVisible({ timeout: 60_000 })
  })
  await check(L, '나중에 — 담은 기준이 남아 있다', async () => {
    const prior = page.getByTestId('judge-prior-open')
    if (await prior.isVisible().catch(() => false)) await prior.click()
    await expect(page.getByTestId('criterion-keep')).toHaveText('내 기준에 담았어요', { timeout: 60_000 })
  })
  await check(L, '콘솔 · 서버 오류 없음(나중에)', async () => { expect(later.errors).toEqual([]) })
  await later.ctx.close()
}

test.describe('A-3 기출분석 한 바퀴(엔진 · 학평 스위치를 환경 변수로 켠 서버)', () => {
  test.skip(PHASE !== 'p2', 'WORKF_PHASE=p2 서버에서만 돈다(건너뜀은 통과가 아니다)')

  test('A-3 수능 2025학년도 38번 — 기출 찾기 → 판단 먼저 → 오답 → 따라가 보기 → 대조 → 담기 → 학습 정리 → 나중에 다시 보기', async ({ browser }) => {
    const L = 'A-3 수능(찾기)'
    const acc = await freshAccount(browser, 'wf-ana-kice')
    console.log(`[work-f] ${L} 합성 계정 ${acc.email}`)
    const p = await newPage(browser, acc.storageState)
    const { page } = p
    // 1 기출 찾기
    await page.goto('/csat', { waitUntil: 'domcontentloaded', timeout: 180_000 })
    await check(L, '1 기출 찾기 → 문항 열기', async () => {
      await hydrated(page, 'home-finder-open')
      await page.getByTestId('home-finder-open').click()
      await expect(page.getByTestId('item-finder')).toHaveAttribute('data-state', 'ready', { timeout: 90_000 })
      expect(await axeViolations(page, '[data-testid="item-finder"]')).toEqual([])
      await page.getByTestId('item-finder-search').fill(KICE.id)
      await page.locator(`[data-testid="item-finder-items"] [data-item="${KICE.id}"]`).click()
      await page.getByTestId('item-finder-open').click()
      await page.waitForURL((u) => u.pathname === `/csat/item/${KICE.slug}`, { timeout: 180_000 })
    })
    if (!page.url().includes(`/csat/item/${KICE.slug}`)) await page.goto(`/csat/item/${KICE.slug}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
    await waitTheaterSettled(page, 120_000)
    // 2 판단 먼저 — 답 + 근거 문장 + 확신도
    await check(L, '2 판단 먼저가 선다(답 · 근거 문장 · 바로 해설 보기)', async () => {
      const judge = page.getByTestId('judge-first')
      await expect(judge).toBeVisible({ timeout: 60_000 })
      await expect(judge).toHaveAttribute('data-origin', 'app')
      await expect(page.getByTestId('judge-sentence-0')).toBeVisible()
      await expect(page.getByTestId('judge-skip')).toBeVisible()
      expect(await axeViolations(page, '[data-testid="judge-first"]')).toEqual([])
    })
    await page.getByTestId('judge-choice-1').click()
    await page.getByTestId('judge-sentence-0').click()
    await check(L, '2 고른 근거 문장을 말한다', async () => { await expect(page.getByTestId('judge-first')).toContainText('1번째 문장') })
    await page.getByTestId('judge-confidence-unsure').click()
    await page.getByTestId('judge-submit').click()
    // 3 오답 → 따라가 보기
    const okProbe = await check(L, '3 오답 → 정답 없이 「놓친 곳 따라가 보기」', async () => {
      await expect(page.getByTestId('cause-probe')).toBeVisible({ timeout: 90_000 })
      await expect(page.getByTestId('pane-contrast')).toHaveCount(0)
      await expect(page.getByTestId('cause-probe')).not.toContainText(NOT_A_TEST)
      const first = p.replies.find((r) => r.url.endsWith('/answer'))?.body
      expect(first).toMatchObject({ ok: true, stored: true, isCorrect: false, choice: 1 })
      expect(first?.reveal).toBeUndefined()
      expect(await axeViolations(page, '[data-testid="cause-probe"]')).toEqual([])
    })
    if (okProbe) await check(L, '3 따라가 보기를 끝까지(미니 문항 · 다시 고르기) → 대조', async () => {
      await followProbe(page, KICE.answer)
      await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 90_000 })
      await expect(page.getByTestId('judge-result')).toHaveAttribute('data-correct', 'false')
    })
    // 4 대조 · 담기 · 학습 정리
    await afterContrast(L, page)
    await check(L, '콘솔 · 서버 오류 없음', async () => { expect(p.errors).toEqual([]) })
    await p.ctx.close()
    // 5 나중에 다시 보기
    await laterReview(L, browser, acc.storageState, KICE.slug)
  })

  for (const c of [
    { L: 'A-3 모의평가(학습지도 ?dx=)', basis: 'kice3' as const, exam: 'M2706', no: 18, wrong: 1, short: 'wf-ana-dx' },
    { L: 'A-3 고1 학평(학습지도 ?dx= · 키보드)', basis: 'g1' as const, exam: 'H2609G1', no: 18, wrong: 1, short: 'wf-ana-g1' },
  ]) {
    test(`${c.L} — 「분석할 문항」 → 시험에서 고른 오답으로 판단 → 따라가 보기 → 대조 → 담기 → 학습 정리 → 나중에 다시 보기`, async ({ browser }) => {
      const L = c.L
      const acc = await freshAccount(browser, c.short)
      console.log(`[work-f] ${L} 합성 계정 ${acc.email}`)
      const dx = await putSheet(acc.storageState, c.basis, c.exam, { [c.no]: c.wrong }, daysAgo(3))
      const p = await newPage(browser, acc.storageState)
      const { page } = p
      await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
      await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
      const slug = `${c.exam}-${c.no}`
      // 1 학습지도 「분석할 문항」 → 기출분석
      await check(L, '1 학습지도 「분석할 문항」 에 그 문항이 기출분석 주소로 있다', async () => {
        const link = page.getByTestId('analyze-item').locator(`a[href="/csat/item/${slug}?dx=${dx}"]`)
        await expect(link).toBeVisible({ timeout: 60_000 })
        await Promise.all([page.waitForURL((u) => u.pathname === `/csat/item/${slug}`, { timeout: 180_000 }), link.click()])
      })
      if (!page.url().includes(`/csat/item/${slug}`)) await page.goto(`/csat/item/${slug}?dx=${dx}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
      await waitTheaterSettled(page, 120_000)
      // 2 시험에서 고른 오답이 잠긴 채 · 근거 문장만 짚는다
      const okJudge = await check(L, '2 판단 먼저 — 시험에서 고른 답이 잠겨 있고 확신도를 다시 묻지 않는다', async () => {
        const judge = page.getByTestId('judge-first')
        await expect(judge, '판단 먼저가 서지 않는다 — 학평이면 CSAT_JUDGE_FIRST_HAKPYEONG=1 로 띄웠는가').toBeVisible({ timeout: 60_000 })
        await expect(judge).toHaveAttribute('data-origin', 'exam')
        await expect(page.getByTestId(`judge-choice-${c.wrong}`)).toHaveAttribute('aria-pressed', 'true')
        await expect(page.getByTestId(`judge-choice-${c.wrong}`)).toBeDisabled()
        await expect(page.locator('[data-testid^="judge-confidence-"]')).toHaveCount(0)
        expect(await axeViolations(page, '[data-testid="judge-first"]')).toEqual([])
      })
      if (okJudge) {
        // 키보드만 — Tab 으로 근거 문장 · 확정 단추에 가서 Space · Enter
        await check(L, '2 키보드만으로 근거 문장을 짚고 확정한다', async () => {
          await page.locator('body').click({ position: { x: 1, y: 1 } })
          await tabTo(page, 'judge-sentence-0', 300)
          await page.keyboard.press('Space')
          await expect(page.getByTestId('judge-sentence-0')).toHaveAttribute('aria-pressed', 'true')
          await tabTo(page, 'judge-submit', 60)
          await page.keyboard.press('Enter')
          await expect(page.getByTestId('cause-probe').or(page.getByTestId('pane-contrast'))).toBeVisible({ timeout: 90_000 })
        })
      }
      const okProbe = await check(L, '3 오답 → 그 오답을 겨냥한 따라가 보기', async () => {
        const probe = page.getByTestId('cause-probe')
        await expect(probe).toBeVisible({ timeout: 30_000 })
        await expect(probe).toContainText(`시험에서 고른 ${'①②③④⑤'[c.wrong - 1]} 은 정답이 아니에요`)
        await expect(probe).not.toContainText(NOT_A_TEST)
        expect(await axeViolations(page, '[data-testid="cause-probe"]')).toEqual([])
      })
      if (okProbe) await check(L, '3 따라가 보기(키보드: 보기 고르기 · 제출 · 다음) → 대조', async () => {
        const probe = page.getByTestId('cause-probe')
        for (let i = 0; i < 8 && (await probe.getAttribute('data-stage')) === 'mini'; i++) {
          await tabTo(page, ['probe-option-1'], 300)
          await page.keyboard.press('Space')
          await tabTo(page, 'probe-submit', 300)
          await page.keyboard.press('Enter')
          await expect(page.getByTestId('probe-mini-result')).toBeVisible({ timeout: 30_000 })
          await tabTo(page, 'probe-next', 300)
          await page.keyboard.press('Enter')
        }
        if ((await probe.getAttribute('data-stage')) === 'retry') {
          await page.getByTestId('probe-skip').focus()
          await page.keyboard.press('Enter')
        } else {
          await tabTo(page, 'probe-finish', 300)
          await page.keyboard.press('Enter')
        }
        await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 90_000 })
      })
      await afterContrast(L, page)
      await check(L, '콘솔 · 서버 오류 없음', async () => { expect(p.errors).toEqual([]) })
      await p.ctx.close()
      await laterReview(L, browser, acc.storageState, slug)
    })
  }

  test('A-3 좁은 너비(390px) · 키보드만 — 문항 열기 → 판단 → 따라가 보기 건너뛰기 → 대조', async ({ browser }) => {
    const L = 'A-3 390px·키보드'
    const acc = await freshAccount(browser, 'wf-ana-390')
    console.log(`[work-f] ${L} 합성 계정 ${acc.email}`)
    // 대조군 — 같은 계정 · 같은 문항을 넓은 화면(1440)에서 먼저 열어 근거 문장 칸이 있는지 본다(제출하지 않는다)
    const wide = await newPage(browser, acc.storageState)
    await wide.page.goto(`/csat/item/${KICE.slug}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
    await waitTheaterSettled(wide.page, 120_000)
    await expect(wide.page.getByTestId('judge-first')).toBeVisible({ timeout: 60_000 })
    const wideSentences = await wide.page.locator('[data-testid^="judge-sentence-"]').count()
    record(L, '(대조군) 1440 에서 근거 문장 칸 수', true, String(wideSentences))
    await wide.ctx.close()
    const p = await newPage(browser, acc.storageState, { width: 390, height: 844 })
    const { page } = p
    await page.goto(`/csat/item/${KICE.slug}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
    await waitTheaterSettled(page, 120_000)
    // E2E-A-3: 보류 판정이 연결 실패로 실패하면(fail-closed) 「풀이 기록을 모으는 기간」 이라고 말한다 — 실제 까닭(확인 실패)과 다르다
    if (await page.getByTestId('item-held').isVisible().catch(() => false)) record(L, '문항이 「잠시 닫혀 있어요」 로 열림(E2E-A-3 — 보류 판정 실패일 수 있다 · 서버 기록의 reveal-gate gate_failure 확인)', false, (await page.getByTestId('item-held').textContent()) ?? '')
    await check(L, '판단 먼저 — 가로 넘침 없음 · axe', async () => {
      await expect(page.getByTestId('judge-first')).toBeVisible({ timeout: 60_000 })
      expect(await overflowX(page), `가로 넘침(px) — ${(await overflowCulprits(page)).join(' ')}`).toBeLessThanOrEqual(0)
      expect(await axeViolations(page, '[data-testid="judge-first"]')).toEqual([])
    })
    // E2E-A-2: 2026-11-17 첫 실행에서 이 화면의 판단 먼저에 근거 문장 칸이 아무 말 없이 빠졌다(같은 시각 서버 기록에 Supabase 연결 끊김 ECONNRESET).
    //   두 번째 실행에서는 있었다(7칸) — 너비 탓이 아니라 자료를 못 읽었을 때 칸을 조용히 빼는 것으로 본다. 넓은 화면 대조군과 칸 수를 견줘 다시 걸리면 잡는다
    const hasSentence = await check(L, '근거 문장 칸이 넓은 화면과 같이 있다(E2E-A-2)', async () => {
      expect(wideSentences, '넓은 화면에도 근거 문장 칸이 없다 — 대조군 무효').toBeGreaterThan(0)
      expect(await page.locator('[data-testid^="judge-sentence-"]').count()).toBe(wideSentences)
    })
    await check(L, '판단 단추 터치 크기 44px 이상', async () => {
      for (const id of ['judge-choice-2', ...(hasSentence ? ['judge-sentence-0'] : []), 'judge-submit', 'judge-skip']) {
        const box = await page.getByTestId(id).boundingBox()
        expect(box, id).not.toBeNull()
        expect(Math.min(box!.width, box!.height), `${id} ${box!.width}×${box!.height}`).toBeGreaterThanOrEqual(44)
      }
    })
    await check(L, '키보드만으로 답 · (있으면) 근거 문장 · 확정', async () => {
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      await tabTo(page, 'judge-choice-2', 300)
      await page.keyboard.press('Space')
      await expect(page.getByTestId('judge-choice-2')).toHaveAttribute('aria-pressed', 'true')
      if (hasSentence) {
        await tabTo(page, 'judge-sentence-0', 30)
        await page.keyboard.press('Space')
      }
      await tabTo(page, 'judge-submit', 30)
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('cause-probe').or(page.getByTestId('pane-contrast'))).toBeVisible({ timeout: 90_000 })
    })
    if (await page.getByTestId('cause-probe').isVisible().catch(() => false)) {
      await check(L, '따라가 보기 — 가로 넘침 없음 · 키보드로 건너뛰기', async () => {
        expect(await overflowX(page), `가로 넘침(px) — ${(await overflowCulprits(page)).join(' ')}`).toBeLessThanOrEqual(0)
        await tabTo(page, 'probe-skip', 80)
        await page.keyboard.press('Enter')
        await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 90_000 })
      })
    }
    await check(L, '대조 — 가로 넘침 없음 · axe', async () => {
      await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 90_000 })
      expect(await overflowX(page), `가로 넘침(px) — ${(await overflowCulprits(page)).join(' ')}`).toBeLessThanOrEqual(0)
      expect(await axeViolations(page, '[data-testid="pane-contrast"]')).toEqual([])
    })
    await check(L, '콘솔 · 서버 오류 없음', async () => { expect(p.errors).toEqual([]) })
    await p.ctx.close()
  })
})

// ───────────── E2E-A-3 재현 — 보류 판정이 「실패」 했을 때 화면이 하는 말 ─────────────
// 보류 판정(embargo-gate)은 **서버**가 service role 클라이언트로 부르는 RPC 다 — 브라우저의 route 가로채기로는 닿지 않는다.
// 그래서 판정만 확실히 실패하는 **개발 서버**를 따로 띄운다(제품 코드 · DB 는 그대로):
//   SUPABASE_SERVICE_ROLE_KEY=invalid-for-e2e CSAT_MAP_ENGINE=v5 NEXT_DIST_DIR=.next-workf npx next dev -p 3150
//   (Next 는 이미 있는 환경 변수를 .env.local 로 덮지 않는다 → service role 호출만 401 로 실패한다. 학습자 세션 · 가입은 anon 키라 그대로 된다)
//   WORKF_PHASE=p3-gatefail [WORKF_SERVER_LOG=<그 서버의 출력 파일>] PLAYWRIGHT_BASE_URL=http://localhost:3150 npx playwright test tests/e2e/work-f-analysis-loop.spec.ts -g "E2E-A-3"
// 보류 중이 아닌 문항(2025학년도 수능 38번)이 「잠시 닫혀 있어요 · 풀이 기록을 모으는 기간이 끝나면」 으로 열린다 — 실제 까닭은 판정 실패다.
// 기대(고친 뒤): 확인하지 못했다고 말하고 다시 불러오는 길을 준다. 고치기 전에는 실패가 맞다 → test.fail. 고치면 이 표시를 걷는다.
test.describe('E2E-A-3 재현 — 보류 판정 실패(서버 service role 키를 틀리게 띄운 개발 서버)', () => {
  test.skip(PHASE !== 'p3-gatefail', 'WORKF_PHASE=p3-gatefail 로 판정이 실패하도록 띄운 개발 서버에서만 돈다(건너뜀은 통과가 아니다)')

  async function openHeld(browser: Browser, short: string) {
    const acc = await freshAccount(browser, short)
    console.log(`[work-f] E2E-A-3 재현 합성 계정 ${acc.email}`)
    const p = await newPage(browser, acc.storageState)
    await p.page.goto(`/csat/item/${KICE.slug}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
    return p
  }

  // 재현 자체 — 고치기 전에도 · 뒤에도 통과해야 한다(실패하면 재현 환경이 틀린 것이다)
  test('E2E-A-3 재현 — 판정이 실패하면 보류 중이 아닌 문항(2025-38)이 닫힌 화면으로 열린다 · 서버 기록에 gate_failure', async ({ browser }) => {
    const L = 'E2E-A-3 재현'
    const p = await openHeld(browser, 'wf-gatefail-a')
    const held = p.page.getByTestId('item-held')
    await expect(held, '판정 실패가 재현되지 않았다 — 서버를 SUPABASE_SERVICE_ROLE_KEY=invalid-for-e2e 로 띄웠는가').toBeVisible({ timeout: 120_000 })
    record(L, '닫힌 화면의 말', true, ((await held.textContent()) ?? '').trim())
    const log = process.env.WORKF_SERVER_LOG
    if (log) {
      const fs = await import('node:fs')
      const n = fs.readFileSync(log, 'utf8').split('gate_failure').length - 1
      record(L, '서버 기록의 gate_failure', n > 0, `${n}줄`)
      expect(n, '서버 기록에 gate_failure 가 없다 — 실제 보류일 수 있다').toBeGreaterThan(0)
    }
    await p.ctx.close()
  })

  // 기대 — 판정 실패를 실패로 말하고 다시 불러오는 길을 준다(트랙 A S38 에서 고침 · test.fail 걷음)
  test('E2E-A-3 기대 — 판정 실패를 「기간」 이 아니라 「확인하지 못했어요 · 다시 불러오기」 로 말한다', async ({ browser }) => {
    const p = await openHeld(browser, 'wf-gatefail-b')
    const held = p.page.getByTestId('item-held')
    await expect(held).toBeVisible({ timeout: 120_000 })
    await expect(held).not.toContainText('풀이 기록을 모으는 기간')
    await expect(held).toContainText(/확인하지 못했어요|불러오지 못했어요/)
    await expect(held).toHaveAttribute('data-reason', 'gate_failure')
    await expect(p.page.getByRole('link', { name: /다시 불러오기/ }).or(p.page.getByRole('button', { name: /다시 불러오기/ }))).toBeVisible()
    await p.ctx.close()
  })
})
