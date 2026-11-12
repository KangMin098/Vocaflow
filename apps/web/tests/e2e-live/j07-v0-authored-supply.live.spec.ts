// apps/web/tests/e2e-live/j07-v0-authored-supply.live.spec.ts
//
// J07 V0 live — 학습자 A 가 지도에서 R5(ws.central-meaning) Workspace 를 열고 「자료 받기」(workspace_delivery_record) →
//   /csat/learn/* 평가 문항 1개 풀이(workspace_delivery_attempt_record) → 영수증(결과 · 결속) → 「학습 지도로」 복귀 →
//   새로고침 재진입에서 같은 납품 · 풀이 상태가 남아 있는지 확인한다.
// 정본: docs/final/review/J07-r5-minimal-acceptance-20261110.md §3 ⑥ · ACCEPTANCE-APPROVAL-BUNDLE-20261110.md §C-3.
//
// 게이트(둘 다 없으면 skip — skip 은 PASS 아님 · retries 0):
//   J07_V0_RUN=1 : 승인된 V0 1회 실행(쓰기 있음).
//   J07_V0_DRY=1 : 셀렉터 확인 전용 — 「자료 받기」 버튼을 찾고 멈춘다. 모든 쓰기 상한 0(분석 이벤트 포함 · 브라우저에서 차단).
// 자격: VFC_STORY_DEV_LEARNER_A_* (b01-live-support) · 발행 사전 확인용 VFC_STORY_DEV_REVIEWER_EMAIL/_PASSWORD(관리자 세션 SELECT 만) ·
//       NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY(playwright.live.config 가 공개 값만 싣는다). 값은 어디에도 출력하지 않는다.
// service_role 없음 · 삭제 없음 · 계획 확정 없음(계획이 없으면 그 자리에서 실패 — 계획 쓰기는 이 승인 범위 밖).
//
// 쓰기 상한(학습자 A · 브라우저 요청 기준 — guardWrites 가 넘는 요청을 보내지 않는다):
//   - POST /api/csat/diagnosis/map/plan        ≤ 1  (R5 학습계획 미확정일 때만 「이 계획으로 확정」 1회 → learner_workspace_plan +1 · 2026-11-12 승인)
//   - POST /api/csat/authored/supply           ≤ 1  (한 번 누름 → workspace_demand_record + workspace_delivery_record · 행 상한 workspace_content_delivery ≤8)
//   - POST /api/csat/authored/<id>/attempt     ≤ 1  (풀이 1회 → learning_session_apply · workspace_delivery_attempt_record · 행 상한 workspace_delivery_attempt ≤8)
//   - POST /api/csat/delivery/bind             0    (결속 복구 — 승인 표에 없음 · 정상 흐름에서는 쓰지 않는다)
//   - POST /api/analytics/event                ≤ 30
//   - 그 밖의 같은 출처 비-GET 요청            0
// 발행(release) 전이면 「자료 받기」를 누르기 전에 「release 미완료」로 실패한다 — 아무것도 쓰지 않는다.
// LIVE_VERIFIED 는 사후 before/after SELECT 대조(Team Lead) 뒤 판정한다 — 이 러너 결과는 UI · 학습자 세션 증거다.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

import { J07_SCOPE } from '../../src/lib/csat/authored/j07-c-bundle'
import { REPO_ROOT, guardWrites, isAnalyticsEvent, openLearnerContext, redact, squash, type EvidenceStep, type WriteCapGuard, type WriteCapRule } from './b01-live-support'

const RUN = process.env.J07_V0_RUN === '1'
const DRY = process.env.J07_V0_DRY === '1' && !RUN
const SKIP_REASON = '승인된 J07 V0 실행(J07_V0_RUN=1) 또는 셀렉터 확인(J07_V0_DRY=1)에서만'
const TASK = 'r.central_meaning'
const TEMPLATE = 'ws.central-meaning'
const MAP_PATH = '/csat/diagnosis?tab=map&view=full'
const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000').origin

