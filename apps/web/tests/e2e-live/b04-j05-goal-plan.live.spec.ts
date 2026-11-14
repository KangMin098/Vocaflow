// apps/web/tests/e2e-live/b04-j05-goal-plan.live.spec.ts
//
// B04-J05 live — 학습 지도(/csat/diagnosis?tab=map): 목표 저장·조회 → 목표 기반 계획(goal-plan) 읽기 → 실제 활동 1건(과제 완료 체크)
//   → 새로고침 재조회에서 같은 목표 버전 · 활동 반영 · 다음 행동 일치 → 계정 경계(학습자 B 가 A 의 목표/계획/활동 행을 읽지 못함).
// 원장: docs/final/FINAL_LEDGER.md J05(69행) · B04(82행) — 「같은 사용자/목표 버전/시도의 상태·다음 행동·재조회 일치」 + 「목표/PLAN 현재 데이터/RLS/UI 필수 증거」.
//
// 게이트: B04_LIVE_RUN=1 이 아니면 skip(skip 은 PASS 아님). retries 0 · 승인된 범위 그대로 1회.
// 자격: VFC_STORY_DEV_LEARNER_{A,B}_EMAIL/_PASSWORD(값 출력 없음 · bin/qa-withenv.mjs --dotenv 주입) ·
//       NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY(공개 값 — 학습자 본인 세션의 RLS 범위 행 수 조회용).
// service_role 없음 · 삭제 없음(과제 체크 해제 DELETE 를 부르지 않는다) · 새 콘텐츠 생성 없음.
//
// 쓰기 상한(학습자 A 만 · B 는 읽기만):
//   - csat_map_goal_version +1 : 목표 「적용」 1회(새 clientKey → 새 버전 1줄 · 같은 키 재전송 없음)
//   - csat_map_goal         +1 : 최신 목표 upsert(첫 목표면 insert 1 · 아니면 update 1)
//   - learner_workspace_plan +1 : 지도의 실제 다음 행동 「학습계획 확정하기」 → 「이 계획으로 확정」 1회
//                                 (POST /api/csat/diagnosis/map/plan · 2026-11-12 사용자 승인 범위 변경 — 과제 완료 체크는 옛 지도 id 형식만 받아 실제 다음 행동이 아니다)
//   - csat_map_task_done    0  : 부르지 않는다
//   - funnel_events        ≤ 30 : 화면 진입·토글 분석 이벤트(학습자 세션으로 셀 수 없어 사후 SQL 대조 대상)
// LIVE_VERIFIED 판정은 사후 before/after SELECT 대조(사람/Team Lead)까지 끝난 뒤다 — 이 러너의 결과는 UI·학습자 세션 증거다.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test'

import { REPO_ROOT, VIEWPORT, guardWrites, isAnalyticsEvent, openLearnerContext, redact, squash, type EvidenceStep, type WriteCapGuard } from './b01-live-support'

const LIVE = process.env.B04_LIVE_RUN === '1'
const SKIP_REASON = '승인된 B04 live 실행에서만(B04_LIVE_RUN=1)'
const MAP_PATH = '/csat/diagnosis?tab=map'
/** 목표 점수 — 지금 저장된 목표가 있으면 그 값을 다시 저장(값 변경 없이 새 버전 1줄)하고, 없을 때만 이 값을 쓴다. */
const FALLBACK_TARGET = Number(process.env.B04_J05_GOAL_TARGET ?? '70')

