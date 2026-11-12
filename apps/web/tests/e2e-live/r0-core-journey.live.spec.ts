// apps/web/tests/e2e-live/r0-core-journey.live.spec.ts
//
// R0-CORE-JOURNEY 종단 러너(갭 #1 · #8) — 정본 r0_scope.required_journey 9단계를 **새 dev 계정 하나**로 한 번에 잇는다:
//   ① anonymous_preview  ② registration_login_with_safe_state_transfer  ③ read  ④ practice  ⑤ feedback
//   ⑥ review  ⑦ unseen_transfer  ⑧ reassessment  ⑨ history
//
// 모드(둘 다 아니면 skip — 기본 실행 · CI 에서는 돌지 않는다):
//   R0_CORE_DRY=1 — 익명 단계(①)와 가입 화면 도달까지만. **모든 비-GET/HEAD 요청을 보내기 전에 끊는다**(앱 · Supabase · 분석 모두).
//                   DB 쓰기 0. 가입 버튼을 누르지 않는다.
//   R0_CORE_RUN=1 — 승인된 1회 실행 전용. 새 auth 사용자 1명을 만든다(가입 = 쓰기). 단계별 guardWrites 상한을 건다.
//                   필요 env(프로세스에만 주입 · 출력 금지): R0_CORE_EMAIL(일회용 패턴 r0core+<YYYYMMDDHHmm>@<dev 검증 도메인>)
//                   · R0_CORE_PASSWORD. 서버는 FIT_TRIAL_LINK_ENABLED=1 · NEXT_PUBLIC_FIT_TRIAL_LINK=1 로 떠 있어야 한다
//                   (기본 꺼짐 — 켜는 것은 승인 대상. 꺼져 있으면 ② 연결 단계에서 FAIL 로 멈춘다).
//
// RUN 쓰기 상한(실행 전체 · 승인 패키지와 같은 값) — 사후 SELECT 대조는 별도로 필요하다(서버 트리거 쓰기는 브라우저에서 못 막는다):
//   auth.users +1 · auth.identities +1 · auth.sessions ≤2 · profiles +1(가입 트리거)
//   fit_trial_chains +1 · fit_trial_tokens ≤3 · fit_trial_records +1 · fit_trial_pending +1 · fit_trial_claims +1
//   texts ≤2(startArticleLearning · 기사 2편) · csat_item_attempts ≤4 · article_practice_receipt ≤4 · funnel_events ≤40
//   ⑧ 재평가(2026-11-12 사용자 선택 · VRL 어휘 진단 2회): user_diagnostic_results ≤2 · user_level_snapshots ≤2 · user_profiles update ≤2
//     (재사용 계정에 기준선이 이미 있으면 각 ≤1 — 후속 1회만)
// 정리(rollback) 계획: 실행 뒤 그 사용자 id 하나로 범위를 묶은 삭제 SQL(전문 · SHA)을 따로 제시하고 별도 승인 후에만 적용한다.
//   auth.users 삭제가 profiles · texts · 시도 · 영수증을 cascade 로 지우는지 실행 전 FK 를 SELECT 로 확인한다.
//   fit_trial_claims 는 철회(withdraw)로 records.user_id 를 NULL 로 되돌릴 수 있다(DELETE 없음 — 계약 §2.2).
//
// 재시도 재사용 모드: R0_CORE_REUSE_EMAIL · R0_CORE_REUSE_PASSWORD 가 있으면 가입하지 않고 실제 /login 으로 같은 계정에 들어간다
//   (auth 사용자를 더 만들지 않는다). ①·② 는 실행하지 않고 「이전 실행 증거」로 기록한다(PASS 로 세지 않는다 — PRIOR_RUN).
//   이전 실행 증거 경로는 R0_CORE_REUSE_EVIDENCE(선택)로 남긴다. 재사용 모드의 signup 상한은 0 이다.
//   R0_CORE_RESUME_FROM=<n>(재사용 모드 전용 · 3~9): n 미만 단계는 실행하지 않고 SKIP 'PRIOR_RUN'(증거 경로 포함 · PASS 아님).
//   이미 증명된 연습 쓰기를 다시 하지 않는다. 서버 액션 상한도 실행할 단계만큼으로 줄인다(7부터면 ⑦ 하나 — 시작 1 · 제출 ≤2).
//
// ⑦ unseen_transfer: 연습은 글을 먼저 열어야 열린다(not_opened — 제품 동작). ③ 과 같은 서가 클릭으로 두 번째 글을 열고,
//   Reader 의 연습 링크로 들어가 ③ 과 다른 글인지 확인한 뒤 답한다.
//
// ③ read 전제: 서가 「연습이 준비된 글」은 article_practice_availability() 가 0이 아니어야 나온다. 0 이면 빈 상태 문구가 뜨며,
//   이는 가입 직후 계정 문제가 아니라 전 계정 공통(검수 허용 목록 기사의 csat_source_eligibility.source_updated_at 이
//   library_articles.updated_at 과 어긋나면 csat_source_is_gradeable 이 거짓)이다 — 러너는 이 원인을 명시하고 멈춘다.
//
// ⑧ reassessment(docs/final/review/R0-REASSESSMENT-CHOICE-20261112.md): ②b 기준선 = /diagnostic 첫 진단 1회 제출,
//   ⑧ = 같은 진단 재응시 → /diagnostic/history 에서 2개 이상 항목 · 최신 항목의 이전 레벨 참조와 delta 확인.
//   브라우저 쓰기 = POST /rest/v1/user_diagnostic_results(insert) + POST /rest/v1/rpc/analyze_and_apply_*diagnostic_result
//   (스냅숏 · 프로필 갱신은 이 RPC 안에서 서버가 쓴다) · 읽기 RPC recommend_word_sets_for_user(POST).
//   재개: ②b 는 ③ 앞 단계다. 재사용 모드에서 /diagnostic/history 에 항목이 이미 있으면 ②b 는 SKIP 'PRIOR_RUN'(PASS 아님)이고
//   진단 제출 상한은 1 로 줄인다. 기준선이 없고 R0_CORE_RESUME_FROM>3 이면 ⑧ 직전에 ②b 를 「기준선 선행」으로 실행한다
//   (⑧ 의 비교 전제이며 ③~⑦ 연습 쓰기를 반복하지 않는다).
//   한계(정직 표기): 측정 구성개념은 어휘 V-Level 이다 — ③~⑦ 글 연습과 같은 능력의 재평가는 아니다.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { REPO_ROOT, VIEWPORT, guardWrites, isAnalyticsEvent, redact, squash, type WriteCapGuard, type WriteCapRule } from './b01-live-support'

