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
//   - csat_map_task_done    +1 : 아직 체크하지 않은 과제 1개 완료 체크(POST /api/csat/diagnosis/map/tasks/<id> — useTaskDone 과 같은 호출)
//   - learner_workspace_plan 0 : 계획 확정 POST 는 부르지 않는다(읽기만)
//   - funnel_events        ≤ 20 : 화면 진입·토글 분석 이벤트(학습자 세션으로 셀 수 없어 사후 SQL 대조 대상)
// LIVE_VERIFIED 판정은 사후 before/after SELECT 대조(사람/Team Lead)까지 끝난 뒤다 — 이 러너의 결과는 UI·학습자 세션 증거다.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { REPO_ROOT, VIEWPORT, openLearnerContext, redact, squash, type EvidenceStep } from './b01-live-support'

const LIVE = process.env.B04_LIVE_RUN === '1'
const SKIP_REASON = '승인된 B04 live 실행에서만(B04_LIVE_RUN=1)'
const MAP_PATH = '/csat/diagnosis?tab=map'
/** 목표 점수 — 지금 저장된 목표가 있으면 그 값을 다시 저장(값 변경 없이 새 버전 1줄)하고, 없을 때만 이 값을 쓴다. */
const FALLBACK_TARGET = Number(process.env.B04_J05_GOAL_TARGET ?? '70')
/** 체크할 과제를 찾을 때 훑는 goal-plan 행 상한. */
const TASK_SCAN_LIMIT = 10

export const WRITE_CAP = {
  csat_map_goal_version: 1,
  csat_map_goal: 1,
  csat_map_task_done: 1,
  learner_workspace_plan: 0,
  funnel_events: 20,
} as const
/** 학습자 세션(RLS)으로 읽어 before/after 를 대조하는 표. 본인 SELECT 정책이 없는 표는 0 으로 읽힐 수 있어 사후 SQL 로 대조한다. */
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

    await ev.step('J05-3 계획에서 아직 하지 않은 과제 1개 고르기 → 완료 체크 1회(실제 활동)', async () => {
      await openMap(page, true)
      const planBox = page.getByTestId('goal-plan').first()
      await expect(planBox, '목표 기반 계획(goal-plan)이 보이지 않는다').toBeVisible({ timeout: 30_000 })
      // 계획은 접힌 <details> 다 — 펼쳐야 과제 버튼을 누를 수 있다.
      if ((await planBox.getAttribute('open')) === null) await planBox.locator('summary').first().click()
      const rows = planBox.getByTestId('goal-plan-task')
      const n = Math.min(await rows.count(), TASK_SCAN_LIMIT)
      expect(n, '목표 기반 계획에 과제가 없다 — 진단 기록/목표가 계획을 만들지 못했다(필수 데이터 부족)').toBeGreaterThan(0)
      // 계획 행 버튼은 지도에서 그 과제를 비추기만 한다(chooseTask(id, false)). 과제 id 는 화면이 「추천」 으로 내미는
      //   다음 행동(umap-next-task 의 data-task)에서 읽는다 — 학습자가 실제로 받는 다음 행동이 곧 이번 활동이다.
      const next = page.getByTestId('umap-next-task').first()
      await expect(next, '추천 다음 행동이 보이지 않는다').toBeVisible({ timeout: 10_000 })
      const id = (await next.getAttribute('data-task')) ?? ''
      expect(id, '추천 다음 행동에 과제 id 가 없다').not.toBe('')
      const r = await readAsViewer(page, 'csat_map_task_done', `task_id=eq.${encodeURIComponent(id)}`)
      if (!r.ok) throw new Error(`과제 완료 여부를 읽지 못했다: ${r.reason}`)
      if (r.count === 0) shared.taskId = id
      ev.fact('nextTask', { id, alreadyDone: r.count > 0 })
      expect(shared.taskId, `추천 과제 ${id} 가 이미 완료라 새 활동을 만들 수 없다`).not.toBe('')
      await ev.shot(page, 'task-selected')
      // useTaskDone.toggle 과 같은 호출(같은 출처 · 세션 쿠키) — 체크 해제(DELETE)는 부르지 않는다
      const status = await page.evaluate(async (id) => (await fetch(`/api/csat/diagnosis/map/tasks/${encodeURIComponent(id)}`, { method: 'POST' })).status, shared.taskId)
      ev.fact('activity', { kind: 'csat_map_task_done', taskId: shared.taskId, status })
      expect(status, '과제 완료 저장 실패').toBe(200)
    })

    await ev.step('J05-4 새로고침 재조회 ×2 — 같은 목표 버전 · 활동 반영 · 다음 행동 일치 · 쓰기 상한', async () => {
      await openMap(page, true)
      const first = await mapSnapshot(page)
      await ev.shot(page, 'map-after-reload')
      await openMap(page, true)
      const second = await mapSnapshot(page)
      const apiVersion = await planApiGoalVersion(page)
      const done = await readAsViewer(page, 'csat_map_task_done', `task_id=eq.${encodeURIComponent(shared.taskId)}`)
      const after = await ownCounts(page)
      ev.fact('after', { counts: after.counts, first, second, apiGoalVersion: apiVersion, taskDone: done.ok ? done.count : done.reason })
      expect(after.userId, '재조회 사용자가 바뀌었다').toBe(shared.userA)
      expect(second, '새로고침 두 번의 지도 상태(목표·계획·다음 행동)가 다르다').toEqual(first)
      expect(first.goalVersion, '화면의 목표 버전이 방금 저장한 버전이 아니다').toBe(shared.goalVersion)
      expect(apiVersion, '계획 API 의 목표 버전이 방금 저장한 버전이 아니다').toBe(shared.goalVersion)
      expect(done.ok && done.count === 1, '완료 체크가 재조회에서 보이지 않는다').toBe(true)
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
          expect(d, `${t} 증가가 상한 ${WRITE_CAP[t]} 을 넘는다`).toBeLessThanOrEqual(WRITE_CAP[t])
        }
      }
      ev.fact('viewerDeltas', deltas)
      expect(deltas.csat_map_task_done, '본인 과제 완료 행이 정확히 1 늘지 않았다').toBe(1)
    })
    await page.close()
  })

  test('학습자 B — A 의 목표/계획/활동 행을 읽지 못하고, B 의 지도는 A 의 목표 버전을 쓰지 않는다(읽기만)', async ({ browser }) => {
    test.setTimeout(180_000)
    expect(shared.userA, '학습자 A 단계가 사용자 id 를 남기지 않았다').not.toBe('')
    ctxB = await openLearnerContext(browser, 'B', MAP_PATH)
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
