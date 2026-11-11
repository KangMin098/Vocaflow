// apps/web/tests/e2e-live/b02-csat-rpc-browser.live.spec.ts
//
// B02 live — docs/final/FINAL_LEDGER.md B02: 「T-0195 새 RPC 브라우저 1문항 채점→피드백→다음 문항」.
// 실제 브라우저 · 실제 /login 학습자 A 가 도서 챕터 퀴즈(/scriptquiz/play?book=&ch=) 1번 문항에 답한다 →
// server action gradeScriptQuizAnswer(lib/scriptquiz/grade-actions.ts) 가 T-0195 RPC public.submit_book_chapter_quiz_answer
// (supabase/migrations/20261103135034_t0195_chapter_quiz_submit_grade_r4.sql) 로 서버 채점 → 판정 피드백 → 「다음 문항」 → 2번 문항 표시.
// 거기서 멈춘다 — 「결과 보기」(마지막 문항 · scores 기록)는 누르지 않는다.
//
// 쓰기 상한(EXPECTED_WRITES): 이 경로의 DB 쓰기는 0 이다.
//   - submit_book_chapter_quiz_answer 는 STABLE 함수(읽기 전용) — 채점은 쓰기를 만들지 않는다.
//   - scores 는 finishSession(마지막 문항 뒤 「결과 보기」) 에서만 쓴다 — 문항 수 < 2 인 챕터는 시작 전에 멈춘다.
//   - 브라우저가 낸 Supabase REST 쓰기(POST/PATCH/PUT/DELETE /rest/v1/<table>) 를 표마다 세어 상한과 대조한다. DELETE 는 항상 0.
//   - server action POST 수(채점 1회)도 상한(GRADE_CALLS_MAX)과 대조한다 — 자동 재전송 · 이중 채점 금지.
//   - 행 수 before/after 는 사람이 승인된 SELECT 로 대조한다(이 스펙은 서비스 키를 쓰지 않는다). 증거 note 에 남긴다.
//
// 자료: B02_BOOK_ID(uuid) · B02_CHAPTER_IDX(≥1) 환경변수 — ID 하드코딩 없음 · 새 콘텐츠 생성/발행/삭제 없음.
// 게이트: B02_LIVE_RUN=1 이 아니면 skip(skip 은 PASS 가 아니다). 자동 재시도 없음(retries 0).
// 자격: VFC_STORY_DEV_LEARNER_A_EMAIL / _PASSWORD (b01-live-support 와 같다 · 값은 출력하지 않는다).
// 증거: .vfc-runs/b02-rpc-browser-<YYYYMMDD>[-HHMMSS]/ 의 단계 스크린샷과 evidence.json.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type BrowserContext, type Page, type Request } from '@playwright/test'

import { REPO_ROOT, VIEWPORT, openLearnerContext, redact, squash } from './b01-live-support'

/** 이 실행이 만들 수 있는 DB 쓰기 — 표: 최대 행 증가. 목록에 없는 표의 쓰기는 상한 0 이다. */
export const EXPECTED_WRITES: Readonly<Record<string, number>> = Object.freeze({
  scores: 0,
  daily_activity: 0,
  library_chapter_quiz: 0,
})
export const DELETES_MAX = 0
export const GRADE_CALLS_MAX = 1
export const RPC_NAME = 'submit_book_chapter_quiz_answer'

const LIVE = process.env.B02_LIVE_RUN === '1'
const BOOK_ID = (process.env.B02_BOOK_ID ?? '').trim().toLowerCase()
const CHAPTER_IDX = Number(process.env.B02_CHAPTER_IDX ?? '')
const CHOICE_INDEX = 0 // 1번 선택지(결정적 · 정오는 서버가 정한다)
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

type StepStatus = 'PASS' | 'FAIL'

interface WriteLog {
  restWrites: Record<string, number>
  restDeletes: number
  actionPosts: number
  /** 클릭 뒤 나간 server action 의 Next-Action id 목록 — 채점과 다른 액션(목록·이벤트)을 가른다 */
  actionIds: string[]
}

/** /rest/v1/<table> 쓰기 요청이면 표 이름, 아니면 null. rpc 경로는 쓰기로 세지 않는다(STABLE 확인은 별도). */
export function restWriteTable(method: string, url: string): string | null {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return null
  const m = new URL(url).pathname.match(/\/rest\/v1\/([^/?]+)/)
  if (!m || m[1] === 'rpc') return null
  return m[1]
}

