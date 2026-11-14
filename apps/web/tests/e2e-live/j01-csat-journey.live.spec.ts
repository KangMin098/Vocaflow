// apps/web/tests/e2e-live/j01-csat-journey.live.spec.ts
//
// J01 live — 첫 시도의 실제 진입: 학습 지도(/csat/diagnosis?tab=map) → 「…번으로 직접 확인」(/csat/item/<slug>?check=1#principle) →
//   문항 열람(문장 번호 · 학습자 본인 문제지) → 확인 과제 제출 → 서버 채점(POST /api/csat/item/<slug>/task · learning_task_attempts) →
//   결과 · 해설 공개 → 같은 주소 재진입 → 지도로 복귀.
//   /csat/practice 는 처음 보는 확인 문항을 예약해 두어(#281) 첫 시도 진입이 아니다(2026-11-12 DRY 에서 「연습할 문항이 없어요」 확인).
// 정본: docs/final/review/J01-minimal-acceptance-20261112.md §6.
//
// 게이트(둘 다 없으면 skip — skip 은 PASS 아님 · retries 0):
//   J01_LIVE_RUN=1 : 승인된 V0 1회 실행(쓰기 있음). 승인 전 실행 금지.
//   J01_DRY=1      : 셀렉터 확인 전용 — 확인 과제 답을 고르고 「확인하기」 앞에서 멈춘다. 모든 쓰기 상한 0(분석 이벤트 포함 · 브라우저에서 차단).
// 문항: 지도가 내놓은 확인 링크 중 패키지 3문항(2026-20 · 2025-20 · M2606-20)이 있으면 그것, 없으면 첫 링크 — evidence.entry 에 기록.
// 자격: VFC_STORY_DEV_LEARNER_A_*(b01-live-support). 값은 어디에도 출력하지 않는다. service_role 없음 · 삭제 없음.
//
// 쓰기 상한(학습자 A · 브라우저 요청 기준 — guardWrites 가 넘는 요청을 보내지 않는다):
//   - POST /api/csat/item/<slug>/task      ≤ 1  (learning_task_attempts +1 · learning_sessions/mutations 1세션)
//   - POST /api/csat/item/<slug>/judgment  ≤ 1  (정답 공개 노출 원장 learning_exposures +1)
//   - POST /api/csat/item/<slug>/reveal    ≤ 1  (해설 공개 mutation +1)
//   - POST /api/analytics/event            ≤ 30
//   - 그 밖의 같은 출처 비-GET 요청        0
// LIVE_VERIFIED 는 사후 before/after SELECT(learning_task_attempts · learning_sessions · learning_exposures · funnel_events) 대조 뒤 판정한다.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test } from '@playwright/test'

import { REPO_ROOT, guardWrites, isAnalyticsEvent, openLearnerContext, redact, type EvidenceStep, type WriteCapGuard, type WriteCapRule } from './b01-live-support'

const RUN = process.env.J01_LIVE_RUN === '1'
const DRY = process.env.J01_DRY === '1' && !RUN
const SKIP_REASON = '승인된 J01 실행(J01_LIVE_RUN=1) 또는 셀렉터 확인(J01_DRY=1)에서만'
// 승인 패키지 §1 의 3문항(슬러그). 지도가 이 중 하나를 첫 확인으로 내놓으면 그것을, 아니면 지도가 내놓은 문항을 쓰고 기록한다
const SELECTED = ['2026-20', '2025-20', 'M2606-20']
const MAP = '/csat/diagnosis?tab=map&view=full'
const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000').origin

// 첫 시도의 실제 진입: 학습 지도의 「…번으로 직접 확인」(/csat/item/<slug>?check=1#principle) — 연습(/csat/practice)은 처음 보는 확인 문항을 예약해 두어 열리지 않는다
export const WRITE_CAP = DRY
  ? { task: 0, judgment: 0, reveal: 0, analytics: 0, other: 0 }
  : { task: 1, judgment: 1, reveal: 1, analytics: Number(process.env.J01_ANALYTICS_CAP ?? 30), other: 0 }

const p = (url: string) => new URL(url).pathname
const READ = new Set(['GET', 'HEAD', 'OPTIONS'])
const RULES: WriteCapRule[] = [
  { name: 'task', cap: WRITE_CAP.task, match: (m, u) => m === 'POST' && /^\/api\/csat\/item\/[^/]+\/task$/.test(p(u)) },
  { name: 'judgment', cap: WRITE_CAP.judgment, match: (m, u) => m === 'POST' && /^\/api\/csat\/item\/[^/]+\/judgment$/.test(p(u)) },
  { name: 'reveal', cap: WRITE_CAP.reveal, match: (m, u) => m === 'POST' && /^\/api\/csat\/item\/[^/]+\/reveal$/.test(p(u)) },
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
      mode: DRY ? 'DRY(쓰기 0 · 「확인하기」 앞에서 멈춤)' : 'RUN',
      package: 'docs/final/review/J01-minimal-acceptance-20261112.md#6',
      startedAt: this.startedAt,
      facts: this.facts,
      steps: this.steps,
      verdict: this.steps.some((s) => s.status === 'FAIL') ? 'FAIL' : this.steps.length === 0 ? 'NOT_RUN' : DRY ? 'DRY_SELECTORS_PASS' : 'UI_STEPS_PASS',
      note: 'UI·학습자 세션 증거다. LIVE_VERIFIED 는 사후 before/after SELECT 대조 뒤 판정한다.',
    }
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), redact(JSON.stringify(body, null, 2)))
  }
}