export const WRITE_CAP = DRY
  ? { plan: 0, supply: 0, attempt: 0, bind: 0, analytics: 0, other: 0 }
  : // plan — R5 학습계획 확정 1회(2026-11-12 사용자 승인 C-3 범위 추가: learner_workspace_plan +1)
    { plan: 1, supply: 1, attempt: 1, bind: 0, analytics: Number(process.env.J07_V0_ANALYTICS_CAP ?? 30), other: 0 }

const path_ = (url: string) => new URL(url).pathname
const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const RULES: WriteCapRule[] = [
  { name: 'plan', cap: WRITE_CAP.plan, match: (m, u) => m === 'POST' && path_(u) === '/api/csat/diagnosis/map/plan' },
  { name: 'supply', cap: WRITE_CAP.supply, match: (m, u) => m === 'POST' && path_(u) === '/api/csat/authored/supply' },
  { name: 'attempt', cap: WRITE_CAP.attempt, match: (m, u) => m === 'POST' && /^\/api\/csat\/authored\/[^/]+\/attempt$/.test(path_(u)) },
  { name: 'bind', cap: WRITE_CAP.bind, match: (m, u) => m === 'POST' && path_(u) === '/api/csat/delivery/bind' },
  { name: 'analytics', cap: WRITE_CAP.analytics, match: (m, u) => isAnalyticsEvent(m, u) },
  { name: 'other', cap: WRITE_CAP.other, match: (m, u) => !READ_METHODS.has(m) && new URL(u).origin === APP_ORIGIN },
]

function nowIso(): string {
  return new Date().toISOString()
}

/** 발행 확인용 관리자 자격 값도 증거 · 오류에서 가린다 */
function redactAll(text: string): string {
  let s = redact(text)
  for (const k of ['VFC_STORY_DEV_REVIEWER_EMAIL', 'VFC_STORY_DEV_REVIEWER_PASSWORD']) {
    const v = process.env[k]
    if (v) s = s.split(v).join('[redacted]')
  }
  return s
}

class V0Evidence {
  readonly dir: string
  readonly startedAt = nowIso()
  readonly steps: EvidenceStep[] = []
  readonly facts: Record<string, unknown> = {}
  private shots = 0

  constructor(readonly meta: Record<string, unknown>) {
    const stamp = this.startedAt.slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
    this.dir = path.join(REPO_ROOT, '.vfc-runs', `j07-v0-${stamp}${DRY ? '-dry' : ''}`)
    fs.mkdirSync(this.dir, { recursive: true })
  }

  async shot(page: Page, name: string): Promise<void> {
    this.shots += 1
    await page.screenshot({ path: path.join(this.dir, `${String(this.shots).padStart(2, '0')}-${name}.png`), fullPage: false })
  }

  async step<T>(name: string, fn: () => Promise<T>): Promise<T> {
    return test.step(name, async () => {
      try {
        const out = await fn()
        this.steps.push({ step: name, status: 'PASS', at: nowIso() })
        this.save()
        return out
      } catch (error) {
        this.steps.push({ step: name, status: 'FAIL', at: nowIso(), detail: { error: redactAll(error instanceof Error ? error.message : String(error)) } })
        this.save()
        throw error
      }
    })
  }

  fact(key: string, value: unknown): void {
    this.facts[key] = value
    this.save()
  }

  save(): void {
    const body = {
      journey: 'J07-V0',
      mode: DRY ? 'DRY(쓰기 0 · 「자료 받기」 앞에서 멈춤)' : 'RUN',
      package: 'docs/final/review/J07-r5-minimal-acceptance-20261110.md#3',
      startedAt: this.startedAt,
      savedAt: nowIso(),
      meta: this.meta,
      facts: this.facts,
      steps: this.steps,
      verdict: this.steps.some((s) => s.status === 'FAIL') ? 'FAIL' : this.steps.length === 0 ? 'NOT_RUN' : DRY ? 'DRY_SELECTORS_PASS' : 'UI_STEPS_PASS',
      note: 'UI·학습자 세션 증거다. LIVE_VERIFIED 는 사후 before/after SELECT(workspace_content_delivery · workspace_delivery_attempt · funnel_events) 대조 뒤 판정한다.',
    }
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), redactAll(JSON.stringify(body, null, 2)))
  }
}

