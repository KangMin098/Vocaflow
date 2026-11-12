// apps/web/tests/e2e-live/b01-live-support.ts
//
// B01 실제 저장·재조회 수용 러너(J03 · J04)의 공용 지원 — docs/final/review/B01-live-save-reentry-package-20261110.md 의 절차를
// 승인된 범위 그대로 1회 자동 실행하기 위한 것이다.
//
// - 게이트: B01_LIVE_RUN=1 이 아니면 모든 스펙이 skip 이다(기본 실행 · CI 에서 돌지 않는다). skip 은 PASS 가 아니다.
// - 자격: VFC_STORY_DEV_LEARNER_{A,B}_EMAIL / _PASSWORD 환경변수에서만 읽고, 값은 어디에도 출력하지 않는다(증거 · 오류 문자열 포함).
//   bin/qa-withenv.mjs --dotenv 가 프로세스에만 주입한다. .env* 를 직접 읽지 않는다.
// - 로그인: 실제 /login 화면(tests/e2e/utils/auth.ts 와 같은 흐름). 학습자별 storageState 를 playwright-auth/ 에 두고
//   아직 유효하면 재사용한다 — 같은 실행 안에서 로그인 횟수를 줄여 GoTrue 멈춤을 피한다(auth.ts 실측 2026-09-06).
//   tests/e2e/utils/auth.ts 를 직접 import 하지 않는 이유: 그 모듈은 fixtures/test-user 를 거쳐 PLAYWRIGHT_TEST_PASSWORD 가 없으면
//   모듈 평가 시점에 throw 라, live 자격만 있는 승인 실행에서 스펙 수집 자체가 깨진다.
// - 증거: .vfc-runs/b01-<journey>-<YYYYMMDD>/ 에 단계 스크린샷(1440×1000)과 evidence.json. 같은 날 두 번째 실행은 시각 접미사로
//   따로 둔다(앞선 증거를 덮지 않는다).

import fs from 'node:fs'
import path from 'node:path'

import { test, type Browser, type BrowserContext, type Page } from '@playwright/test'

export const LIVE = process.env.B01_LIVE_RUN === '1'
export const LIVE_SKIP_REASON = '승인된 B01 live 실행에서만'
export const VIEWPORT = { width: 1440, height: 1000 } as const
export const REPO_ROOT = path.resolve(__dirname, '../../../..')
const AUTH_DIR = path.resolve(__dirname, '../../playwright-auth')

export type Learner = 'A' | 'B'
export type StepStatus = 'PASS' | 'FAIL' | 'SKIP'

export interface EvidenceStep {
  step: string
  status: StepStatus
  at: string
  detail?: Record<string, unknown>
}

function nowIso(): string {
  return new Date().toISOString()
}

/** 자격 값이 오류 문자열에 섞여 나가지 않게 가린다(값은 비교에만 쓴다). */
function secretValues(): string[] {
  const out: string[] = []
  for (const learner of ['A', 'B'] as const) {
    for (const key of ['EMAIL', 'PASSWORD'] as const) {
      const v = process.env[`VFC_STORY_DEV_LEARNER_${learner}_${key}`]
      if (v && v.length > 0) out.push(v)
    }
  }
  return out
}

export function redact(text: string): string {
  let s = text
  for (const v of secretValues()) s = s.split(v).join('[redacted]')
  return s
}

export function learnerCredentials(learner: Learner): { email: string; password: string } {
  const prefix = `VFC_STORY_DEV_LEARNER_${learner}`
  const email = process.env[`${prefix}_EMAIL`]
  const password = process.env[`${prefix}_PASSWORD`]
  if (!email || !password) {
    throw new Error(`${prefix}_EMAIL / ${prefix}_PASSWORD 가 프로세스 환경에 없다 — bin/qa-withenv.mjs --dotenv 로 주입한다(값은 출력하지 않는다)`)
  }
  return { email, password }
}

/** 실제 /login 로그인 한 번 — 성공하면 next 로 복귀한 상태다. 자동 재시도는 없다(retries 0 · 승인 1회 실행). */
export async function loginAs(page: Page, learner: Learner, next: string): Promise<void> {
  const { email, password } = learnerCredentials(learner)
  await page.goto(`/login?next=${encodeURIComponent(next)}`, { waitUntil: 'domcontentloaded' })
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill(password)
  await page.locator('form button[type="submit"]').click()
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30_000 })
}