/** 「NN / MM」 진행 표지에서 [현재, 전체]. */
export function progressOf(text: string): [number, number] | null {
  const m = squash(text).match(/(\d+)\s*\/\s*(\d+)/)
  return m ? [Number(m[1]), Number(m[2])] : null
}

class B02Evidence {
  readonly dir: string
  readonly startedAt = new Date().toISOString()
  readonly steps: { step: string; status: StepStatus; at: string; detail?: Record<string, unknown> }[] = []
  readonly facts: Record<string, unknown> = {}
  private shots = 0

  constructor(readonly meta: Record<string, unknown>) {
    const date = this.startedAt.slice(0, 10).replace(/-/g, '')
    const base = path.join(REPO_ROOT, '.vfc-runs', `b02-rpc-browser-${date}`)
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
        this.steps.push({ step: name, status: 'PASS', at: new Date().toISOString() })
        this.save()
        return out
      } catch (error) {
        this.steps.push({ step: name, status: 'FAIL', at: new Date().toISOString(), detail: { error: redact(error instanceof Error ? error.message : String(error)) } })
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
      journey: 'B02-T0195-RPC-BROWSER',
      ledger: 'docs/final/FINAL_LEDGER.md#B02',
      rpc: RPC_NAME,
      startedAt: this.startedAt,
      savedAt: new Date().toISOString(),
      meta: this.meta,
      facts: this.facts,
      steps: this.steps,
      verdict: this.steps.some((s) => s.status === 'FAIL') ? 'FAIL' : this.steps.length === 0 ? 'NOT_RUN' : 'UI_STEPS_PASS',
      note: 'UI 단계 결과다. LIVE_VERIFIED 판정은 EXPECTED_WRITES 표의 before/after SELECT 행 수 대조까지 끝난 뒤 사람이 내린다.',
    }
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), redact(JSON.stringify(body, null, 2)))
  }
}

