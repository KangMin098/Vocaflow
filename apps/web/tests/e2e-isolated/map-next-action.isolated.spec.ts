// apps/web/tests/e2e-isolated/map-next-action.isolated.spec.ts
//
// T-0061 — 전체 학습지도 첫 화면의 「추천 TASK · 이유 · 이번 학습량 · 확인 조건 · 다음 한 행동」(격리 로컬 Supabase · 실제 Next · Chromium).
// 실제 학습자 흐름: 시험 기록 → 목표 → 전체 지도. 계획 저장 전에는 같은 TASK 의 Workspace 계획 탭으로, 저장 뒤에는 그 활동(또는 자료 받기)으로.
// 서버 계획 · 순위는 브라우저에서 만들지 않는다. 전체 페이지 캡처를 시험 첨부로 남긴다(1440×900 · 1280×800).
import { expect, test, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''

test.beforeAll(() => {
  expect(URL, '격리 e2e 는 로컬 Supabase(127.0.0.1:54321)에서만 돈다').toMatch(/^http:\/\/(127\.0\.0\.1|localhost):54321/)
  expect(SERVICE.length).toBeGreaterThan(20)
})

const admin = () => createClient(URL, SERVICE, { auth: { persistSession: false } })
async function makeUser(tag: string) {
  const email = `iso-next-${tag}-${Date.now()}@example.com`
  const password = `Iso-${Math.random().toString(36).slice(2)}-Aa1`
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  return { id: data.user.id, email, password }
}
async function login(page: Page, u: { email: string; password: string }) {
  await page.goto('/login', { waitUntil: 'networkidle' })
  await page.fill('input[type="email"]', u.email)
  await page.fill('input[type="password"]', u.password)
  await page.click('button[type="submit"]')
  await page.waitForURL((x) => !x.pathname.startsWith('/login'))
}
async function noOverflow(page: Page) {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(o, '문서 가로 넘침').toBeLessThanOrEqual(1)
}
async function openMap(page: Page) {
  await page.goto('/csat/diagnosis?tab=map&view=full', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="unified-map"]')).toBeVisible({ timeout: 60_000 })
}
const shot = async (page: Page, name: string) => test.info().attach(name, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })

for (const [width, height] of [[1440, 900], [1280, 800]] as const) {
  test(`첫 화면 지금 할 일 — 이유 · 학습량 · 확인 조건 → 계획 → 활동 · 복귀 (${width}×${height})`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width, height })
    const u = await makeUser(`${width}`)
    await login(page, u)
    const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
    const ex = await page.request.post('/api/csat/diagnosis/sessions', { data: { examId: 'M9901', mode: 'live', takenAt: today, clientKey: crypto.randomUUID(), choices: Object.fromEntries(Array.from({ length: 45 }, (_, i) => [i + 1, ((i + 1) % 5) + 1])) } })
    expect(ex.status(), await ex.text()).toBe(200)
    const g = await page.request.put('/api/csat/diagnosis/map/goal', { data: { target: 80, exam: 'kice6', clientKey: crypto.randomUUID() } })
    expect(g.status(), await g.text()).toBe(200)

    // 2026-11-14 자동 확정(지시 #7 · #9) 반영 — 실행하지 않고 고침(로컬 DB 필요).
    //   지도 진입 때 서버가 보이는 묶음의 추천 계획을 메모 auto 로 확정한다. 그래서 「계획 저장 전 → 계획 확정」 단계는 학습자 화면에 없다.
    //   행 수는 학습자 저장(메모 auto 아님)과 자동 확정(auto)을 나눠 센다.
    const planRows = async () => ((await admin().from('learner_workspace_plan').select('id, note').eq('user_id', u.id)).data ?? [])
    const learnerSaved = async () => (await planRows()).filter((r) => r.note !== 'auto').length
    const autoSaved = async () => (await planRows()).filter((r) => r.note === 'auto').length

    // 1) 첫 진입 — 추천 TASK 와 이유 · 학습량 · 확인 조건. 계획은 이미 자동 확정돼 있다(학습자 저장 0)
    await openMap(page)
    const head = page.locator('[data-testid="umap-next-task"]')
    await expect(head, '추천 TASK').toBeVisible()
    const task = await head.getAttribute('data-task')
    expect(task).toMatch(/^[a-z]\.[a-z_]+$/)
    await expect(page.locator('[data-testid="umap-next-why"]')).not.toBeEmpty()
    await expect(page.locator('[data-testid="umap-next-amount"]')).toContainText('이번 학습량')
    // 첫 행동은 계획 확정이 아니다(자동 확정) — 활동 시작 또는 자료 받기. 「단계 대기」로 멈추지 않는다(CI 39387227895)
    expect(['start', 'supply'], '첫 진입 행동').toContain(await head.getAttribute('data-kind'))
    await expect(page.locator('[data-testid="umap-next-amount"]')).toContainText(/저장한 계획|계획량 없음/)
    expect(await learnerSaved(), '학습자 저장 0').toBe(0)
    expect(await autoSaved(), '보이는 묶음의 자동 확정').toBeGreaterThan(0)
    const autoAtEntry = await autoSaved()
    await noOverflow(page)
    await shot(page, `before-plan-${width}`)

    // 같은 TASK 의 묶음 — 계획 탭은 자동 확정본(저장됨)
    //   묶음 id: 행동이 링크(start)면 복귀 문맥의 ws, 버튼(supply)이면 눌러 열린 팝업의 data-ws
    const cta = page.locator('[data-testid="umap-top-next"]')
    const href = await cta.getAttribute('href')
    let ws = href ? new globalThis.URL(href, 'http://x').searchParams.get('ws') : null
    if (!ws) {
      await cta.click()
      ws = await page.locator('[role="dialog"][data-testid="ws-modal"]').getAttribute('data-ws')
      await page.keyboard.press('Escape')
    }
    expect(ws, '추천 TASK 의 묶음').toBeTruthy()
    await page.locator(`[data-testid="ws-row"][data-ws="${ws}"] [data-testid="ws-open"]`).click()
    const dialog = page.locator('[role="dialog"][data-testid="ws-modal"]')
    await expect(dialog).toBeVisible()
    await dialog.locator('[data-testid="ws-tab-plan"]').click()
    await expect(dialog.locator('[data-testid="umap-plan"]')).toHaveAttribute('data-ws', ws!)
    await expect(dialog.locator('[data-testid="plan-save-state"]')).toHaveAttribute('data-state', 'saved')
    await noOverflow(page)
    await shot(page, `plan-tab-${width}`)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)

    // 2) 다시 열기 — 같은 추천 · 행동 = 활동 시작 또는 자료 받기 · 자동 확정이 다시 늘지 않는다(멱등)
    await openMap(page)
    expect(await autoSaved(), '같은 내용 재진입에 자동 확정 0').toBe(autoAtEntry)
    await expect(head).toHaveAttribute('data-task', task!)
    const kind2 = await head.getAttribute('data-kind')
    expect(['start', 'supply'], `저장 뒤 행동: ${kind2}`).toContain(kind2)
    await expect(page.locator('[data-testid="umap-next-amount"]')).toContainText(/저장한 계획|계획량 없음/)
    await shot(page, `after-plan-${width}`)
    if (kind2 === 'start') {
      const href = await page.locator('[data-testid="umap-top-next"]').getAttribute('href')
      expect(href, '활동 링크는 지도 복귀 문맥을 가진다').toContain('from=map')
      expect(href).toContain(`map_task=${task}`)
    } else {
      await page.locator('[data-testid="umap-top-next"]').click()
      await expect(page.locator('[role="dialog"][data-testid="ws-modal"] [data-testid="ws-tab-overview"]')).toHaveAttribute('aria-selected', 'true')
      const card = page.locator(`[data-testid^="ws-authored"][data-task="${task}"]`).first()
      await expect(card, '같은 TASK 의 자료 받기').toBeVisible()
      // 실제 공급 API — 서버가 그 TASK 의 확인 자료를 납품한다(재고 판정은 서버)
      await card.locator('[data-testid$="-request"]').click()
      await expect.poll(async () => ((await admin().from('workspace_content_delivery').select('task_id').eq('user_id', u.id)).data ?? []).map((d) => d.task_id), { timeout: 30_000 }).toContain(task)
      await shot(page, `supply-${width}`)
      // 지도로 돌아오면 같은 추천이 이제 시작 가능한 활동을 가리킨다
      await page.keyboard.press('Escape')
      await openMap(page)
      await expect(head).toHaveAttribute('data-task', task!)
      // 자료가 생겨 제안이 바뀌면 — 학습자가 확정한 적 없는 묶음이라 서버가 새 제안을 자동으로 다시 확정한다(그 묶음 +1) → 바로 활동 시작
      await expect(head, '공급 뒤 행동 = 시작(자동 재확정)').toHaveAttribute('data-kind', 'start')
      expect(await autoSaved(), '공급 뒤 자동 재확정 1회').toBe(autoAtEntry + 1)
      expect(await learnerSaved()).toBe(0)
      await shot(page, `after-supply-${width}`)
      const dlg = page.locator('[role="dialog"][data-testid="ws-modal"]')
      expect(await page.locator('[data-testid="umap-top-next"]').getAttribute('href')).toContain('from=map')
      await expect(page.locator('[data-testid="umap-next-amount"]')).toContainText('저장한 계획')

      // T0061-P1-1 — 학습자가 계획량을 줄여 저장하면 상단도 그 저장값(계획 편집기와 같은 값)을 「저장한 계획」으로 보인다
      await page.locator(`[data-testid="ws-row"][data-ws="${ws}"] [data-testid="ws-open"]`).click()
      await dlg.locator('[data-testid="ws-tab-plan"]').click()
      const item = dlg.locator(`li[data-task="${task}"]`)
      const before = Number(await item.getAttribute('data-planned'))
      expect(before, '공급 뒤 계획량').toBeGreaterThan(1)
      await item.locator('button[aria-label$="줄이기"]').click()
      await expect(item).toHaveAttribute('data-planned', String(before - 1))
      await dlg.locator('[data-testid="plan-save"]').click()
      // 학습자가 직접 바꿔 저장 = 메모 auto 아님 1행. 이후 이 묶음은 자동 확정 대상이 아니다
      await expect.poll(learnerSaved, { timeout: 30_000 }).toBe(1)
      await page.keyboard.press('Escape')
      await openMap(page)
      await expect(page.locator('[data-testid="umap-next-amount"]'), '상단 = 저장한 계획량').toContainText(`0 / ${before - 1}`)
      await expect(page.locator('[data-testid="umap-next-amount"]')).toContainText('저장한 계획')
      await page.locator(`[data-testid="ws-row"][data-ws="${ws}"] [data-testid="ws-open"]`).click()
      await page.locator('[role="dialog"][data-testid="ws-modal"] [data-testid="ws-tab-plan"]').click()
      await expect(page.locator(`[role="dialog"] li[data-task="${task}"]`), '편집기와 같은 값').toHaveAttribute('data-planned', String(before - 1))
      await shot(page, `saved-custom-${width}`)
    }
    await noOverflow(page)
  })
}
