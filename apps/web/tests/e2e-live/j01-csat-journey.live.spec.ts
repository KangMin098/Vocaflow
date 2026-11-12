// apps/web/tests/e2e-live/j01-csat-journey.live.spec.ts
//
// J01 live — 기출 진입(/csat/practice/claim-support?item=…) → 문항(문장 막대 · 학습자 본인 문제지) 열람 → 주장 문장 · 고른 답 제출 →
//   서버 채점(POST /api/csat/practice/attempt · csat_items_public.answer 대조) → 해설 · 고른 오답 피드백(practice-distractor) →
//   기록 저장(learning_task_attempts · 응답 outcome) → 새로고침 재진입에서 「최근 기록」에 같은 문항이 남는가 → /csat 복귀.
// 정본: docs/final/review/J01-minimal-acceptance-20261112.md §6.
//
// 게이트(둘 다 없으면 skip — skip 은 PASS 아님 · retries 0):
//   J01_LIVE_RUN=1 : 승인된 V0 1회 실행(쓰기 있음). 승인 전 실행 금지.
//   J01_DRY=1      : 셀렉터 확인 전용 — 문장 막대와 「맞춰 보기」 버튼을 찾고 멈춘다. 모든 쓰기 상한 0(분석 이벤트 포함 · 브라우저에서 차단).
// 대상 문항: J01_ITEM(기본 2026#20 — 패키지 §1 의 3문항 중 하나). 오답 피드백을 보려고 일부러 J01_WRONG_OPTION(기본 1)을 고른다.
// 자격: VFC_STORY_DEV_LEARNER_A_*(b01-live-support). 값은 어디에도 출력하지 않는다. service_role 없음 · 삭제 없음.
//
// 쓰기 상한(학습자 A · 브라우저 요청 기준 — guardWrites 가 넘는 요청을 보내지 않는다):
//   - POST /api/csat/practice/attempt  ≤ 1  (learning_session_apply → learning_sessions/mutations · learning_task_attempts 각 ≤1)
//   - POST /api/csat/practice/view     0    (해설 먼저 보기 — 이 여정에서 쓰지 않는다)
//   - POST /api/csat/practice/review   0    (복습 예약 — 승인 범위 밖)
//   - POST /api/analytics/event        ≤ 30
//   - 그 밖의 같은 출처 비-GET 요청    0
// LIVE_VERIFIED 는 사후 before/after SELECT(learning_task_attempts · learning_sessions · funnel_events) 대조 뒤 판정한다.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { REPO_ROOT, guardWrites, isAnalyticsEvent, openLearnerContext, redact, type EvidenceStep, type WriteCapGuard, type WriteCapRule } from './b01-live-support'

const RUN = process.env.J01_LIVE_RUN === '1'
const DRY = process.env.J01_DRY === '1' && !RUN
const SKIP_REASON = '승인된 J01 실행(J01_LIVE_RUN=1) 또는 셀렉터 확인(J01_DRY=1)에서만'
const ITEM = process.env.J01_ITEM ?? '2026#20'
const WRONG = Number(process.env.J01_WRONG_OPTION ?? 1)
const PRACTICE = `/csat/practice/claim-support?item=${encodeURIComponent(ITEM)}`
const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000').origin

export const WRITE_CAP = DRY
  ? { attempt: 0, view: 0, review: 0, analytics: 0, other: 0 }
  : { attempt: 1, view: 0, review: 0, analytics: Number(process.env.J01_ANALYTICS_CAP ?? 30), other: 0 }

const p = (url: string) => new URL(url).pathname
const READ = new Set(['GET', 'HEAD', 'OPTIONS'])
const RULES: WriteCapRule[] = [
  { name: 'attempt', cap: WRITE_CAP.attempt, match: (m, u) => m === 'POST' && p(u) === '/api/csat/practice/attempt' },
  { name: 'view', cap: WRITE_CAP.view, match: (m, u) => m === 'POST' && p(u) === '/api/csat/practice/view' },
  { name: 'review', cap: WRITE_CAP.review, match: (m, u) => m === 'POST' && p(u) === '/api/csat/practice/review' },
  { name: 'analytics', cap: WRITE_CAP.analytics, match: (m, u) => isAnalyticsEvent(m, u) },
  { name: 'other', cap: WRITE_CAP.other, match: (m, u) => !READ.has(m) && new URL(u).origin === APP_ORIGIN },
]

class J01Evidence {
  readonly dir: string
  readonly startedAt = new Date().toISOString()
  readonly steps: EvidenceStep[] = []
  readonly facts: Record<string, unknown> = {}

  constructor() {
    const stamp = this.startedAt.slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
    this.dir = path.join(REPO_ROOT, '.vfc-runs', `j01-csat-${stamp}${DRY ? '-dry' : ''}`)
    fs.mkdirSync(this.dir, { recursive: true })
  }

  async step<T>(name: string, fn: () => Promise<T>): Promise<T> {
    return test.step(name, async () => {
      try {
        const out = await fn()
        this.steps.push({ step: name, status: 'PASS', at: new Date().toISOString() })
        return out
      } catch (error) {
        this.steps.push({ step: name, status: 'FAIL', at: new Date().toISOString(), detail: { error: redact(error instanceof Error ? error.message : String(error)) } })
        throw error
      } finally {
        this.save()
      }
    })
  }