export function learnerStatePath(learner: Learner): string {
  return path.join(AUTH_DIR, `.auth-b01-learner-${learner.toLowerCase()}.json`)
}

/**
 * 학습자 컨텍스트 — 저장된 로그인 상태가 아직 유효하면 재사용하고, 아니면 실제 /login 으로 새로 로그인해 저장한다.
 * 유효성은 나이가 아니라 실제 확인(보호 경로가 /login 으로 튕기는지)으로 판정한다(auth.ts ensureAuthState 와 같은 이유).
 */
/**
 * 넷째 인자 — 문자열이면 baseURL(러너가 직접 띄운 브라우저: 설정의 use.baseURL 이 붙지 않는다),
 * 함수면 onContext(첫 요청 전에 쓰기 차단 guardWrites 를 걸어 확인 탐색의 화면 진입 이벤트도 상한에 센다).
 */
export async function openLearnerContext(
  browser: Browser,
  learner: Learner,
  probePath: string,
  opt?: string | ((ctx: BrowserContext) => Promise<void>),
): Promise<BrowserContext> {
  const baseURL = typeof opt === 'string' ? opt : undefined
  const onContext = typeof opt === 'function' ? opt : undefined
  fs.mkdirSync(AUTH_DIR, { recursive: true })
  const statePath = learnerStatePath(learner)
  if (fs.existsSync(statePath)) {
    const reuse = await browser.newContext({ storageState: statePath, viewport: VIEWPORT, ...(baseURL ? { baseURL } : {}) })
    if (onContext) await onContext(reuse)
    const probe = await reuse.newPage()
    let valid = false
    try {
      await probe.goto(probePath, { waitUntil: 'domcontentloaded' })
      valid = !/\/login/.test(probe.url())
    } catch {
      valid = false
    }
    await probe.close()
    if (valid) return reuse
    await reuse.close()
  }
  const ctx = await browser.newContext({ viewport: VIEWPORT, ...(baseURL ? { baseURL } : {}) })
  if (onContext) await onContext(ctx)
  const page = await ctx.newPage()
  try {
    await loginAs(page, learner, probePath)
    await ctx.storageState({ path: statePath })
  } finally {
    await page.close()
  }
  return ctx
}

/** 정수 하나를 읽는다 — 수치가 없으면 null(0 으로 접지 않는다). */
export function firstInt(text: string | null | undefined): number | null {
  if (!text) return null
  const m = text.replace(/,/g, '').match(/-?\d+/)
  return m ? Number(m[0]) : null
}

/** /flashcard 허브 ModuleHero 의 수치 하나(`data-hero-stat` 라벨). 없으면 null. */
export async function heroStat(page: Page, label: string): Promise<number | null> {
  const el = page.locator(`[data-hero-stat="${label}"]`)
  if ((await el.count()) === 0) return null
  return firstInt(await el.first().innerText())
}