test.describe('J01 V0 live — 지도 → 직접 확인 → 서버 채점 → 해설 → 기록 → 재진입 → 복귀', () => {
  test.skip(!RUN && !DRY, SKIP_REASON)
  test.describe.configure({ retries: 0 })

  test('학습자 A · 한 문항', async ({ browser }) => {
    test.setTimeout(300_000)
    const ev = new J01Evidence()
    let guard: WriteCapGuard | undefined
    const ctx = await openLearnerContext(browser, 'A', MAP, async (c) => {
      guard = await guardWrites(c, RULES, guard)
    })
    const page = await ctx.newPage()
    let itemPath = ''
    // 비-GET 같은 출처 요청 목록(막힌 것 포함) — 상한 밖 쓰기가 무엇이었는지 증거에 남긴다
    const posts: string[] = []
    ctx.on('request', (r) => { if (!READ.has(r.method()) && new URL(r.url()).origin === APP_ORIGIN) posts.push(`${r.method()} ${p(r.url())}`) })
    try {
      const slug = await ev.step('① 지도에서 첫 확인 진입 찾기', async () => {
        await page.goto(MAP, { waitUntil: 'domcontentloaded' })
        await expect(page.locator('[data-testid="unified-map"]')).toBeVisible({ timeout: 90_000 })
        const links = page.locator('a[href*="/csat/item/"][href*="check=1"]')
        await expect(links.first(), '지도에 「직접 확인」 진입이 없다').toBeAttached({ timeout: 60_000 })
        const hrefs = [...new Set(await links.evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? '')))]
        ev.fact('offeredChecks', hrefs)
        const slugOf = (h: string) => h.match(/\/csat\/item\/([^?#/]+)/)?.[1] ?? ''
        // 패키지 3문항 → 같은 「주장과 근거」 과제(map_task=r.central_meaning) → 첫 링크 순
        const pick = hrefs.find((h) => SELECTED.includes(slugOf(h))) ?? hrefs.find((h) => h.includes('map_task=r.central_meaning')) ?? hrefs[0]
        itemPath = pick
        ev.fact('entry', { href: pick, inSelectedSet: SELECTED.includes(slugOf(pick)) })
        const link = links.and(page.locator(`[href="${pick}"]`)).first()
        if (await link.isVisible()) await link.click()
        else await page.goto(pick, { waitUntil: 'domcontentloaded' }) // 접힌 패널 안의 같은 링크 — 주소는 지도가 준 그대로
        await page.waitForURL(/\/csat\/item\//, { timeout: 60_000 })
        return slugOf(pick)
      })

      await ev.step('② 문항 열람 · 확인 과제 열기(원문 글자 없음)', async () => {
        const panel = page.getByTestId('principle-panel')
        await expect(panel).toBeVisible({ timeout: 90_000 })
        const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
        expect(/[A-Za-z ,.'’-]{200,}/.test(text), '지문 원문이 화면에 실렸다').toBe(false)
        await panel.getByRole('button', { name: '혼자 풀어 보기' }).click()
        const task = page.getByTestId('principle-task')
        await expect(task).toBeVisible()
        const n = await task.locator('[data-claim]').count()
        ev.fact('sentences', n)
        expect(n).toBeGreaterThan(1)
        await task.locator('[data-claim]').last().click()
        await task.locator('[data-support]').first().click()
        await task.locator('[data-relation]').first().check()
        await expect(task.getByRole('button', { name: '확인하기' })).toBeEnabled()
      })

      if (DRY) {
        ev.fact('item', slug)
        ev.fact('writes', guard)
        expect(Object.values(guard?.sent ?? {}).reduce((a, b) => a + b, 0), 'DRY 에서 쓰기 요청이 나갔다').toBe(0)
        return
      }

      await ev.step('③ 제출 → 서버 채점 → 기록 저장', async () => {
        const [res] = await Promise.all([
          page.waitForResponse((r) => /\/api\/csat\/item\/[^/]+\/task$/.test(p(r.url())) && r.request().method() === 'POST', { timeout: 60_000 }),
          page.getByTestId('principle-task').getByRole('button', { name: '확인하기' }).click(),
        ])
        expect(res.status()).toBe(200)
        const j = (await res.json()) as { grade?: { isCorrect?: boolean }; outcome?: string }
        ev.fact('outcome', j.outcome ?? null)
        ev.fact('isCorrect', j.grade?.isCorrect ?? null)
        await expect(page.getByTestId('principle-result')).toBeVisible()
      })

      await ev.step('④ 해설 · 오답 피드백(정답 공개)', async () => {
        const reveal = page.getByRole('button', { name: /정답.*(보기|확인)|해설/ }).first()
        if (await reveal.count()) {
          await reveal.click()
          ev.fact('revealClicked', true)
        } else ev.fact('revealClicked', false)
      })

      await ev.step('⑤ 새로고침 재진입 — 같은 문항 기록', async () => {
        await page.goto(itemPath, { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('principle-panel')).toBeVisible({ timeout: 90_000 })
      })

      await ev.step('⑥ 지도로 복귀', async () => {
        await page.goto(MAP, { waitUntil: 'domcontentloaded' })
        await expect(page.locator('[data-testid="unified-map"]')).toBeVisible({ timeout: 90_000 })
      })
      ev.fact('writes', guard)
      // 승인 밖 쓰기는 보내지 않았다(막힌 수는 증거 blocked 에 · 예: 화면이 여는 PUT /api/csat/state)
      expect(guard?.sent.other ?? 0, '승인 밖 쓰기가 나갔다').toBe(0)
    } finally {
      ev.fact('writes', guard)
      ev.fact('nonGetRequests', posts)
      await page.screenshot({ path: path.join(ev.dir, 'last.png') }).catch(() => undefined)
      await ctx.close()
    }
  })
})