export const WRITE_CAP = {
  csat_map_goal_version: 1,
  csat_map_goal: 1,
  csat_map_task_done: 0,
  learner_workspace_plan: 1,
  funnel_events: 30,
} as const
/** 분석 이벤트 상한 중 학습자 B(경계 확인) 몫 — 나머지는 A */
const FUNNEL_RESERVED_FOR_B = 8
/** 학습자 세션(RLS)으로 읽어 before/after 를 대조하는 표. 본인 SELECT 정책이 없는 표는 0 으로 읽힐 수 있어 사후 SQL 로 대조한다. */
// 행 증가 상한 — 브라우저 요청 상한(WRITE_CAP)과 따로. 2026-11-14 자동 확정(지시 #7-1): 목표를 새로 저장하면 지도 재진입 때 서버가
// 학습자가 직접 확정하지 않은 묶음마다 계획 새 버전 1줄을 쓴다(묶음 ≤ AUTO_PLAN_BUNDLES). 브라우저의 계획 POST 는 여전히 ≤ 1.
const AUTO_PLAN_BUNDLES = 8
const ROW_CAP: Record<keyof typeof WRITE_CAP, number> = { ...WRITE_CAP, learner_workspace_plan: WRITE_CAP.learner_workspace_plan + AUTO_PLAN_BUNDLES }
const VIEWER_COUNTED = ['csat_map_goal', 'csat_map_task_done', 'csat_map_goal_version', 'learner_workspace_plan'] as const
type CountedTable = (typeof VIEWER_COUNTED)[number]

function nowIso(): string {
  return new Date().toISOString()
}

class J05Evidence {
  readonly dir: string
  readonly startedAt = nowIso()
  readonly steps: EvidenceStep[] = []
  readonly facts: Record<string, unknown> = {}
  private shots = 0

  constructor(readonly meta: Record<string, unknown>) {
    const date = this.startedAt.slice(0, 10).replace(/-/g, '')
    const base = path.join(REPO_ROOT, '.vfc-runs', `b04-j05-${date}`)
    const stamp = this.startedAt.slice(11, 19).replace(/:/g, '')
    this.dir = fs.existsSync(path.join(base, 'evidence.json')) ? `${base}-${stamp}` : base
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
        this.steps.push({ step: name, status: 'FAIL', at: nowIso(), detail: { error: redact(error instanceof Error ? error.message : String(error)) } })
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
      journey: 'B04-J05',
      ledger: 'docs/final/FINAL_LEDGER.md J05 · B04',
      startedAt: this.startedAt,
      savedAt: nowIso(),
      meta: this.meta,
      facts: this.facts,
      steps: this.steps,
      verdict: this.steps.some((s) => s.status === 'FAIL') ? 'FAIL' : this.steps.length === 0 ? 'NOT_RUN' : 'UI_STEPS_PASS',
      note: 'UI·학습자 세션 증거다. LIVE_VERIFIED 는 사후 before/after SELECT(funnel_events · RLS 로 숨은 표 포함) 대조 뒤 판정한다.',
    }
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), redact(JSON.stringify(body, null, 2)))
  }
}

function supabaseEndpoint(): { origin: string; apikey: string } {
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const apikey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
  if (!origin || !apikey) throw new Error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 가 프로세스 환경에 없다(값은 출력하지 않는다)')
  return { origin: origin.replace(/\/$/, ''), apikey }
}

type ViewerRead = { ok: true; count: number; userId: string } | { ok: false; status: number; reason: string; userId: string | null }

/**
 * 이 페이지에 로그인한 학습자 본인 세션(쿠키의 access token)으로 Supabase REST count=exact 를 보낸다(RLS 적용 · 쓰기 없음).
 * 토큰은 브라우저 안에서만 쓰고 밖으로 돌려주지 않는다. 돌려주는 userId 는 JWT sub(비밀 아님).
 */