interface ReleaseState { refs: number; qualified: number; publicOk: number; assessmentOk: number; assessableRefs: string[] }

/**
 * 발행 사전 확인 — 관리자(개발 검수) 세션 SELECT 만. 범위 8문항 중 지금 유효한 자격에 public 승인이 있는 수 · 평가 문항의 assessment 승인 수.
 * 학습자 세션으로는 승인 표를 읽을 수 없어(재고 판정은 서버 service 경로) 이렇게 미리 본다. 최종 판정은 DB 공급 함수다.
 */
async function releaseState(): Promise<ReleaseState> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
  const email = process.env.VFC_STORY_DEV_REVIEWER_EMAIL ?? ''
  const password = process.env.VFC_STORY_DEV_REVIEWER_PASSWORD ?? ''
  if (!url || !anon) throw new Error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 가 프로세스 환경에 없다(값은 출력하지 않는다)')
  if (!email || !password) throw new Error('VFC_STORY_DEV_REVIEWER_EMAIL / _PASSWORD 가 프로세스 환경에 없다 — 발행 사전 확인 불가(값은 출력하지 않는다)')
  const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const auth = await db.auth.signInWithPassword({ email, password })
  if (auth.error) throw new Error(`발행 확인용 관리자 로그인 실패: ${auth.error.message}`)
  try {
    const refs = J07_SCOPE.map((id) => `authored:${id}`)
    const q = await db.from('content_qualification').select('id, artifact_ref, role, supersedes').eq('artifact_kind', 'authored_item').eq('task_id', TASK).in('artifact_ref', refs)
    if (q.error) throw new Error(`자격 조회 실패: ${q.error.message}`)
    const rows = (q.data ?? []) as { id: string; artifact_ref: string; role: string; supersedes: string | null }[]
    const superseded = new Set(rows.map((r) => r.supersedes).filter(Boolean))
    const live = rows.filter((r) => !superseded.has(r.id))
    const a = live.length
      ? await db.from('content_release_approval').select('id, qualification_id, scope').in('qualification_id', live.map((r) => r.id))
      : { data: [], error: null }
    if (a.error) throw new Error(`승인 조회 실패: ${a.error.message}`)
    const approvals = (a.data ?? []) as { id: string; qualification_id: string; scope: string }[]
    const rv = approvals.length ? await db.from('content_release_revocation').select('approval_id').in('approval_id', approvals.map((x) => x.id)) : { data: [], error: null }
    if (rv.error) throw new Error(`철회 조회 실패: ${rv.error.message}`)
    const revoked = new Set(((rv.data ?? []) as { approval_id: string }[]).map((x) => x.approval_id))
    const ok = approvals.filter((x) => !revoked.has(x.id))
    const has = (qid: string, scope: string) => ok.some((x) => x.qualification_id === qid && x.scope === scope)
    const assessable = live.filter((r) => ['independent_check', 'transfer', 'delayed_check'].includes(r.role) && has(r.id, 'public') && has(r.id, 'assessment'))
    return {
      refs: refs.length,
      qualified: live.length,
      publicOk: live.filter((r) => has(r.id, 'public')).length,
      assessmentOk: assessable.length,
      assessableRefs: assessable.map((r) => r.artifact_ref),
    }
  } finally {
    await db.auth.signOut().catch(() => undefined)
  }
}

interface ListedRow { ref: string; deliveryId: string; role: string; attempted: boolean; evidence: unknown; current?: boolean | null }

/** 학습자 본인 세션으로 납품 목록 GET(읽기 · RLS 본인 행) */
async function listed(page: Page): Promise<{ status: string; rows: ListedRow[] }> {
  const r = await page.request.get(`/api/csat/authored?task=${encodeURIComponent(TASK)}`)
  const j = (await r.json().catch(() => null)) as { status?: string; rows?: ListedRow[] } | null
  expect(r.status(), `납품 목록 GET ${r.status()}`).toBe(200)
  return { status: j?.status ?? 'unknown', rows: Array.isArray(j?.rows) ? j!.rows : [] }
}