/** 화면 문자열을 비교용으로 정규화한다(공백만 접는다). */
export function squash(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

export class Evidence {
  readonly dir: string
  readonly startedAt = nowIso()
  readonly steps: EvidenceStep[] = []
  readonly facts: Record<string, unknown> = {}
  private shots = 0

  constructor(readonly journey: 'j03' | 'j04', readonly meta: Record<string, unknown>) {
    const date = this.startedAt.slice(0, 10).replace(/-/g, '')
    const base = path.join(REPO_ROOT, '.vfc-runs', `b01-${journey}-${date}`)
    const stamp = this.startedAt.slice(11, 19).replace(/:/g, '')
    this.dir = fs.existsSync(path.join(base, 'evidence.json')) ? `${base}-${stamp}` : base
    fs.mkdirSync(this.dir, { recursive: true })
  }

  /** 단계 스크린샷(뷰포트 1440×1000) — 파일명 순번으로 순서를 남긴다. */
  async shot(page: Page, name: string): Promise<string> {
    this.shots += 1
    const file = `${String(this.shots).padStart(2, '0')}-${name}.png`
    await page.screenshot({ path: path.join(this.dir, file), fullPage: false })
    return file
  }

  /** 한 단계 — 실패하면 그 자리에서 기록 · 저장하고 다시 던진다(자동 재시도 없음 · 다음 단계로 가지 않는다). */
  async step<T>(name: string, fn: () => Promise<T>): Promise<T> {
    return test.step(name, async () => {
      try {
        const result = await fn()
        this.steps.push({ step: name, status: 'PASS', at: nowIso() })
        this.save()
        return result
      } catch (error) {
        this.steps.push({ step: name, status: 'FAIL', at: nowIso(), detail: { error: redact(error instanceof Error ? error.message : String(error)) } })
        this.save()
        throw error
      }
    })
  }

  /** 실행하지 않은 선택 단계 — PASS 가 아니라 SKIP 으로 남긴다. */
  skip(name: string, why: string): void {
    this.steps.push({ step: name, status: 'SKIP', at: nowIso(), detail: { why } })
    this.save()
  }

  fact(key: string, value: unknown): void {
    this.facts[key] = value
    this.save()
  }

  save(): void {
    const body = {
      journey: `B01-${this.journey.toUpperCase()}`,
      package: 'docs/final/review/B01-live-save-reentry-package-20261110.md',
      startedAt: this.startedAt,
      savedAt: nowIso(),
      meta: this.meta,
      facts: this.facts,
      steps: this.steps,
      verdict: this.steps.some((s) => s.status === 'FAIL') ? 'FAIL' : this.steps.length === 0 ? 'NOT_RUN' : 'UI_STEPS_PASS',
      note: 'UI 단계 결과다. LIVE_VERIFIED 판정은 패키지 ①④ 의 before/after SELECT 행 수 대조까지 끝난 뒤 사람이 내린다.',
    }
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), redact(JSON.stringify(body, null, 2)))
  }
}

/** 쓰기 상한 규칙 — 브라우저가 내보내는 쓰기 요청 한 종류와 그 승인 상한. */
export interface WriteCapRule {
  /** 증거에 남는 이름(표 · API) */
  name: string
  /** 이 요청이 이 규칙의 쓰기인가 */
  match: (method: string, url: string, headers: Record<string, string>) => boolean
  /** 승인된 최대 횟수 — 넘는 요청은 보내지 않고 막는다 */
  cap: number
}

export interface WriteCapGuard {
  /** 규칙별 실제로 보낸 횟수(막힌 요청 제외) */
  sent: Record<string, number>
  /** 규칙별 상한 도달로 막은 횟수 — 0 이 아니면 러너가 상한에 닿았다는 뜻 */
  blocked: Record<string, number>
}

/**
 * 승인 상한에 닿으면 추가 쓰기를 **보내지 않는다**(2026-11-12 — B04 에서 화면 진입 분석 이벤트가 재시도마다 쌓여
 *   승인 상한을 넘었다). 컨텍스트의 모든 페이지에 걸린다. 서버가 직접 쓰는 행은 막지 못하므로, 서버 쓰기를 일으키는
 *   API 호출 자체를 규칙으로 걸어 둔다. 사후 SQL 대조는 그대로 필요하다.
 */
export async function guardWrites(ctx: BrowserContext, rules: WriteCapRule[], shared?: WriteCapGuard): Promise<WriteCapGuard> {
  // shared — 여러 컨텍스트(재사용 확인 → 새 로그인)에 같은 집계를 이어 쓴다(상한은 실행 전체 기준)
  const guard: WriteCapGuard = shared ?? { sent: {}, blocked: {} }
  for (const r of rules) {
    guard.sent[r.name] ??= 0
    guard.blocked[r.name] ??= 0
  }
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const rule = rules.find((r) => r.match(req.method(), req.url(), req.headers()))
    if (!rule) return route.fallback()
    if (guard.sent[rule.name] >= rule.cap) {
      guard.blocked[rule.name] += 1
      return route.abort('blockedbyclient')
    }
    guard.sent[rule.name] += 1
    return route.fallback()
  })
  return guard
}

/** 분석 이벤트 수신구(/api/analytics/event → funnel_events) 쓰기 */
export const isAnalyticsEvent = (method: string, url: string): boolean => method === 'POST' && new URL(url).pathname === '/api/analytics/event'