const DRY = process.env.R0_CORE_DRY === '1'
const RUN = process.env.R0_CORE_RUN === '1' && !DRY

export const R0_CORE_JOURNEY_STEPS = [
  'anonymous_preview',
  'registration_login_with_safe_state_transfer',
  'read',
  'practice',
  'feedback',
  'review',
  'unseen_transfer',
  'reassessment',
  'history',
] as const

/** 승인 패키지의 표 상한(브라우저 요청 단위 — 서버 행 상한은 위 주석 · 사후 SELECT) */
export const R0_CORE_REQUEST_CAPS = {
  supabase_signup: 1,
  supabase_token: 2,
  fit_trial_post: 6, // record 1 · prepare 1 · claim 1 · 여유(재시도 화면) 3 — 행 상한은 별도
  server_action: 14, // 2026-11-12 실측: 글 열기·목표 화면이 제출 전 서버 액션(읽기 포함)을 쓴다 — ③ 시작·제출 · ⑦ 열기 4 + 제출 2 · 여유. 실제 행은 표 상한·사후 SQL 로 지킨다
  funnel_events: 40,
  diagnostic_submit: 2, // ②b 기준선 1 · ⑧ 후속 1 — 기준선이 이미 있으면 실행 중 1 로 줄인다(insert · apply RPC 각각)
  diagnostic_recommend: 4, // 읽기 RPC(POST) — 제출당 최대 2회
} as const

/** 진단 쓰기 경로(브라우저 요청) */
export const R0_DIAG_INSERT_PATH = '/rest/v1/user_diagnostic_results'
export const R0_DIAG_APPLY_RE = /^\/rest\/v1\/rpc\/analyze_and_apply_(track_|comprehensive_)?diagnostic_result$/
export const R0_DIAG_RECOMMEND_PATH = '/rest/v1/rpc/recommend_word_sets_for_user'

/** 기준선이 이미 있으면 후속 1회만 허용한다. */
export function r0CoreDiagnosticSubmitCap(baselineExists: boolean): number {
  return baselineExists ? 1 : R0_CORE_REQUEST_CAPS.diagnostic_submit
}

const EMAIL_RE = /^r0core\+\d{12}@[a-z0-9.-]+$/i

/** R0_CORE_RESUME_FROM — 재사용 모드에서만 유효(3~9). 없으면 1(처음부터). 잘못된 값은 던진다. */
export function r0CoreResumeFrom(env: Record<string, string | undefined>, reuse: boolean): number {
  const raw = env.R0_CORE_RESUME_FROM
  if (raw === undefined || raw === '') return 1
  if (!reuse) throw new Error('R0_CORE_RESUME_FROM 은 재사용 모드(R0_CORE_REUSE_EMAIL · R0_CORE_REUSE_PASSWORD)에서만 쓸 수 있다')
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 3 || n > 9) throw new Error(`R0_CORE_RESUME_FROM 은 3~9 정수여야 한다: ${raw}`)
  return n
}

/** 실행할 단계만큼의 서버 액션 상한 — ③ 시작 1 · ④ 제출 2 · ⑦ 시작 1 + 제출 2 · 여유 1(목표 고르기 화면). */
export function r0CoreServerActionCap(resumeFrom: number): number {
  if (resumeFrom <= 3) return R0_CORE_REQUEST_CAPS.server_action
  // 2026-11-12 실측: ⑦ 글 열기·목표 고르기 화면이 제출 전에 서버 액션 4회(읽기 포함)를 쓴다 — 실제 행 상한은 사후 SQL(시도·영수증 ≤6)로 지킨다
  return (resumeFrom <= 4 ? 2 : 0) + (resumeFrom <= 7 ? 7 : 0) + 1
}



/** 재시도 재사용 모드 — 두 값이 모두 있을 때만. 가입하지 않는다(auth 사용자 +0). */
export function r0CoreReuse(env: Record<string, string | undefined>): { email: string; password: string; evidence: string | null } | null {
  const email = env.R0_CORE_REUSE_EMAIL ?? ''
  const password = env.R0_CORE_REUSE_PASSWORD ?? ''
  if (!email || !password) return null
  return { email, password, evidence: env.R0_CORE_REUSE_EVIDENCE || null }
}

function isWrite(method: string): boolean {
  return method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS'
}