async function openWorkspace(page: Page): Promise<void> {
  await page.goto(MAP_PATH, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="unified-map"]')).toBeVisible({ timeout: 60_000 })
  const row = page.locator(`[data-testid="ws-row"][data-ws="${TEMPLATE}"]`)
  await expect(row, `지도에 R5 Workspace(${TEMPLATE}) 행이 없다`).toHaveCount(1, { timeout: 30_000 })
  await row.locator('[data-testid="ws-open"]').click()
  const dialog = page.locator(`[role="dialog"][data-ws="${TEMPLATE}"]`)
  await expect(dialog).toBeVisible({ timeout: 30_000 })
  const card = dialog.locator(`[data-testid="ws-authored"][data-task="${TASK}"]`)
  if (!(await card.isVisible())) await dialog.locator('[data-testid="ws-tab-overview"]').click()
  await expect(card, '받은 자료 카드(ws-authored)가 보이지 않는다').toBeVisible({ timeout: 30_000 })
  await expect(card.getByRole('status')).toHaveCount(0, { timeout: 30_000 }) // 「불러오는 중…」이 끝날 때까지
}

const card = (page: Page) => page.locator(`[role="dialog"][data-ws="${TEMPLATE}"] [data-testid="ws-authored"][data-task="${TASK}"]`)