async function readAsViewer(page: Page, table: string, filter: string): Promise<ViewerRead> {
  const { origin, apikey } = supabaseEndpoint()
  return page.evaluate<ViewerRead, { origin: string; apikey: string; table: string; filter: string }>(
    async ({ origin, apikey, table, filter }) => {
      const pad = (s: string) => s.padEnd(s.length + ((4 - (s.length % 4)) % 4), '=')
      const chunks = document.cookie
        .split('; ')
        .filter(Boolean)
        .map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)] as const)
        .filter(([k]) => /^sb-[^=]*-auth-token(\.\d+)?$/.test(k))
        .sort((a, b) => Number(a[0].split('.')[1] ?? -1) - Number(b[0].split('.')[1] ?? -1))
      if (chunks.length === 0) return { ok: false, status: 0, reason: 'no-auth-cookie', userId: null }
      let raw = chunks.map(([, v]) => decodeURIComponent(v)).join('')
      if (raw.startsWith('base64-')) raw = atob(pad(raw.slice('base64-'.length).replace(/-/g, '+').replace(/_/g, '/')))
      let token = ''
      try {
        token = (JSON.parse(raw) as { access_token?: string }).access_token ?? ''
      } catch {
        return { ok: false, status: 0, reason: 'cookie-parse-failed', userId: null }
      }
      if (!token) return { ok: false, status: 0, reason: 'no-access-token', userId: null }
      let userId = ''
      try {
        userId = (JSON.parse(atob(pad(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))) as { sub?: string }).sub ?? ''
      } catch {
        userId = ''
      }
      const query = filter ? `select=user_id&${filter}` : 'select=user_id'
      const res = await fetch(`${origin}/rest/v1/${table}?${query}`, {
        headers: { apikey, Authorization: `Bearer ${token}`, Prefer: 'count=exact', Range: '0-0' },
      })
      const total = Number((res.headers.get('content-range') ?? '').split('/')[1])
      if (res.ok && Number.isFinite(total)) return { ok: true, count: total, userId }
      return { ok: false, status: res.status, reason: `http-${res.status}`, userId }
    },
    { origin, apikey, table, filter },
  )
}

async function ownCounts(page: Page): Promise<{ userId: string; counts: Record<CountedTable, number | string> }> {
  const counts = {} as Record<CountedTable, number | string>
  let userId = ''
  for (const t of VIEWER_COUNTED) {
    const r = await readAsViewer(page, t, '')
    if (r.userId) userId = r.userId
    counts[t] = r.ok ? r.count : r.reason
  }
  expect(userId, '학습자 세션에서 사용자 id 를 읽지 못했다').not.toBe('')
  return { userId, counts }
}

interface MapSnapshot {
  goalVersion: string
  goalTarget: string
  planSummary: string
  outcomeNext: string | null
  firstAction: { kind: 'do' | 'gate' | 'blocked' | 'none'; text: string; href: string | null }
}

async function openMap(page: Page, reload = false): Promise<void> {
  if (reload) await page.reload({ waitUntil: 'domcontentloaded' })
  else await page.goto(MAP_PATH, { waitUntil: 'domcontentloaded' })
  // 목표 입력은 「목표 정하기/바꾸기」 대화상자 안에 있다(GoalRecordBar → GoalPopover) — 지도 진입은 그 버튼으로 확인한다.
  await expect(page.getByTestId('map-goal-edit'), '학습 지도 목표 버튼이 보이지 않는다').toBeVisible({ timeout: 30_000 })
}

async function mapSnapshot(page: Page, requirePlan = true): Promise<MapSnapshot> {
  const target = page.getByTestId('goal-target').first()
  const plan = page.getByTestId('goal-plan').first()
  // 목표가 없으면 계획 요약은 그리지 않는다(GoalPlanSummary: !goalSet → null) — 목표 저장 전 스냅샷은 계획 없음을 허용한다.
  if (requirePlan) await expect(plan, '목표 기반 계획(goal-plan)이 보이지 않는다').toBeVisible({ timeout: 30_000 })
  if (requirePlan) await assertCauseMarkers(plan)
  const outcome = page.getByTestId('goal-outcome').first()
  const firstRow = plan.getByTestId('goal-plan-list').locator('li').first()
  let firstAction: MapSnapshot['firstAction'] = { kind: 'none', text: '', href: null }
  if ((await firstRow.count()) > 0) {
    const doLink = firstRow.getByTestId('goal-plan-do')
    const gate = firstRow.getByTestId('goal-plan-gate')
    const blocked = firstRow.getByTestId('goal-plan-blocked')
    if ((await doLink.count()) > 0) firstAction = { kind: 'do', text: squash(await doLink.first().innerText()), href: await doLink.first().getAttribute('href') }
    else if ((await gate.count()) > 0) firstAction = { kind: 'gate', text: squash(await gate.first().innerText()), href: null }
    else if ((await blocked.count()) > 0) firstAction = { kind: 'blocked', text: squash(await blocked.first().innerText()), href: null }
  }
  return {
    goalVersion: (await target.count()) > 0 ? ((await target.getAttribute('data-version')) ?? '') : '',
    goalTarget: (await target.count()) > 0 ? squash(await target.innerText()) : '',
    planSummary: (await plan.count()) > 0 ? squash(await plan.locator('summary').first().innerText()) : '',
    outcomeNext: (await outcome.count()) > 0 ? await outcome.getAttribute('data-next') : null,
    firstAction,
  }
}