/** RUN 상한 규칙 — 규칙에 안 걸리는 비-GET 은 `unexpected_write` 로 0 상한(보내지 않는다). */
export function r0CoreRules(): WriteCapRule[] {
  const p = (u: string) => new URL(u).pathname
  return [
    { name: 'supabase_signup', cap: R0_CORE_REQUEST_CAPS.supabase_signup, match: (m, u) => m === 'POST' && p(u) === '/auth/v1/signup' },
    { name: 'supabase_token', cap: R0_CORE_REQUEST_CAPS.supabase_token, match: (m, u) => m === 'POST' && p(u) === '/auth/v1/token' },
    { name: 'fit_trial_post', cap: R0_CORE_REQUEST_CAPS.fit_trial_post, match: (m, u) => m === 'POST' && p(u) === '/api/fit/trial' },
    { name: 'server_action', cap: R0_CORE_REQUEST_CAPS.server_action, match: (m, _u, h) => m === 'POST' && Boolean(h['next-action']) },
    { name: 'funnel_events', cap: R0_CORE_REQUEST_CAPS.funnel_events, match: isAnalyticsEvent },
    { name: 'diagnostic_insert', cap: R0_CORE_REQUEST_CAPS.diagnostic_submit, match: (m, u) => m === 'POST' && p(u) === R0_DIAG_INSERT_PATH },
    { name: 'diagnostic_apply', cap: R0_CORE_REQUEST_CAPS.diagnostic_submit, match: (m, u) => m === 'POST' && R0_DIAG_APPLY_RE.test(p(u)) },
    { name: 'diagnostic_recommend', cap: R0_CORE_REQUEST_CAPS.diagnostic_recommend, match: (m, u) => m === 'POST' && p(u) === R0_DIAG_RECOMMEND_PATH },
    { name: 'unexpected_write', cap: 0, match: (m) => isWrite(m) },
  ]
}

/** DRY — 어떤 비-GET 도 보내지 않는다(분석 이벤트 · 서버 액션 · Supabase 포함). */
export function r0CoreDryRules(): WriteCapRule[] {
  return [{ name: 'any_write', cap: 0, match: (m) => isWrite(m) }]
}

class JourneyEvidence {
  readonly dir: string
  readonly startedAt = new Date().toISOString()
  readonly steps: { step: string; status: 'PASS' | 'FAIL' | 'SKIP'; at: string; detail?: unknown }[] = []
  readonly selectors: string[] = []
  readonly facts: Record<string, unknown> = {}

  constructor(readonly mode: 'DRY' | 'RUN') {
    const stamp = this.startedAt.replace(/[-:]/g, '').slice(0, 15)
    this.dir = path.join(REPO_ROOT, '.vfc-runs', `r0-core-journey-${mode.toLowerCase()}-${stamp}`)
    fs.mkdirSync(this.dir, { recursive: true })
  }

  reached(sel: string): void {
    if (!this.selectors.includes(sel)) this.selectors.push(sel)
  }

  async step<T>(name: string, fn: () => Promise<T>): Promise<T> {
    return test.step(name, async () => {
      try {
        const r = await fn()
        this.steps.push({ step: name, status: 'PASS', at: new Date().toISOString() })
        return r
      } catch (e) {
        this.steps.push({ step: name, status: 'FAIL', at: new Date().toISOString(), detail: redact(e instanceof Error ? e.message : String(e)) })
        throw e
      } finally {
        this.save()
      }
    })
  }

  skip(name: string, why: string): void {
    this.steps.push({ step: name, status: 'SKIP', at: new Date().toISOString(), detail: why })
    this.save()
  }

  save(guard?: WriteCapGuard): void {
    if (guard) this.facts.guard = guard
    const body = {
      journey: 'R0-CORE-JOURNEY',
      mode: this.mode,
      startedAt: this.startedAt,
      savedAt: new Date().toISOString(),
      requiredJourney: R0_CORE_JOURNEY_STEPS,
      selectorsReached: this.selectors,
      facts: this.facts,
      steps: this.steps,
      verdict: this.steps.some((s) => s.status === 'FAIL') ? 'FAIL' : this.mode === 'DRY' ? 'DRY_ANON_ONLY' : 'UI_STEPS_RECORDED',
      note: 'UI 단계 기록이다. LIVE_VERIFIED 는 before/after SELECT 행 수 대조 뒤에만 내린다. SKIP 은 PASS 가 아니다.',
    }
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), redact(JSON.stringify(body, null, 2)))
  }
}

async function see(ev: JourneyEvidence, page: Page, testId: string, timeout = 30_000): Promise<void> {
  await expect(page.getByTestId(testId).first(), `${testId} 가 보이지 않는다`).toBeVisible({ timeout })
  ev.reached(testId)
}

/** ① 익명 미리보기 — /fit 체험 열기 → 문항 표시. 선택지를 고르지 않는다(DRY 는 쓰기 0, RUN 은 다음 단계에서 기록). */
async function anonymousPreview(ev: JourneyEvidence, page: Page, requireTrial: boolean): Promise<void> {
  await page.goto('/fit', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('region', { name: '진단' }), '/fit 공개 진단이 보이지 않는다').toBeVisible({ timeout: 30_000 })
  ev.reached('/fit region[진단]')
  // 고정 예시 체험은 NEXT_PUBLIC_FIT_READING_TRIAL=1 일 때만 렌더된다(기본 꺼짐). DRY 는 사실만 남기고, RUN 은 필수.
  const trialShown = await page.getByTestId('fit-reading-trial').first().isVisible({ timeout: 10_000 }).catch(() => false)
  ev.facts.readingTrialRendered = trialShown
  if (!trialShown) {
    if (requireTrial) throw new Error('fit-reading-trial 미렌더 — NEXT_PUBLIC_FIT_READING_TRIAL=1 서버가 아니다')
    return
  }
  ev.reached('fit-reading-trial')
  const cookies = await page.context().cookies()
  ev.facts.anonCookieNamesBeforeTrial = cookies.map((c) => c.name).filter((n) => !n.startsWith('sb-')).sort()
  await see(ev, page, 'fit-trial-open')
  await page.getByTestId('fit-trial-open').click()
  await see(ev, page, 'fit-trial-close')
  await see(ev, page, 'dcp-item-start')
  const choices = page.getByTestId('dcp-item-start').first().getByRole('radiogroup', { name: '선택지' }).getByRole('radio')
  ev.facts.trialChoiceCount = await choices.count()
  if ((ev.facts.trialChoiceCount as number) > 0) ev.reached('dcp-item-start radiogroup[선택지] radio')
}