test.describe('J07 V0 live — 지도 → 자료 받기 → 풀이 → 영수증 → 복귀 → 재진입', () => {
  test.skip(!RUN && !DRY, SKIP_REASON)
  test.describe.configure({ mode: 'serial', retries: 0 })

  test('학습자 A — R5 창작 자료 1회 공급 · 평가 문항 1개 풀이 · 재진입 유지', async ({ browser }) => {
    const ev = new V0Evidence({ learner: 'A', task: TASK, template: TEMPLATE, writeCap: WRITE_CAP, appOrigin: APP_ORIGIN })
    let ctx: BrowserContext | null = null
    let guard: WriteCapGuard | null = null
    try {
      const release = await ev.step('발행 사전 확인(관리자 세션 SELECT)', async () => {
        const s = await releaseState()
        ev.fact('release', s)
        return s
      })
      const released = release.publicOk > 0 && release.assessmentOk > 0
      ev.fact('releaseReady', released)
      if (!DRY && !released) {
        await ev.step('release 확인', async () => {
          throw new Error(`release 미완료 — 범위 ${release.refs}문항 중 자격 ${release.qualified} · public 승인 ${release.publicOk} · 평가 assessment 승인 ${release.assessmentOk}. 「자료 받기」를 누르지 않고 멈춘다(쓰기 0).`)
        })
      }

      // 쓰기 차단은 컨텍스트의 첫 요청 전에 건다(로그인 확인 탐색의 화면 진입 이벤트까지 상한에 센다)
      const shared: WriteCapGuard = { sent: {}, blocked: {} }
      guard = shared
      ctx = await openLearnerContext(browser, 'A', MAP_PATH, async (c) => { await guardWrites(c, RULES, shared) })
      const page = await ctx.newPage()

      const before = await ev.step('지도 진입 · R5 Workspace 열기', async () => {
        await openWorkspace(page)
        await ev.shot(page, 'workspace-open')
        const l = await listed(page)
        ev.fact('before', { status: l.status, rows: l.rows.length, attempted: l.rows.filter((r) => r.attempted).length })
        expect(l.status, '창작 공급 SQL 미설치(not_installed)').toBe('installed')
        return l
      })

      const button = card(page).locator('[data-testid="ws-authored-request"]')
      await expect(button, '「자료 받기」 버튼이 없다(past 이거나 목록 미설치)').toBeVisible()
      // 학습계획 확정 — 「자료 받기」 는 R5 계획이 확정돼야 열린다. 이미 확정됐으면 건너뛴다(계획 POST 0).
      let planNeeded = false
      await ev.step('R5 학습계획 확정(미확정일 때만 1회)', async () => {
        const enabledBefore = await button.isEnabled()
        planNeeded = !enabledBefore
        ev.fact('planNeeded', planNeeded)
        if (enabledBefore) return
        await page.getByRole('dialog').getByTestId('ws-tab-plan').first().click()
        const save = page.getByTestId('plan-save').first()
        await expect(save, '계획 확정 버튼이 보이지 않는다').toBeVisible({ timeout: 20_000 })
        await expect(save, '계획 확정 버튼이 잠겨 있다(자료 준비 전 · 저장 중)').toBeEnabled({ timeout: 20_000 })
        await ev.shot(page, 'plan-before-confirm')
        if (DRY) {
          ev.fact('dryPlanStop', '「이 계획으로 확정」 앞에서 멈춤 — 클릭 없음')
          return
        }
        const post = page.waitForResponse((r) => path_(r.url()) === '/api/csat/diagnosis/map/plan' && r.request().method() === 'POST', { timeout: 30_000 })
        await save.click()
        const res = await post
        ev.fact('planConfirm', { status: res.status() })
        expect(res.status(), '학습계획 확정 저장 실패').toBe(200)
        await expect(page.getByTestId('plan-save-state').first()).toHaveAttribute('data-state', 'saved', { timeout: 20_000 })
        await ev.shot(page, 'plan-confirmed')
        // 개요 탭으로 돌아가 받은 자료 카드를 다시 연다(새로고침 — 서버가 확정 계획을 다시 읽는다)
        await page.reload({ waitUntil: 'domcontentloaded' })
        await openWorkspace(page)
      })

      if (DRY && planNeeded) {
        ev.fact('dryStop', '계획 미확정 — 「이 계획으로 확정」 앞에서 멈춤(RUN 에서 1회 확정)')
        return
      }
      await ev.step('「자료 받기」 버튼 확인(계획 확정 · 과거 아님)', async () => {
        await expect(button, '「자료 받기」 버튼이 없다(past 이거나 목록 미설치)').toBeVisible()
        const enabled = await button.isEnabled()
        ev.fact('requestButton', { enabled, title: await button.getAttribute('title') })
        expect(enabled, '「자료 받기」가 비활성 — 계획 확정 뒤에도 잠김').toBe(true)
      })

      if (DRY) {
        ev.fact('dryStop', '「자료 받기」 앞에서 멈춤 — 클릭 없음')
        return
      }

      const delivered = await ev.step('「자료 받기」 1회 → 받은 자료 목록', async () => {
        // 재시도: 같은 승인 실행에서 이미 받은 자료가 있으면 다시 누르지 않는다(납품 행 상한 보호)
        if (before.rows.length > 0) {
          ev.fact('supplyReused', { rows: before.rows.length })
          return before
        }
        await button.click()
        await expect(card(page).locator('[data-testid="ws-authored-msg"]')).toBeVisible({ timeout: 60_000 })
        const outcome = card(page).locator('[data-testid="ws-authored-outcome"]')
        ev.fact('supplyOutcome', (await outcome.count()) ? squash(await outcome.innerText()) : squash(await card(page).locator('[data-testid="ws-authored-msg"]').first().innerText()))
        await expect(card(page).locator('[data-testid="ws-authored-list"]')).toBeVisible({ timeout: 30_000 })
        await ev.shot(page, 'delivered')
        const l = await listed(page)
        ev.fact('afterSupply', { rows: l.rows.length, roles: l.rows.map((r) => r.role), newRows: l.rows.length - before.rows.length })
        expect(l.rows.length, '납품 행 상한(workspace_content_delivery ≤8) 초과').toBeLessThanOrEqual(8)
        return l
      })

      const target = await ev.step('평가 문항 1개 열기', async () => {
        const pick = delivered.rows.find((r) => r.role === 'independent_check' && !r.attempted && r.current === true)
          ?? delivered.rows.find((r) => ['transfer', 'delayed_check'].includes(r.role) && !r.attempted && r.current === true)
        expect(pick, '받은 자료 중 지금 열 수 있는 평가 문항(independent_check · transfer · delayed_check)이 없다').toBeTruthy()
        const link = card(page).locator(`[data-testid="ws-authored-list"] a[href*="d=${pick!.deliveryId}"]`)
        await expect(link).toHaveCount(1)
        const href = await link.getAttribute('href')
        expect(href).toMatch(/^\/csat\/learn\/[a-z0-9.-]+\?d=[0-9a-f-]{36}(&|$)/)
        ev.fact('target', { ref: pick!.ref, role: pick!.role, deliveryId: pick!.deliveryId, href })
        await link.click()
        await expect(page.locator('[data-testid="authored-runner"]')).toBeVisible({ timeout: 30_000 })
        await expect(page.locator('[data-testid="authored-result"]'), '풀기 전 결과(정답) 노출').toHaveCount(0)
        await ev.shot(page, 'runner')
        return pick!
      })

      await ev.step('풀이 1회 제출 → 영수증', async () => {
        const runner = page.locator('[data-testid="authored-runner"]')
        const bars = runner.locator('ol li button')
        // ① 중심 문장 → ② 떠받치는 문장(1개 이상) — 둘 다 있어야 「맞춰 보기」 가 열린다. 정오는 서버가 채점한다.
        const nb = await bars.count()
        if (nb) await bars.nth(0).click()
        if (nb > 2) await bars.nth(2).click()
        const sets = runner.locator('fieldset')
        const n = await sets.count()
        for (let i = 0; i < n; i += 1) {
          const b = sets.nth(i).locator('button:not([disabled])')
          if (await b.count()) await b.first().click()
        }
        const submit = runner.getByRole('button', { name: '맞춰 보기' })
        await expect(submit).toBeEnabled()
        await submit.click()
        const result = page.locator('[data-testid="authored-result"]')
        await expect(result).toBeVisible({ timeout: 60_000 })
        const binding = page.locator('[data-testid="authored-binding"]')
        ev.fact('receipt', {
          result: squash(await result.innerText()).slice(0, 400),
          binding: (await binding.count()) ? { status: await binding.getAttribute('data-status'), kind: await binding.getAttribute('data-kind'), evidence: await binding.getAttribute('data-evidence') } : null,
        })
        await ev.shot(page, 'receipt')
      })

      await ev.step('「학습 지도로」 복귀 · 같은 Workspace 에서 풀었어요', async () => {
        await page.locator('[data-testid="authored-result"] a', { hasText: '학습 지도로' }).click()
        await expect(page.locator('[data-testid="unified-map"]')).toBeVisible({ timeout: 60_000 })
        const dialog = page.locator(`[role="dialog"][data-ws="${TEMPLATE}"]`)
        await expect(dialog, '복귀 문맥이 같은 Workspace 팝업을 복원한다').toBeVisible({ timeout: 30_000 })
        if (!(await card(page).isVisible())) await dialog.locator('[data-testid="ws-tab-overview"]').click()
        await expect(card(page).locator(`[data-testid="ws-authored-list"] li[data-role="${target.role}"]`).first()).toContainText('풀었어요', { timeout: 30_000 })
        await ev.shot(page, 'returned')
      })

      await ev.step('새로고침 재진입 — 납품 · 풀이 유지', async () => {
        await page.reload({ waitUntil: 'domcontentloaded' })
        await openWorkspace(page)
        const l = await listed(page)
        const same = l.rows.find((r) => r.deliveryId === target.deliveryId)
        ev.fact('reentry', { rows: l.rows.length, attempted: l.rows.filter((r) => r.attempted).length, target: same ? { attempted: same.attempted, evidence: same.evidence } : null })
        expect(same, '재진입에서 같은 납품이 없다').toBeTruthy()
        expect(same!.attempted, '재진입에서 풀이가 남아 있지 않다').toBe(true)
        expect(l.rows.length, '재진입에서 납품 수가 바뀌었다').toBe(delivered.rows.length)
        await ev.shot(page, 'reentry')
      })
    } finally {
      if (guard) {
        ev.fact('writeGuard', guard)
        const over = Object.entries(guard.blocked).filter(([, n]) => n > 0)
        if (over.length) ev.fact('writeGuardBlocked', Object.fromEntries(over))
      }
      await ctx?.close()
    }
    if (guard && !DRY) expect(guard.sent.other, '승인 밖 쓰기 요청').toBe(0)
  })
})