/**
 * R0 갭 #2(VG-L2-A1 · VG-L3-A1-01) — 목표 계획 행마다 원인 확실성 표지가 있다: data-cause ∈ {confirmed, uncertain} 이고
 * uncertain 행은 「원인 불확실」을 글로 말한다(색 · 숫자만이 아님). 접힌 details 안이라 innerText 가 아니라 textContent 로 읽는다.
 */
async function assertCauseMarkers(plan: Locator): Promise<void> {
  const cells = plan.getByTestId('goal-plan-cause')
  const rows = await plan.getByTestId('goal-plan-list').locator(':scope > li').count()
  expect(await cells.count(), '목표 계획 행마다 원인 확실성 칸이 있어야 한다').toBe(rows)
  for (let i = 0; i < rows; i++) {
    const cell = cells.nth(i)
    const state = await cell.getAttribute('data-cause')
    expect(['confirmed', 'uncertain'], `행 ${i + 1} 의 원인 확실성 값이 없다`).toContain(state)
    const text = squash((await cell.textContent()) ?? '')
    if (state === 'uncertain') {
      expect(text, `행 ${i + 1} 이 불확실인데 「원인 불확실」 글이 없다`).toContain('원인 불확실')
      expect(await cell.getAttribute('data-cause-reason'), `행 ${i + 1} 불확실 이유가 비었다`).not.toBe('')
    } else expect(text, `행 ${i + 1} 확정 표지 글이 다르다`).toContain('원인 확인됨')
  }
}

async function planApiGoalVersion(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    const res = await fetch('/api/csat/diagnosis/map/plan', { cache: 'no-store' })
    if (!res.ok) return `http-${res.status}`
    const body = (await res.json()) as { goalVersionId?: number | string | null }
    return body.goalVersionId == null ? null : String(body.goalVersionId)
  })
}