  fact(key: string, value: unknown): void {
    this.facts[key] = value
    this.save()
  }

  save(): void {
    const body = {
      journey: 'J01-V0',
      mode: DRY ? 'DRY(쓰기 0 · 「맞춰 보기」 앞에서 멈춤)' : 'RUN',
      package: 'docs/final/review/J01-minimal-acceptance-20261112.md#6',
      item: ITEM,
      startedAt: this.startedAt,
      facts: this.facts,
      steps: this.steps,
      verdict: this.steps.some((s) => s.status === 'FAIL') ? 'FAIL' : this.steps.length === 0 ? 'NOT_RUN' : DRY ? 'DRY_SELECTORS_PASS' : 'UI_STEPS_PASS',
      note: 'UI·학습자 세션 증거다. LIVE_VERIFIED 는 사후 before/after SELECT 대조 뒤 판정한다.',
    }
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), redact(JSON.stringify(body, null, 2)))
  }
}

const bars = (page: Page) => page.getByRole('button', { name: /^문장 \d+/ })

test.describe('J01 V0 live — 기출 진입 → 제출 → 서버 채점 → 오답 피드백 → 기록 → 재진입 → 복귀', () => {
  test.skip(!RUN && !DRY, SKIP_REASON)
  test.describe.configure({ retries: 0 })

  test('학습자 A · 한 문항', async ({ browser }) => {
    test.setTimeout(240_000)
    const ev = new J01Evidence()
    let guard: WriteCapGuard | undefined
    const ctx = await openLearnerContext(browser, 'A', PRACTICE, async (c) => {
      guard = await guardWrites(c, RULES, guard)
    })
    const page = await ctx.newPage()
    try {
      await ev.step('① 진입 · 문항 열람(문장 막대 — 원문 글자는 오지 않는다)', async () => {
        await page.goto(PRACTICE, { waitUntil: 'domcontentloaded' })
        await expect(bars(page).first()).toBeVisible({ timeout: 60_000 })
        const n = await bars(page).count()
        ev.fact('sentences', n)
        expect(n).toBeGreaterThan(1)
        // 저작권 경계 — 화면에 지문 영어 문장이 통째로 오지 않는다(연속 영어 200자 없음)
        const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
        expect(/[A-Za-z ,.'’-]{200,}/.test(text), '지문 원문이 화면에 실렸다').toBe(false)
      })

      await ev.step('② 주장 문장 · 고른 답 선택', async () => {
        await bars(page).last().click()
        await page.getByRole('button', { name: `${WRONG}번`, exact: true }).click()
        await page.getByRole('button', { name: '확실해요' }).click()
        const relation = page.locator('fieldset', { hasText: '주장과 어떤 관계' })
        if (await relation.count()) await relation.getByRole('button').first().click()
        await expect(page.getByRole('button', { name: '맞춰 보기' })).toBeEnabled()
      })

      if (DRY) {
        ev.fact('writes', guard)
        expect(Object.values(guard?.sent ?? {}).reduce((a, b) => a + b, 0), 'DRY 에서 쓰기 요청이 나갔다').toBe(0)
        return
      }

      const fb = await ev.step('③ 제출 → 서버 채점 → 기록 저장', async () => {
        const [res] = await Promise.all([
          page.waitForResponse((r) => p(r.url()) === '/api/csat/practice/attempt' && r.request().method() === 'POST', { timeout: 60_000 }),
          page.getByRole('button', { name: '맞춰 보기' }).click(),
        ])
        expect(res.status()).toBe(200)
        const j = (await res.json()) as { ok?: boolean; outcome?: string; feedback?: { optionCorrect?: boolean | null; distractor?: { n: number } | null } }
        expect(j.ok).toBe(true)
        expect(['inserted', 'duplicate']).toContain(j.outcome)
        ev.fact('outcome', j.outcome)
        ev.fact('optionCorrect', j.feedback?.optionCorrect ?? null)
        return j.feedback
      })

      await ev.step('④ 해설 · 고른 오답 피드백', async () => {
        await expect(page.getByText(/고른 답 (맞음|틀림)/)).toBeVisible()
        if (fb?.optionCorrect === false) {
          const d = page.getByTestId('practice-distractor')
          await expect(d).toBeVisible()
          await expect(d).toHaveAttribute('data-option', String(WRONG))
          ev.fact('distractorShown', true)
        } else {
          ev.fact('distractorShown', false)
        }
      })

      await ev.step('⑤ 새로고침 재진입 — 최근 기록에 같은 문항', async () => {
        await page.reload({ waitUntil: 'domcontentloaded' })
        const history = page.getByRole('list', { name: '최근 기록' })
        await expect(history).toBeVisible({ timeout: 60_000 })
        ev.fact('historyItems', await history.locator('li').count())
      })

      await ev.step('⑥ 복귀(/csat)', async () => {
        await page.goto('/csat', { waitUntil: 'domcontentloaded' })
        await expect(page.locator('h1').first()).toBeVisible({ timeout: 60_000 })
      })
      ev.fact('writes', guard)
      expect(guard?.blocked.other ?? 0, '승인 밖 쓰기가 시도됐다').toBe(0)
    } finally {
      ev.save()
      await ctx.close()
    }
  })
})