test.describe('B02 live — T-0195 RPC 브라우저 1문항 채점 → 피드백 → 다음 문항', () => {
  test.skip(!LIVE, '승인된 B02 live 실행에서만(B02_LIVE_RUN=1)')
  test.describe.configure({ mode: 'serial', retries: 0 })
  test.use({ viewport: VIEWPORT, storageState: { cookies: [], origins: [] } })

  let ctx: BrowserContext | undefined

  test.afterAll(async () => {
    await ctx?.close()
  })

  test('학습자 A — 챕터 퀴즈 1번 문항 서버 채점 · 피드백 · 2번 문항으로 이동(쓰기 0)', async ({ browser }) => {
    test.setTimeout(240_000)
    expect(UUID_RE.test(BOOK_ID), 'B02_BOOK_ID 가 uuid 가 아니다').toBe(true)
    expect(Number.isSafeInteger(CHAPTER_IDX) && CHAPTER_IDX >= 1, 'B02_CHAPTER_IDX 는 1 이상 정수').toBe(true)

    const quizPath = `/scriptquiz/play?book=${BOOK_ID}&ch=${CHAPTER_IDX}`
    const ev = new B02Evidence({ bookId: BOOK_ID, chapterIdx: CHAPTER_IDX, choiceIndex: CHOICE_INDEX, expectedWrites: EXPECTED_WRITES, deletesMax: DELETES_MAX, gradeCallsMax: GRADE_CALLS_MAX })
    const log: WriteLog = { restWrites: {}, restDeletes: 0, actionPosts: 0, actionIds: [] }

    ctx = await openLearnerContext(browser, 'A', quizPath)
    const page = await ctx.newPage()
    const onRequest = (req: Request) => {
      const method = req.method()
      const actionId = method === 'POST' ? req.headers()['next-action'] : undefined
      if (actionId) {
        log.actionPosts += 1
        log.actionIds.push(actionId)
      }
      const table = restWriteTable(method, req.url())
      if (table) {
        log.restWrites[table] = (log.restWrites[table] ?? 0) + 1
        if (method === 'DELETE') log.restDeletes += 1
      }
    }
    page.on('request', onRequest)

    let total = 0
    await ev.step('B02-1 챕터 퀴즈 열기 · 시작하기 — 문항 2개 이상 확인(쓰기 없음)', async () => {
      await page.goto(quizPath, { waitUntil: 'domcontentloaded' })
      expect(new URL(page.url()).pathname, '로그인 상태가 아니다').toBe('/scriptquiz/play')
      const start = page.getByRole('button', { name: '시작하기' })
      await expect(start, '시작 화면이 뜨지 않았다(문항 없음 · 접근 불가)').toBeVisible({ timeout: 30_000 })
      await ev.shot(page, 'quiz-intro')
      await start.click()
      const progress = page.getByText(/^\s*01\s*\/\s*\d+\s*$/).first()
      await expect(progress).toBeVisible({ timeout: 20_000 })
      const p = progressOf(await progress.innerText())
      expect(p, '진행 표지를 읽지 못했다').not.toBeNull()
      total = p![1]
      ev.fact('quiz', { total })
      expect(total, '문항이 2개 미만 — 「결과 보기」 가 scores 를 쓰므로 시작하지 않는다').toBeGreaterThanOrEqual(2)
      await ev.shot(page, 'question-1')
    })

    await ev.step('B02-2 1번 문항 선택 → 서버 채점(T-0195 RPC) → 판정 피드백', async () => {
      const choices = page.locator('main ul button[aria-pressed], main ul[role="radiogroup"] [role="radio"]')
      await expect(choices.first()).toBeVisible({ timeout: 10_000 })
      // 채점 상한은 「선택 클릭 → 판정」 구간의 같은 액션 id 만 센다 — 시작·목록 액션은 채점이 아니다.
      log.actionPosts = 0
      log.actionIds = []
      await choices.nth(CHOICE_INDEX).click()
      const verdict = page.getByText(/^(맞혔어요|아쉬워요)$/).first()
      const failed = page.getByText('채점을 못 했어요 — 오답 처리하지 않았어요.')
      await expect(verdict.or(failed).first(), '채점 응답이 오지 않았다').toBeVisible({ timeout: 45_000 })
      await expect(failed, '서버 채점 실패(RPC 오류 · 계정 · 모양 불일치)').toHaveCount(0)
      const text = squash(await verdict.innerText())
      const gradeCalls = Math.max(0, ...Object.values(log.actionIds.reduce<Record<string, number>>((m, id) => ({ ...m, [id]: (m[id] ?? 0) + 1 }), {})))
      ev.fact('feedback', { verdict: text, correct: text === '맞혔어요', actionPosts: log.actionPosts, actionIds: log.actionIds })
      await ev.shot(page, 'feedback-1')
      expect(gradeCalls, '같은 server action 이 상한보다 많이 나갔다(이중 채점 · 재전송)').toBeLessThanOrEqual(GRADE_CALLS_MAX)
      expect(log.actionPosts, '채점 server action 이 나가지 않았다').toBeGreaterThanOrEqual(1)
    })

    await ev.step('B02-3 「다음 문항」 → 2번 문항 표시 · 피드백 초기화', async () => {
      const next = page.getByRole('button', { name: '다음 문항' })
      await expect(next).toBeVisible({ timeout: 10_000 })
      await next.click()
      await expect(page.getByText(new RegExp(`^\\s*02\\s*/\\s*0?${total}\\s*$`)).first()).toBeVisible({ timeout: 15_000 })
      await expect(page.getByText(/^(맞혔어요|아쉬워요)$/)).toHaveCount(0)
      await ev.shot(page, 'question-2')
    })

    await ev.step('B02-4 관측된 쓰기 ≤ 상한 · 삭제 0', async () => {
      page.off('request', onRequest)
      ev.fact('observedWrites', log)
      expect(log.restDeletes, 'DELETE 요청이 나갔다').toBeLessThanOrEqual(DELETES_MAX)
      for (const [table, n] of Object.entries(log.restWrites)) {
        expect(n, `${table} 쓰기 ${n} > 상한 ${EXPECTED_WRITES[table] ?? 0}`).toBeLessThanOrEqual(EXPECTED_WRITES[table] ?? 0)
      }
      expect(log.actionPosts).toBeLessThanOrEqual(GRADE_CALLS_MAX)
    })

    await page.close()
  })
})