test.describe('R0-CORE-JOURNEY — 익명 체험 → 가입 · 안전한 연결 → 읽기 → 연습 → 피드백 → 복습 → 미노출 전이 → 재평가 → 이력', () => {
  test.skip(!DRY && !RUN, 'R0_CORE_DRY=1 또는 승인된 R0_CORE_RUN=1 에서만')
  test.describe.configure({ mode: 'serial', retries: 0 })
  test.use({ viewport: VIEWPORT, storageState: { cookies: [], origins: [] } })

  test('DRY — 익명 단계 + 가입 화면 도달(비-GET 0)', async ({ browser }) => {
    test.skip(!DRY, 'DRY 전용')
    const ev = new JourneyEvidence('DRY')
    const ctx: BrowserContext = await browser.newContext({ viewport: VIEWPORT })
    const guard = await guardWrites(ctx, r0CoreDryRules())
    try {
      const page = await ctx.newPage()
      await ev.step('1 anonymous_preview', () => anonymousPreview(ev, page, false))
      await ev.step('2a link page gate(읽기 전용 GET)', async () => {
        const res = await page.goto('/fit/link', { waitUntil: 'domcontentloaded' })
        ev.facts.fitLinkStatus = res?.status() ?? null
        // 기본 꺼짐이면 404 — 그 자체가 「main 비활성」 사실이다. 켜져 있으면 비로그인 안내가 보여야 한다.
        // dev 의 notFound() 는 스트리밍 뒤라 200 으로 올 수 있다 — 상태 코드가 아니라 화면 존재로 판정한다.
        const shown = await page.getByTestId('trial-link').first().isVisible({ timeout: 10_000 }).catch(() => false)
        ev.facts.trialLinkRendered = shown
        if (shown) await see(ev, page, 'trial-link-signed-out')
      })
      await ev.step('2b signup 화면 도달 — 제출하지 않는다', async () => {
        await page.goto('/signup', { waitUntil: 'domcontentloaded' })
        await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 30_000 })
        ev.reached('signup input[type=email]')
        await expect(page.locator('input[type="password"]').first()).toBeVisible()
        ev.reached('signup input[type=password]')
        await expect(page.locator('button[type="submit"]').first()).toBeVisible()
        ev.reached('signup button[type=submit]')
      })
      for (const s of R0_CORE_JOURNEY_STEPS.slice(2)) ev.skip(s, 'DRY — 가입 전에서 멈춤')
      ev.facts.dryWritesSent = Object.values(guard.sent).reduce((a, b) => a + b, 0)
      ev.facts.dryWritesBlocked = guard.blocked
      ev.save(guard)
      expect(guard.sent.any_write, 'DRY 에서 비-GET 이 나갔다').toBe(0)
    } finally {
      await ctx.close()
    }
  })

  test('RUN — 새 dev 계정 9단계(승인된 1회 · 재시도는 재사용 모드)', async ({ browser }) => {
    test.skip(!RUN, '승인된 RUN 전용')
    const reuse = r0CoreReuse(process.env)
    const email = reuse?.email ?? process.env.R0_CORE_EMAIL ?? ''
    const password = reuse?.password ?? process.env.R0_CORE_PASSWORD ?? ''
    if (!reuse) expect(EMAIL_RE.test(email), 'R0_CORE_EMAIL 이 일회용 패턴 r0core+<12자리>@도메인 이 아니다').toBe(true)
    expect(password.length >= 12, '비밀번호가 없다').toBe(true)

    const ev = new JourneyEvidence('RUN')
    ev.facts.reuseMode = Boolean(reuse)
    const ctx = await browser.newContext({ viewport: VIEWPORT })
    const resumeFrom = r0CoreResumeFrom(process.env, Boolean(reuse))
    ev.facts.resumeFrom = resumeFrom
    const rules = r0CoreRules().map((r) => {
      if (reuse && r.name === 'supabase_signup') return { ...r, cap: 0 }
      if (r.name === 'server_action') return { ...r, cap: r0CoreServerActionCap(resumeFrom) }
      return r
    })
    const guard = await guardWrites(ctx, rules)
    const shared = { articleId: '', nextArticleId: '', receipts: [] as string[] }
    const diag = {
      entriesBefore: 0,
      baselineExists: false,
      baselineDone: false,
      baselineResultId: '',
      followUpResultId: '',
      snapshotIds: {} as Record<string, string | null>,
    }
    const prior = `PRIOR_RUN — 재사용 모드: 이전 실행 증거${reuse?.evidence ? ` ${reuse.evidence}` : ''}(이번 실행에서 재측정하지 않음 · PASS 아님)`
    /** n 미만이면 실행하지 않고 PRIOR_RUN SKIP 으로 남긴다. */
    const runStep = async (n: number, name: string, fn: () => Promise<unknown>): Promise<void> => {
      if (n < resumeFrom) {
        ev.steps.push({ step: name, status: 'SKIP', at: new Date().toISOString(), detail: `${prior} · R0_CORE_RESUME_FROM=${resumeFrom}` })
        ev.save()
        return
      }
      await ev.step(name, fn)
    }
    try {
      const page = await ctx.newPage()
      /** 이미 /login 화면에서 같은 계정으로 로그인한다(가입 없음 · supabase_token 1회). expectPath 면 그 경로로 돌아와야 한다. */
      const loginWithReuse = async (expectPath: string | null): Promise<void> => {
        // 하이드레이션 전에 채우면 React 가 값을 지운다 — 로드 뒤 채우고 값이 남았는지 확인한다
        await page.waitForLoadState('networkidle').catch(() => {})
        const emailBox = page.locator('input[type="email"]')
        const pwBox = page.locator('input[type="password"]')
        await expect(async () => {
          await emailBox.fill(email)
          await pwBox.fill(password)
          expect(await emailBox.inputValue()).toBe(email)
        }).toPass({ timeout: 15_000 })
        await page.locator('form button[type="submit"]').click()
        await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 })
        if (expectPath) await page.waitForURL((u) => u.pathname === expectPath, { timeout: 30_000 })
      }
      /** /diagnostic 첫(주) 진단을 끝까지 응답 → 검토 → 제출 → 결과. 결과 id 는 페이지의 insert 응답에서 읽는다(서비스 키 없음). */
      const takeDiagnostic = async (label: 'baseline' | 'followup'): Promise<string> => {
        await page.goto('/diagnostic', { waitUntil: 'domcontentloaded' })
        const blocked = page.getByTestId('diag-resume-blocked')
        const start = page.getByTestId('diag-test-start').first()
        await expect(start.or(blocked).first()).toBeVisible({ timeout: 30_000 })
        if (await blocked.isVisible().catch(() => false)) throw new Error('diag-resume-blocked — 하다 만 진단 복구 화면(실패로 기록)')
        ev.reached('diag-test-start')
        await start.click()
        const review = page.getByTestId('diag-review')
        const resultScreen = page.getByTestId('diag-result')
        const know = page.getByRole('button', { name: '알아요' })
        const unknown = page.getByRole('button', { name: '모릅니다' })
        // 마지막 응답 뒤 검토 화면 없이 바로 저장·결과로 가는 흐름이 있다(2026-11-12 실측) — 저장 응답은 루프 전부터 듣는다
        const insertRes = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === R0_DIAG_INSERT_PATH, { timeout: 600_000 })
        const applyRes = page.waitForResponse((r) => r.request().method() === 'POST' && R0_DIAG_APPLY_RE.test(new URL(r.url()).pathname), { timeout: 600_000 })
        for (let i = 0; i < 300; i += 1) {
          await expect(know.or(review).or(resultScreen).first()).toBeVisible({ timeout: 20_000 })
          if (await review.isVisible().catch(() => false)) break
          if (await resultScreen.isVisible().catch(() => false)) break
          // 결정적 응답: 3문항마다 1번 「모릅니다」 — 두 회차가 같은 규칙으로 답한다
          await (i % 3 === 2 ? unknown : know).click()
        }
        if (await review.isVisible().catch(() => false)) {
          await see(ev, page, 'diag-review')
          await page.getByTestId('diag-review-submit').click()
        } else {
          ev.facts[`${label}NoReviewStep`] = true
        }
        const ins = await insertRes
        expect(ins.ok(), `진단 결과 저장 실패 ${ins.status()}`).toBe(true)
        const row = (await ins.json().catch(() => null)) as { id?: string } | { id?: string }[] | null
        const id = (Array.isArray(row) ? row[0]?.id : row?.id) ?? ''
        const app = await applyRes
        expect(app.ok(), `진단 분석 반영 실패 ${app.status()}`).toBe(true)
        const applied = (await app.json().catch(() => null)) as Record<string, unknown> | Record<string, unknown>[] | null
        const a = Array.isArray(applied) ? applied[0] : applied
        const snap = a && typeof a === 'object' ? (a.snapshot_id ?? a.level_snapshot_id ?? null) : null
        diag.snapshotIds[label] = typeof snap === 'string' ? snap : null
        await see(ev, page, 'diag-result', 60_000)
        expect(id, '진단 결과 id 를 읽지 못했다').not.toBe('')
        return id
      }
      if (reuse) {
        ev.steps.push({ step: '1 anonymous_preview', status: 'SKIP', at: new Date().toISOString(), detail: prior })
        ev.steps.push({ step: '2 registration_login_with_safe_state_transfer', status: 'SKIP', at: new Date().toISOString(), detail: prior })
        await ev.step('2r login(재사용 계정 · 가입 없음)', async () => {
          await page.goto('/login?next=%2Flibrary%2Fscripts', { waitUntil: 'domcontentloaded' })
          await loginWithReuse(null)
        })
      } else {
      await ev.step('1 anonymous_preview', async () => {
        await anonymousPreview(ev, page, true)
        const item = page.getByTestId('dcp-item-start').first()
        await item.getByRole('radiogroup', { name: '선택지' }).getByRole('radio').first().click()
        await item.getByRole('button', { name: '제출', exact: true }).click()
        await see(ev, page, 'fit-trial-record-saved', 30_000)
      })

      await ev.step('2 registration_login_with_safe_state_transfer', async () => {
        await page.getByTestId('fit-trial-link-signup').click()
        // 가입 폼 필수: 이름(2~20자) · 이용약관 · 개인정보 처리방침 동의(마케팅은 선택 — 체크하지 않는다)
        await page.locator('input[autocomplete="name"]').fill('R0 검증')
        const boxes = page.getByRole('checkbox')
        await boxes.nth(0).check({ force: true }) // 숨긴 input 위에 커스텀 상자를 그린다
        await boxes.nth(1).check({ force: true })
        await page.locator('input[type="email"]').fill(email)
        await page.locator('input[type="password"]').first().fill(password)
        const confirm = page.locator('input[type="password"]').nth(1)
        if (await confirm.count()) await confirm.fill(password)
        await page.locator('button[type="submit"]').first().click()
        await page.waitForURL((u) => !u.pathname.startsWith('/signup'), { timeout: 45_000 })
        if (page.url().includes('/verify-email')) throw new Error('메일 인증 대기 — dev 프로젝트 자동 확인이 꺼져 있다(승인 패키지 전제 위반)')
        if (!page.url().includes('/fit/link')) await page.goto('/fit/link', { waitUntil: 'domcontentloaded' })
        await see(ev, page, 'trial-link-prepare')
        await page.getByTestId('trial-link-prepare').click()
        await see(ev, page, 'trial-link-agree')
        await expect(page.getByTestId('trial-link-accept')).toBeDisabled() // 동의 전 연결 불가
        await page.getByTestId('trial-link-agree').check()
        await page.getByTestId('trial-link-accept').click()
        await see(ev, page, 'trial-link-linked')
        const names = (await ctx.cookies()).map((c) => c.name)
        ev.facts.cookieNamesAfterLink = names.filter((n) => n.startsWith('__Host-')).sort()
      })
      }

      /** 서가 「연습이 준비된 글」 링크(2편 이상) — 읽기 GET 만. 빈/실패는 원인을 적고 멈춘다. */
      const shelfLinks = async () => {
        await page.goto('/library/scripts', { waitUntil: 'domcontentloaded' })
        const open = page.getByTestId('first-article-goal-open')
        // 학습자가 실제로 보는 결과 중 하나를 기다린다 — 목록 · 빈 상태 · 조회 실패. 빈/실패는 원인을 적고 멈춘다.
        const list = page.getByTestId('first-article-goal-list')
        const empty = page.getByTestId('first-article-goal-empty')
        const failed = page.getByTestId('first-article-goal-failed')
        // 하이드레이션 전 isVisible 은 false — 열기 단추나 결과가 그려질 때까지 기다린 뒤 판단한다(2026-11-12 실측)
        await expect(open.or(list).or(empty).or(failed).first()).toBeVisible({ timeout: 30_000 })
        if (await open.isVisible().catch(() => false)) await open.click()
        await expect(list.or(empty).or(failed).first()).toBeVisible({ timeout: 30_000 })
        if (await empty.isVisible().catch(() => false)) {
          throw new Error('PRECONDITION_NO_PRACTICE_READY — 서가 「연습이 준비된 글」 0편(article_practice_availability 0행 · 전 계정 공통). csat_source_eligibility 신선도(source_updated_at = library_articles.updated_at) 재판정 후 재시도')
        }
        if (await failed.isVisible().catch(() => false)) throw new Error('연습 준비 여부 조회 실패(first-article-goal-failed)')
        const links = list.getByTestId('article-practice-available').locator('xpath=ancestor::a[starts-with(@href, "/library/scripts/")][1]')
        expect(await links.count(), '연습 준비된 글이 2편 미만 — 미노출 전이 단계 불가').toBeGreaterThanOrEqual(2)
        const href0 = (await links.nth(0).getAttribute('href')) ?? ''
        const href1 = (await links.nth(1).getAttribute('href')) ?? ''
        shared.articleId = href0.split('/').pop() ?? ''
        shared.nextArticleId = href1.split('/').pop() ?? ''
        return links
      }

      // ②b 기준선 — ③ 앞 단계. 재사용 계정은 기존 기록을 먼저 읽는다(GET).
      if (reuse) {
        await page.goto('/diagnostic/history', { waitUntil: 'domcontentloaded' })
        await expect(page.locator('body')).toContainText(/진단|기록/, { timeout: 30_000 })
        await expect(page.getByTestId('history-read-failure'), '진단 기록 읽기 실패 — 기준선 존재를 판정할 수 없다').toHaveCount(0)
        diag.entriesBefore = await page.getByTestId('history-entry').count()
        diag.baselineExists = diag.entriesBefore >= 1
        ev.facts.diagnosticEntriesBefore = diag.entriesBefore
      }
      const submitCap = r0CoreDiagnosticSubmitCap(diag.baselineExists)
      for (const r of rules) if (r.name === 'diagnostic_insert' || r.name === 'diagnostic_apply') r.cap = submitCap
      ev.facts.diagnosticSubmitCap = submitCap
      if (diag.baselineExists) {
        ev.steps.push({ step: '2b baseline', status: 'SKIP', at: new Date().toISOString(), detail: `${prior} · 기준선 진단 기록 ${diag.entriesBefore}건 존재` })
        ev.save()
      } else if (resumeFrom <= 3) {
        await ev.step('2b baseline — /diagnostic 첫 진단', async () => {
          diag.baselineResultId = await takeDiagnostic('baseline')
          diag.baselineDone = true
        })
      }

      await runStep(3, '3 read', async () => {
        const links = await shelfLinks()
        await links.nth(0).click()
        await see(ev, page, 'reader-article-practice')
      })

      const practiceArticle = async (articleId: string, label: string, alreadyThere = false) => {
        if (!alreadyThere) await page.goto(`/practice/article/${articleId}`, { waitUntil: 'domcontentloaded' })
        const picker = page.getByTestId('article-goal-picker')
        await expect(picker.or(page.getByTestId('dcp-item-start')).first()).toBeVisible({ timeout: 30_000 })
        if (await picker.isVisible().catch(() => false)) {
          await picker.getByRole('radio', { name: '목표 없이 연습하기' }).check()
          await picker.getByTestId('article-goal-start').click()
        }
        for (let n = 1; n <= 2; n += 1) {
          const item = page.getByTestId('dcp-item-start').first()
          await expect(page.getByRole('group', { name: `${n}번 문항` })).toBeVisible({ timeout: 20_000 })
          await item.getByRole('radiogroup', { name: '선택지' }).getByRole('radio').first().click()
          await item.getByRole('button', { name: '제출', exact: true }).click()
          await see(ev, page, 'dcp-feedback-title', 45_000)
          const r = page.getByTestId('article-receipt-link')
          if (await r.count()) shared.receipts.push(`${label}:${(await r.first().getAttribute('href')) ?? ''}`)
          const next = page.getByRole('button', { name: /다음/ })
          if (n < 2 && (await next.count())) await next.first().click()
        }
      }

      await runStep(4, '4 practice + 5 feedback', () => practiceArticle(shared.articleId, 'seen'))
      if (resumeFrom <= 4) ev.steps.push({ step: '5 feedback', status: 'PASS', at: new Date().toISOString(), detail: '4 단계 안에서 dcp-feedback-title 2회' })
      else ev.steps.push({ step: '5 feedback', status: 'SKIP', at: new Date().toISOString(), detail: `${prior} · R0_CORE_RESUME_FROM=${resumeFrom}` })

      // 연습 도중 새로고침은 설계상 새 세션(목표 고르기)이다(J04-6). dcp-revisit 은 세트 완료 화면에만 있다.
      // 실제 복습 경로 = /practice 「지난 응답」 → 영수증(읽기 전용 GET · 쓰기 0 · 제출 단추 없음).
      await runStep(6, '6 review — 지난 응답 목록 → 영수증 재조회(재제출 없음)', async () => {
        await page.goto('/practice', { waitUntil: 'domcontentloaded' })
        const history = page.getByTestId('practice-history')
        await expect(history).toBeVisible({ timeout: 30_000 })
        await expect(history).toHaveAttribute('data-state', 'ok')
        const open = page.getByTestId('practice-history-open')
        await expect(open.first()).toBeVisible({ timeout: 20_000 })
        expect(await open.count(), '지난 응답이 2건 미만').toBeGreaterThanOrEqual(2)
        const href = (await open.first().getAttribute('href')) ?? ''
        expect(href).toMatch(/^\/practice\/receipt\//)
        await page.goto(href, { waitUntil: 'domcontentloaded' })
        await see(ev, page, 'receipt-ready')
        await expect(page.getByTestId('receipt-choices').locator('li[data-mine]')).toHaveCount(1)
        await expect(page.getByRole('button', { name: '제출', exact: true }), '영수증 화면에 「제출」 단추가 있다').toHaveCount(0)
      })

      // 연습은 글을 먼저 열어야 열린다(not_opened). ③ 과 같은 서가 클릭으로 두 번째 글을 열고 Reader 의 연습 링크로 들어간다.
      await runStep(7, '7 unseen_transfer — 두 번째 글 열기 → 연습', async () => {
        const links = await shelfLinks() // 재개 실행이면 ③ 의 글(첫 번째)도 같은 순서로 다시 확인된다
        expect(shared.nextArticleId, '두 번째 글 id 가 비었다').not.toBe('')
        expect(shared.nextArticleId, '③ 과 같은 글이다 — 미노출 전이가 아니다').not.toBe(shared.articleId)
        await links.nth(1).click()
        await see(ev, page, 'reader-article-practice')
        const practiceHref = (await page.getByTestId('reader-article-practice').first().getAttribute('href')) ?? ''
        expect(practiceHref, 'Reader 연습 링크가 두 번째 글이 아니다').toBe(`/practice/article/${shared.nextArticleId}`)
        await page.getByTestId('reader-article-practice').first().click()
        await page.waitForURL((u) => u.pathname === practiceHref, { timeout: 30_000 })
        await practiceArticle(shared.nextArticleId, 'unseen', true)
      })

      if (!diag.baselineDone && !diag.baselineExists) {
        // RESUME_FROM>3 이고 기준선이 없다 — ⑧ 의 비교 전제라 여기서 한 번 만든다(연습 쓰기 반복 없음)
        await ev.step('2b baseline — 기준선 선행(재개 실행 · 기준선 없음)', async () => {
          diag.baselineResultId = await takeDiagnostic('baseline')
          diag.baselineDone = true
        })
      }

      await ev.step('8 reassessment — 같은 진단 재응시 → /diagnostic/history 대조', async () => {
        // 재시도: 같은 승인 실행에서 후속 진단이 이미 저장됐으면(R0_CORE_FOLLOWUP_DONE=1 · 기록 ≥2) 다시 응시하지 않는다 — 진단 쓰기 상한 2 보호
        if (process.env.R0_CORE_FOLLOWUP_DONE === '1' && diag.entriesBefore >= 2) {
          ev.facts.followupReused = '이전 시도에서 후속 진단 저장 완료 — 재응시 없음(쓰기 0)'
          diag.entriesBefore = diag.entriesBefore - 1
        } else {
          diag.followUpResultId = await takeDiagnostic('followup')
        }
        await page.goto('/diagnostic/history', { waitUntil: 'domcontentloaded' })
        const entries = page.getByTestId('history-entry')
        await expect(entries.first()).toBeVisible({ timeout: 30_000 })
        ev.reached('history-entry')
        await expect(page.getByTestId('history-read-failure'), '진단 기록 읽기 실패').toHaveCount(0)
        ev.facts.historyReadStatus = (await page.getByTestId('history-read-status').count()) ? 'ok(retried)' : 'ok'
        const count = await entries.count()
        ev.facts.historyEntries = count
        expect(count, '진단 기록이 2개 미만 — 기준선 대비 비교 불가').toBeGreaterThanOrEqual(Math.max(2, diag.entriesBefore + 1))
        const latest = entries.first() // taken_at 내림차순
        await expect(latest, '최신 항목이 이전 레벨(기준선)을 참조하지 않는다').toHaveAttribute('data-has-previous', 'true')
        const delta = await latest.getAttribute('data-delta')
        expect(delta, '최신 항목에 delta 가 없다').not.toBeNull()
        ev.facts.reassessmentDelta = Number(delta)
        ev.facts.reassessmentDeltaShown = Number(delta) !== 0 // 0 은 화면에 숫자를 그리지 않는다(변화 없음)
        ev.facts.diagnosticResultIds = { baseline: diag.baselineResultId, followUp: diag.followUpResultId }
        ev.facts.diagnosticSnapshotIds = diag.snapshotIds

        // 8b 글 연습 재평가(VG-L2-A3 · 읽기만) — /practice 「기준선 대비」 카드: 처음 연습한 글 vs 처음 보는 다른 글 · 조건 · 불확실성.
        await page.goto('/practice', { waitUntil: 'domcontentloaded' })
        const card = page.getByTestId('practice-reassessment')
        await expect(card, '기준선 대비 카드가 없다(연습 글 2편 미만?)').toBeVisible({ timeout: 30_000 })
        ev.reached('practice-reassessment')
        const baseSide = card.getByTestId('practice-reassessment-baseline')
        const lateSide = card.getByTestId('practice-reassessment-latest')
        const baseId = (await baseSide.getAttribute('data-article-id')) ?? ''
        const lateId = (await lateSide.getAttribute('data-article-id')) ?? ''
        expect(baseId, '기준선 글 id 가 비었다').not.toBe('')
        expect(lateId, '비교 글이 기준선과 같은 글이다 — 처음 보는 글 비교가 아니다').not.toBe(baseId)
        // 이번 실행이 ③·⑦ 을 했으면 그 두 글이어야 한다(재개 실행은 env 의 이전 연습 id 로 대조)
        const priorPracticed = (process.env.R0_CORE_PRACTICED_ARTICLE_IDS ?? '').split(',').map((x) => x.trim()).filter(Boolean)
        const known = [shared.articleId, shared.nextArticleId, ...priorPracticed].filter(Boolean)
        if (known.length >= 2) {
          expect(known, `기준선 ${baseId} 이 이 계정이 연습한 글이 아니다`).toContain(baseId)
          expect(known, `비교 ${lateId} 가 이 계정이 연습한 글이 아니다`).toContain(lateId)
        }
        await expect(card.getByTestId('practice-reassessment-conditions')).toContainText('서로 다른 글')
        await expect(card.getByTestId('practice-reassessment-conditions')).toContainText('힌트')
        const unc = card.getByTestId('practice-reassessment-uncertainty')
        await expect(unc).toContainText(/근거 부족 — 문항 \d+개|단정할 수 없어요/)
        ev.facts.reassessmentCard = {
          baseline: { articleId: baseId, correct: Number(await baseSide.getAttribute('data-correct')), total: Number(await baseSide.getAttribute('data-total')) },
          latest: { articleId: lateId, correct: Number(await lateSide.getAttribute('data-correct')), total: Number(await lateSide.getAttribute('data-total')) },
          uncertainty: await card.getAttribute('data-uncertainty'),
        }
      })

      await ev.step('9 history', async () => {
        await page.goto('/practice', { waitUntil: 'domcontentloaded' })
        await expect(page.locator('body')).toContainText(/지난 응답|기록/, { timeout: 30_000 })
        const res = await page.request.get('/api/fit/trial')
        ev.facts.linkedTrialResultStatus = res.status()
        ev.facts.receipts = shared.receipts.length

        // 9b 다음 행동 — /dashboard 「최근」 줄의 읽기 연습 칸이 방금 연습한 기사로 「다시 연습」 을 건다(읽기만).
        await page.goto('/dashboard', { waitUntil: 'domcontentloaded' })
        const recent = page.getByRole('region', { name: /^최근 학습 활동 \d+건$/ })
        await expect(recent).toBeVisible({ timeout: 30_000 })
        ev.reached('dashboard section[aria-label^=최근 학습 활동]')
        const nextLink = recent.locator('li[data-source="reading_practice"] a').first()
        await expect(nextLink, '대시보드 최근 줄에 읽기 연습 「다시 연습」 링크가 없다').toBeVisible({ timeout: 30_000 })
        ev.reached('dashboard li[data-source=reading_practice] a')
        const nextHref = (await nextLink.getAttribute('href')) ?? ''
        ev.facts.dashboardNextActionHref = nextHref
        // 재개 실행에서는 ③·⑦ 이 건너뛰어져 이번 실행이 기사 id 를 모른다 — 이전 실행의 연습 기사 id 를 env 로 받는다(R0_CORE_PRACTICED_ARTICLE_IDS, 쉼표)
        const priorIds = (process.env.R0_CORE_PRACTICED_ARTICLE_IDS ?? '').split(',').map((x) => x.trim()).filter(Boolean)
        const practiced = [shared.nextArticleId, shared.articleId, ...priorIds].filter(Boolean).map((id) => `/practice/article/${id}`)
        expect(practiced, `대시보드 다음 행동 ${nextHref} 이 방금 연습한 기사가 아니다`).toContain(nextHref)

        // 9c 인증 실패 복귀 — 세션 쿠키를 지워 만료를 재현 → /login?next=/dashboard → 같은 계정 로그인 → /dashboard 로 돌아온다.
        await ctx.clearCookies()
        await page.goto('/dashboard', { waitUntil: 'domcontentloaded' })
        await page.waitForURL((u) => u.pathname === '/login', { timeout: 30_000 })
        const loginUrl = new URL(page.url())
        ev.facts.authFailureRedirect = `${loginUrl.pathname}?next=${loginUrl.searchParams.get('next') ?? ''}`
        expect(loginUrl.searchParams.get('next'), '만료 뒤 복귀 경로(next)가 /dashboard 가 아니다').toBe('/dashboard')
        ev.reached('login?next=/dashboard (쿠키 삭제 뒤)')
        await loginWithReuse('/dashboard')
        expect(new URL(page.url()).pathname, '로그인 뒤 같은 화면으로 돌아오지 않았다').toBe('/dashboard')
        await expect(page.getByRole('region', { name: /^최근 학습 활동 \d+건$/ })).toBeVisible({ timeout: 30_000 })
        ev.reached('dashboard 복귀(재로그인)')
      })
      ev.facts.articles = { seen: shared.articleId, unseen: shared.nextArticleId }
      ev.save(guard)
      expect(guard.blocked.unexpected_write, `예상 밖 쓰기 시도: ${squash(JSON.stringify(guard.blocked))}`).toBe(0)
    } finally {
      ev.save(guard)
      await ctx.close()
    }
  })
})