test.describe('B04-J05 live — 목표 → 계획 → 실제 활동 → 재조회 일치 → 계정 경계', () => {
  test.skip(!LIVE, SKIP_REASON)
  test.describe.configure({ mode: 'serial', retries: 0 })
  test.use({ viewport: VIEWPORT, storageState: { cookies: [], origins: [] } })

  let ev: J05Evidence
  let ctxA: BrowserContext | undefined
  let ctxB: BrowserContext | undefined
  const shared = { userA: '', goalVersion: '', taskId: '' }

  test.beforeAll(() => {
    ev = new J05Evidence({ writeCap: WRITE_CAP, mapPath: MAP_PATH, fallbackTarget: FALLBACK_TARGET })
  })

  test.afterAll(async () => {
    ev?.save()
    await ctxA?.close()
    await ctxB?.close()
  })

  test('학습자 A — 목표 저장 · 계획 읽기 · 과제 1개 완료 · 새로고침 재조회', async ({ browser }) => {
    test.setTimeout(300_000)
    ctxA = await openLearnerContext(browser, 'A', MAP_PATH)
    // 상한에 닿으면 더 보내지 않는다 — 서버 쓰기를 일으키는 API 호출과 분석 이벤트 모두(B 몫은 아래에서 따로)
    const guardA: WriteCapGuard = await guardWrites(ctxA, [
      { name: 'goal_put', cap: 1, match: (m, u) => m === 'PUT' && new URL(u).pathname === '/api/csat/diagnosis/map/goal' },
      { name: 'plan_post', cap: WRITE_CAP.learner_workspace_plan, match: (m, u) => m === 'POST' && new URL(u).pathname === '/api/csat/diagnosis/map/plan' },
      { name: 'task_done', cap: WRITE_CAP.csat_map_task_done, match: (m, u) => (m === 'POST' || m === 'DELETE') && new URL(u).pathname.startsWith('/api/csat/diagnosis/map/tasks/') },
      { name: 'funnel_events', cap: WRITE_CAP.funnel_events - FUNNEL_RESERVED_FOR_B, match: isAnalyticsEvent },
    ])
    const page = await ctxA.newPage()

    const before = await ev.step('J05-1 학습 지도 진입 · 본인 행 수(before) · 목표/계획/다음 행동 읽기', async () => {
      await openMap(page)
      const counted = await ownCounts(page)
      shared.userA = counted.userId
      const snap = await mapSnapshot(page, false)
      ev.fact('before', { counts: counted.counts, map: snap })
      await ev.shot(page, 'map-before')
      return { ...counted, snap }
    })

    await ev.step('J05-2 목표 「적용」 1회 — PUT 200 · 새 목표 버전', async () => {
      // 같은 승인 범위의 재시도: 이 실행 묶음에서 이미 저장한 목표 버전(B04_REUSE_GOAL_VERSION)이 화면 버전과 같으면
      //   다시 PUT 하지 않는다 — 목표 버전 +1 상한을 재시도로 넘기지 않는다.
      const reuse = process.env.B04_REUSE_GOAL_VERSION ?? ''
      if (reuse) {
        const seen = (await page.getByTestId('goal-target').first().getAttribute('data-version')) ?? ''
        expect(seen, '재사용할 목표 버전이 화면 버전과 다르다').toBe(reuse)
        ev.fact('goalPut', { reused: true, goalVersionId: Number(reuse), note: '이전 시도에서 저장한 버전 재사용(PUT 없음)' })
        shared.goalVersion = reuse
        return
      }
      await page.getByTestId('map-goal-edit').click()
      const input = page.locator('#map-goal-input')
      await expect(input, '목표 대화상자의 직접 입력이 보이지 않는다').toBeVisible({ timeout: 10_000 })
      const current = (await input.inputValue()).trim()
      const target = /^\d{1,3}$/.test(current) && Number(current) <= 100 ? Number(current) : FALLBACK_TARGET
      expect(Number.isInteger(target) && target >= 0 && target <= 100, '목표 점수가 0~100 정수가 아니다').toBe(true)
      await input.fill(String(target))
      const put = page.waitForResponse((r) => r.url().includes('/api/csat/diagnosis/map/goal') && r.request().method() === 'PUT', { timeout: 30_000 })
      await page.locator('form').filter({ has: input }).getByRole('button', { name: '적용' }).click()
      const res = await put
      const body = (await res.json().catch(() => ({}))) as { goal?: number; goalVersionId?: number | null; mode?: string; reused?: boolean; error?: string }
      ev.fact('goalPut', { status: res.status(), goal: body.goal, goalVersionId: body.goalVersionId, mode: body.mode, reused: body.reused, error: body.error })
      expect(res.status(), `목표 저장 실패: ${body.error ?? ''}`).toBe(200)
      expect(body.goal).toBe(target)
      expect(body.goalVersionId ?? null, '목표 버전 id 가 없다(versioned 저장 아님)').not.toBeNull()
      shared.goalVersion = String(body.goalVersionId)
      await ev.shot(page, 'goal-saved')
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('goal-dialog')).toHaveCount(0, { timeout: 10_000 })
    })

    await ev.step('J05-3 다음 행동 「학습계획 확정하기」 → 「이 계획으로 확정」 1회(실제 활동)', async () => {
      await openMap(page, true)
      const cta = page.getByTestId('umap-top-next').first()
      await expect(cta, '지도의 다음 행동 버튼이 보이지 않는다').toBeVisible({ timeout: 20_000 })
      const kind = (await cta.getAttribute('data-kind')) ?? ''
      shared.taskId = (await cta.getAttribute('data-task')) ?? ''
      ev.fact('nextAction', { kind, task: shared.taskId, text: squash(await cta.innerText()) })
      // 재시도: 같은 승인 실행에서 이미 확정했으면(B04_PLAN_ALREADY_CONFIRMED=1) 다시 확정하지 않는다 — 쓰기 상한 보호
      if (kind !== 'plan' && process.env.B04_PLAN_ALREADY_CONFIRMED === '1') {
        ev.fact('activity', { kind: 'learner_workspace_plan', reused: true, note: '이전 시도에서 확정 완료 — 재확정 없음' })
        return
      }
      // 2026-11-14 자동 확정(지시 #7-1): 지도 진입 때 서버가 추천 계획을 확정하므로 다음 행동이 계획 확정이 아닌 것이 정상이다.
      // 이때는 확정 버튼을 누르지 않는다(브라우저 계획 POST 0) — 계획 행은 서버가 만든 것이고 J05-4 재조회가 일치를 본다.
      if (kind !== 'plan') {
        ev.fact('activity', { kind: 'learner_workspace_plan', autoConfirmed: true, note: '지도 진입 때 자동 확정 — 확정 클릭 없음' })
        return
      }
      await cta.click()
      const save = page.getByTestId('plan-save').first()
      await expect(save, '계획 확정 버튼이 보이지 않는다').toBeVisible({ timeout: 20_000 })
      await expect(save, '계획 확정 버튼이 잠겨 있다(자료 준비 전 · 저장 중)').toBeEnabled({ timeout: 20_000 })
      await ev.shot(page, 'plan-before-save')
      const post = page.waitForResponse((r) => r.url().includes('/api/csat/diagnosis/map/plan') && r.request().method() === 'POST', { timeout: 30_000 })
      await save.click()
      const res = await post
      ev.fact('activity', { kind: 'learner_workspace_plan', status: res.status() })
      expect(res.status(), '계획 확정 저장 실패').toBe(200)
      await expect(page.getByTestId('plan-save-state').first(), '확정 뒤 저장 상태가 saved 가 아니다').toHaveAttribute('data-state', 'saved', { timeout: 20_000 })
      await ev.shot(page, 'plan-saved')
      await page.keyboard.press('Escape')
    })

    await ev.step('J05-4 새로고침 재조회 ×2 — 같은 목표 버전 · 활동 반영 · 다음 행동 일치 · 쓰기 상한', async () => {
      await openMap(page, true)
      const first = await mapSnapshot(page)
      await ev.shot(page, 'map-after-reload')
      await openMap(page, true)
      const second = await mapSnapshot(page)
      const apiVersion = await planApiGoalVersion(page)
      const after = await ownCounts(page)
      ev.fact('after', { counts: after.counts, first, second, apiGoalVersion: apiVersion })
      expect(after.userId, '재조회 사용자가 바뀌었다').toBe(shared.userA)
      expect(second, '새로고침 두 번의 지도 상태(목표·계획·다음 행동)가 다르다').toEqual(first)
      expect(first.goalVersion, '화면의 목표 버전이 방금 저장한 버전이 아니다').toBe(shared.goalVersion)
      expect(apiVersion, '계획 API 의 목표 버전이 방금 저장한 버전이 아니다').toBe(shared.goalVersion)
      expect(first.firstAction.kind, '확정 뒤에도 계획 첫 줄이 「먼저 확정」 관문이다').not.toBe('gate')
      expect(first.firstAction.kind, '재조회 화면에 다음 행동(계획 첫 줄)이 없다').not.toBe('none')
      ev.fact('progressChanged', {
        planSummary: before.snap.planSummary !== first.planSummary,
        outcomeNext: before.snap.outcomeNext !== first.outcomeNext,
        firstAction: JSON.stringify(before.snap.firstAction) !== JSON.stringify(first.firstAction),
      })
      const deltas: Record<string, number | string> = {}
      for (const t of VIEWER_COUNTED) {
        const b = before.counts[t]
        const a = after.counts[t]
        const d = typeof a === 'number' && typeof b === 'number' ? a - b : null
        deltas[t] = d ?? 'unreadable'
        if (d !== null) {
          expect(d, `${t} 가 줄었다(삭제 금지)`).toBeGreaterThanOrEqual(0)
          expect(d, `${t} 증가가 상한 ${ROW_CAP[t]} 을 넘는다`).toBeLessThanOrEqual(ROW_CAP[t])
        }
      }
      ev.fact('viewerDeltas', deltas)
      ev.fact('writeGuardA', guardA)
      expect(guardA.blocked.goal_put + guardA.blocked.plan_post + guardA.blocked.task_done, '승인 상한을 넘는 쓰기 시도가 있었다(막음)').toBe(0)
      expect(deltas.csat_map_task_done, '과제 완료 행이 바뀌었다(이번 활동이 아니다)').toBe(0)
    })
    await page.close()
  })

  test('학습자 B — A 의 목표/계획/활동 행을 읽지 못하고, B 의 지도는 A 의 목표 버전을 쓰지 않는다(읽기만)', async ({ browser }) => {
    test.setTimeout(180_000)
    expect(shared.userA, '학습자 A 단계가 사용자 id 를 남기지 않았다').not.toBe('')
    ctxB = await openLearnerContext(browser, 'B', MAP_PATH)
    // B 는 읽기만 — 지도 쓰기 API 는 0, 분석 이벤트는 남은 몫만
    const guardB: WriteCapGuard = await guardWrites(ctxB, [
      { name: 'map_write', cap: 0, match: (m, u) => m !== 'GET' && m !== 'HEAD' && new URL(u).pathname.startsWith('/api/csat/diagnosis/map/') },
      { name: 'funnel_events', cap: FUNNEL_RESERVED_FOR_B, match: isAnalyticsEvent },
    ])
    ev.fact('writeGuardB', guardB)
    const page = await ctxB.newPage()

    await ev.step('J05-B1 B 세션으로 A 의 user_id 행 조회 — 모두 0 또는 거부', async () => {
      await openMap(page)
      const result: Record<string, number | string> = {}
      let userB = ''
      for (const t of VIEWER_COUNTED) {
        const r = await readAsViewer(page, t, `user_id=eq.${shared.userA}`)
        if (r.userId) userB = r.userId
        result[t] = r.ok ? r.count : r.reason
        if (r.ok) expect(r.count, `B 가 A 의 ${t} 행을 읽는다(RLS 경계 위반)`).toBe(0)
        else expect([401, 403, 404], `B 의 ${t} 조회가 예상 밖 오류다: ${r.reason}`).toContain(r.status)
      }
      expect(userB, 'B 세션 사용자 id 를 읽지 못했다').not.toBe('')
      expect(userB, 'B 와 A 가 같은 계정이다').not.toBe(shared.userA)
      ev.fact('boundary', { userB, readsOfA: result })
    })

    await ev.step('J05-B2 B 의 지도 · 계획 API 가 A 의 목표 버전을 보여 주지 않는다', async () => {
      const snap = await mapSnapshot(page).catch(() => null)
      const apiVersion = await planApiGoalVersion(page)
      ev.fact('learnerB.map', { snap, apiGoalVersion: apiVersion })
      await ev.shot(page, 'learner-b-map')
      expect(apiVersion, 'B 의 계획 API 가 A 의 목표 버전을 돌려준다').not.toBe(shared.goalVersion)
      if (snap) expect(snap.goalVersion, 'B 의 화면이 A 의 목표 버전을 보여 준다').not.toBe(shared.goalVersion)
    })
    await page.close()
  })
})
