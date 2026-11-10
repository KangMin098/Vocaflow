// apps/web/tests/e2e-live/b01-j04-article-practice-receipt.live.spec.ts
//
// B01-J04 live — ACP · Practice: 발행 기사 1편 「학습 시작」 → 연습 2문항 제출(한 번만) → 서버 채점 · 피드백 · 영수증 → 새로고침 뒤
// 「지난 응답」 재조회 → 재제출 수단 없음 → (선택) 전송 차단 1회(결과 모름 안내 · 재제출 유도 없음) → 학습자 B 계정 경계.
// 패키지: docs/final/review/B01-live-save-reentry-package-20261110.md §J04. 승인된 범위 그대로 **1회** 실행한다.
//
// 쓰기 상한(패키지 표): texts +1 · csat_item_attempts +2 · article_practice_receipt +2.
//   - 「학습 시작」 은 startArticleLearning(멱등 — 같은 마커의 본인 글이 있으면 재사용) 1회
//   - 제출은 문항당 1회, 정확히 2문항(연습 문항 수가 2가 아니면 시작 전에 멈춘다 — 상한을 넘기지 않기 위해)
//   - 전송 차단 시도는 요청을 보내기 전에 끊는다(route.abort) — 서버 쓰기 0. B01_J04_NETWORK_BLOCK=0 이면 SKIP(PASS 아님)
//   - 학습자 B 는 읽기만(/practice 지난 응답 · A 의 영수증 주소 · 같은 기사의 연습 관문)
//
// 자료는 화면에서 고른다(ID 하드코딩 없음): /library/scripts 의 「연습이 준비된 글」 목록 첫 편(연습 2문항 표시). 새 콘텐츠 생성 · 발행 · 삭제 없음.
// 게이트: B01_LIVE_RUN=1 이 아니면 skip. 자동 재시도 없음(retries 0) — 단계 실패는 그 자리에서 멈추고 증거를 보존한다.

import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { Evidence, LIVE, LIVE_SKIP_REASON, VIEWPORT, openLearnerContext, squash } from './b01-live-support'

const ITEM_COUNT = 2
const CHOICE_INDEX = 0 // 두 문항 모두 1번 선택지(결정적 · 정오는 서버가 정한다)
const NETWORK_BLOCK = process.env.B01_J04_NETWORK_BLOCK !== '0'
const WRITE_CAP = { texts: 1, csat_item_attempts: 2, article_practice_receipt: 2 } as const

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

interface Submission {
  item: number
  choiceIndex: number
  feedbackTitle: string
  correct: boolean
  attemptId: string | null
  receiptHref: string | null
}

/** 「연습 있음 · N문항」 표지에서 N 을 읽는다. */
export function practiceCountFromBadge(text: string): number | null {
  const m = squash(text).match(/연습 있음\s*·\s*(\d+)문항/)
  return m ? Number(m[1]) : null
}

function lastSegment(href: string): string {
  const path = href.split('?')[0]
  return path.slice(path.lastIndexOf('/') + 1)
}

/** 목표 고르기가 떠 있으면 「목표 없이 연습하기」 로 시작한다(목표 결속 없음 — 기존 4인자 제출 경로). */
async function startWithoutGoal(page: Page): Promise<void> {
  const picker = page.getByTestId('article-goal-picker')
  await expect(picker.or(page.getByTestId('dcp-item-start')).or(page.getByTestId('article-practice-reason')).first()).toBeVisible({ timeout: 30_000 })
  if (await page.getByTestId('article-practice-reason').isVisible().catch(() => false)) {
    throw new Error(`연습을 열 수 없다: ${squash(await page.getByTestId('article-practice-reason').innerText())}`)
  }
  if (await picker.isVisible().catch(() => false)) {
    await picker.getByRole('radio', { name: '목표 없이 연습하기' }).check()
    await picker.getByTestId('article-goal-start').click()
  }
  await expect(page.getByTestId('dcp-item-start').first()).toBeVisible({ timeout: 30_000 })
}

/** 문항 하나: 선택지 고르기 → 「제출」 1회 → 피드백 제목 · 영수증 링크. */
async function submitOne(page: Page, itemNo: number): Promise<Submission> {
  const item = page.getByTestId('dcp-item-start')
  await expect(item.first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('group', { name: `${itemNo}번 문항` })).toBeVisible({ timeout: 20_000 })
  const choices = item.first().getByRole('radiogroup', { name: '선택지' }).getByRole('radio')
  await expect(choices.first()).toBeVisible({ timeout: 10_000 })
  await choices.nth(CHOICE_INDEX).click()
  await expect(choices.nth(CHOICE_INDEX)).toHaveAttribute('aria-checked', 'true')
  const submit = item.first().getByRole('button', { name: '제출', exact: true })
  await expect(submit).toBeEnabled()
  await submit.click()
  const title = page.getByTestId('dcp-feedback-title')
  await expect(title, '서버 채점 피드백이 오지 않았다').toBeVisible({ timeout: 45_000 })
  const feedbackTitle = squash(await title.innerText())
  await expect(page.getByTestId('article-outcome-unknown')).toHaveCount(0)
  const receipt = page.getByTestId('article-receipt-link')
  const receiptHref = (await receipt.count()) > 0 ? await receipt.first().getAttribute('href') : null
  const attemptId = receiptHref ? lastSegment(receiptHref) : null
  return { item: itemNo, choiceIndex: CHOICE_INDEX, feedbackTitle, correct: feedbackTitle.startsWith('정확해요'), attemptId, receiptHref }
}

test.describe('B01-J04 live — 기사 학습 시작 → 연습 2문항 1회 제출 → 영수증 → 지난 응답 재조회 → 계정 경계', () => {
  test.skip(!LIVE, LIVE_SKIP_REASON)
  test.describe.configure({ mode: 'serial', retries: 0 })
  test.use({ viewport: VIEWPORT, storageState: { cookies: [], origins: [] } })

  let ev: Evidence
  let ctxA: BrowserContext | undefined
  let ctxB: BrowserContext | undefined
  const shared = {
    articleId: '',
    textId: '',
    submissions: [] as Submission[],
  }

  test.beforeAll(() => {
    ev = new Evidence('j04', { itemCount: ITEM_COUNT, choiceIndex: CHOICE_INDEX, networkBlock: NETWORK_BLOCK, writeCap: WRITE_CAP })
  })

  test.afterAll(async () => {
    ev?.save()
    await ctxA?.close()
    await ctxB?.close()
  })

  test('학습자 A — 기사 1편 학습 시작 · 2문항 1회 제출 · 영수증 · 새로고침 뒤 지난 응답 · 재제출 없음 · (선택) 전송 차단 1회', async ({ browser }) => {
    test.setTimeout(420_000)
    ctxA = await openLearnerContext(browser, 'A', '/library/scripts')
    const page = await ctxA.newPage()

    await ev.step('J04-1 「연습이 준비된 글」 목록에서 2문항짜리 발행 기사 1편 고르기(쓰기 없음)', async () => {
      await page.goto('/library/scripts', { waitUntil: 'domcontentloaded' })
      const open = page.getByTestId('first-article-goal-open')
      if (await open.isVisible({ timeout: 15_000 }).catch(() => false)) await open.click()
      const list = page.getByTestId('first-article-goal-list')
      await expect(list, '「연습이 준비된 글」 목록이 뜨지 않았다(로그인 · 조회 실패 · 0편)').toBeVisible({ timeout: 30_000 })
      const badge = list.getByTestId('article-practice-available').first()
      await expect(badge).toBeVisible({ timeout: 10_000 })
      const count = practiceCountFromBadge(await badge.innerText())
      expect(count, `연습 문항 수가 ${ITEM_COUNT} 이 아니다 — 쓰기 상한(attempts +2) 을 지키기 위해 시작하지 않는다`).toBe(ITEM_COUNT)
      const link = badge.locator('xpath=ancestor::a[starts-with(@href, "/library/scripts/")][1]')
      const href = (await link.getAttribute('href')) ?? ''
      const id = lastSegment(href)
      expect(UUID_RE.test(id), `기사 주소를 읽지 못했다: ${href}`).toBe(true)
      shared.articleId = id.toLowerCase()
      ev.fact('article', { id: shared.articleId, practiceCount: count, pickedBy: '연습이 준비된 글 목록의 첫 편' })
      await ev.shot(page, 'scripts-practice-ready-list')
    })

    await ev.step('J04-2 「학습 시작」 1회 → 본인 글(/text/[id]) 로 이동(texts +1 또는 기존 재사용)', async () => {
      const link = page.getByTestId('first-article-goal-list').locator(`a[href="/library/scripts/${shared.articleId}"]`).first()
      await expect(link).toBeVisible({ timeout: 10_000 })
      await link.click()
      await page.waitForURL((url) => /^\/text\/[^/]+$/.test(url.pathname), { timeout: 60_000 })
      shared.textId = lastSegment(new URL(page.url()).pathname)
      expect(UUID_RE.test(shared.textId), '본인 글 id 를 읽지 못했다').toBe(true)
      ev.fact('text', { id: shared.textId, url: new URL(page.url()).pathname })
      await ev.shot(page, 'reader-after-start')
    })

    await ev.step('J04-3 본문 아래 연습 진입 → /practice/article/[id]', async () => {
      const entry = page.getByTestId('reader-article-practice')
      if (await entry.isVisible({ timeout: 20_000 }).catch(() => false)) {
        await entry.scrollIntoViewIfNeeded()
        await entry.click()
      } else {
        ev.fact('practiceEntry', { readerLinkVisible: false, fallback: 'direct goto' })
        await page.goto(`/practice/article/${shared.articleId}`, { waitUntil: 'domcontentloaded' })
      }
      await page.waitForURL((url) => url.pathname === `/practice/article/${shared.articleId}`, { timeout: 30_000 })
      await startWithoutGoal(page)
      await ev.shot(page, 'practice-item-1')
    })

    await ev.step(`J04-4 ${ITEM_COUNT}문항 각각 「제출」 1회 — 서버 채점 · 피드백 · 영수증 링크`, async () => {
      for (let n = 1; n <= ITEM_COUNT; n += 1) {
        const sub = await submitOne(page, n)
        shared.submissions.push(sub)
        ev.fact('submissions', shared.submissions)
        await ev.shot(page, `practice-feedback-${n}`)
        expect(sub.attemptId, `${n}번 문항의 영수증(attemptId)이 없다`).not.toBeNull()
        const next = page.getByRole('button', { name: n === ITEM_COUNT ? '마치기' : '다음', exact: true })
        await expect(next).toBeVisible({ timeout: 10_000 })
        await next.click()
      }
      await expect(page.getByTestId('dcp-done-title')).toBeVisible({ timeout: 20_000 })
      const done = squash(await page.getByTestId('dcp-done-title').innerText())
      ev.fact('done', { title: done, submitButtonsOnDone: await page.getByRole('button', { name: '제출', exact: true }).count() })
      await ev.shot(page, 'practice-done')
      expect(done).toContain(`${ITEM_COUNT}문제 중`)
      await expect(page.getByRole('button', { name: '제출', exact: true }), '완료 화면에 「제출」 단추가 남아 있다').toHaveCount(0)
      const ids = new Set(shared.submissions.map((s) => s.attemptId))
      expect(ids.size, '두 제출의 attemptId 가 같다(이중 기록 또는 영수증 혼동)').toBe(ITEM_COUNT)
    })

    await ev.step('J04-5 새로고침 뒤 「지난 응답」 — 같은 정오 · 같은 선택 · 같은 영수증', async () => {
      await page.goto('/practice', { waitUntil: 'domcontentloaded' })
      const history = page.getByTestId('practice-history')
      await expect(history).toBeVisible({ timeout: 30_000 })
      await expect(history).toHaveAttribute('data-state', 'ok')
      const rows = page.getByTestId('practice-history-list').locator('li')
      await expect(rows.first()).toBeVisible({ timeout: 20_000 })
      const links = page.getByTestId('practice-history-open')
      const listed = await Promise.all((await links.all()).map(async (l) => lastSegment((await l.getAttribute('href')) ?? '')))
      for (const sub of shared.submissions) {
        expect(listed, `지난 응답 목록에 attempt ${sub.attemptId} 가 없다`).toContain(sub.attemptId)
        const row = rows.filter({ has: page.locator(`a[href="/practice/receipt/${sub.attemptId}"]`) }).first()
        await expect(row).toContainText(sub.correct ? '그때 맞혔어요' : '그때 틀렸어요')
      }
      await ev.shot(page, 'practice-history-after-reload')
      for (const sub of shared.submissions) {
        await page.goto(`/practice/receipt/${sub.attemptId}`, { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('receipt-ready'), `영수증 ${sub.attemptId} 를 열지 못했다`).toBeVisible({ timeout: 30_000 })
        const outcome = squash(await page.getByTestId('receipt-outcome').innerText())
        expect(outcome).toBe(sub.correct ? '이때 고른 답이 맞았어요' : '이때 고른 답은 정답이 아니었어요')
        const mine = page.getByTestId('receipt-choices').locator('li[data-mine]')
        await expect(mine).toHaveCount(1)
        await expect(mine.first()).toHaveAttribute('data-index', String(sub.choiceIndex))
        await expect(page.getByRole('button', { name: '제출', exact: true }), '영수증 화면에 「제출」 단추가 있다').toHaveCount(0)
        await ev.shot(page, `receipt-${sub.item}`)
      }
      ev.fact('reentry', { historyAttemptIds: listed, receiptsVerified: shared.submissions.map((s) => s.attemptId) })
    })

    await ev.step('J04-6 같은 답 재제출 수단 없음 — 연습을 다시 열면 새 세션(목표 고르기)이며 지난 피드백에 「제출」 이 없다', async () => {
      await page.goto(`/practice/article/${shared.articleId}`, { waitUntil: 'domcontentloaded' })
      const picker = page.getByTestId('article-goal-picker')
      const item = page.getByTestId('dcp-item-start')
      await expect(picker.or(item).first()).toBeVisible({ timeout: 30_000 })
      const resubmit = page.getByRole('button', { name: /다시 제출|재제출/ })
      await expect(resubmit).toHaveCount(0)
      ev.fact('resubmit', { pickerShownOnReopen: await picker.isVisible().catch(() => false), resubmitButtons: 0 })
      await ev.shot(page, 'practice-reopen-no-resubmit')
    })

    if (!NETWORK_BLOCK) {
      ev.skip('J04-7 (선택) 전송 차단 1회', 'B01_J04_NETWORK_BLOCK=0 — 실행하지 않음(PASS 아님)')
    } else {
      await ev.step('J04-7 (선택) 전송 차단 상태에서 제출 1회 — 「결과 모름」 안내 · 재제출 유도 없음 · 자동 재전송 없음(서버 쓰기 0)', async () => {
        await startWithoutGoal(page)
        const item = page.getByTestId('dcp-item-start').first()
        const choices = item.getByRole('radiogroup', { name: '선택지' }).getByRole('radio')
        await choices.nth(CHOICE_INDEX).click()
        let blocked = 0
        // 서버 액션 POST(next-action 헤더)만 요청 전에 끊는다 — 서버에 닿지 않으므로 기록이 생기지 않는다.
        await page.route('**/*', async (route) => {
          const req = route.request()
          if (req.method() === 'POST' && req.headers()['next-action']) {
            blocked += 1
            await route.abort('connectionfailed')
            return
          }
          await route.continue()
        })
        try {
          await item.getByRole('button', { name: '제출', exact: true }).click()
          const unknown = page.getByTestId('article-outcome-unknown').or(page.getByTestId('dcp-outcome-unknown'))
          await expect(unknown.first(), '「결과 모름」 안내가 뜨지 않았다').toBeVisible({ timeout: 30_000 })
          const text = squash(await unknown.first().innerText())
          await page.waitForTimeout(3_000)
          await expect(page.getByTestId('dcp-feedback-title')).toHaveCount(0)
          await expect(page.getByText(/한 번 더 눌러 주세요|다시 제출/)).toHaveCount(0)
          ev.fact('networkBlock', { blockedPosts: blocked, notice: text, feedbackShown: false })
          await ev.shot(page, 'practice-outcome-unknown')
          expect(blocked, '차단 중 제출 요청이 두 번 이상 나갔다(자동 재전송)').toBe(1)
        } finally {
          await page.unroute('**/*')
        }
        // 재제출하지 않고 떠난다 — 이 문항의 답은 보내지 않은 채 남는다(기록 0).
        await page.goto('/practice', { waitUntil: 'domcontentloaded' })
      })
    }

    ev.fact('expectedWrites', {
      texts: '≤1 (기존 본인 글이 있으면 0)',
      csat_item_attempts: shared.submissions.length,
      article_practice_receipt: shared.submissions.filter((s) => s.attemptId).length,
      cap: WRITE_CAP,
    })
    await page.close()
  })

  test('학습자 B — 같은 기사에 지난 응답 0건 · A 의 영수증을 열 수 없음 · 연습 관문은 「먼저 열어 읽은 뒤」(읽기만)', async ({ browser }) => {
    test.setTimeout(180_000)
    expect(shared.articleId, '학습자 A 단계가 기사를 남기지 않았다').not.toBe('')
    expect(shared.submissions.length, '학습자 A 의 제출이 없다').toBe(ITEM_COUNT)
    ctxB = await openLearnerContext(browser, 'B', '/practice')
    const page = await ctxB.newPage()

    await ev.step('J04-B1 학습자 B 의 /practice 지난 응답에 A 의 attempt 가 없다', async () => {
      await page.goto('/practice', { waitUntil: 'domcontentloaded' })
      const history = page.getByTestId('practice-history')
      await expect(history).toBeVisible({ timeout: 30_000 })
      await expect(history).toHaveAttribute('data-state', 'ok')
      const links = page.getByTestId('practice-history-open')
      const listed = await Promise.all((await links.all()).map(async (l) => lastSegment((await l.getAttribute('href')) ?? '')))
      for (const sub of shared.submissions) expect(listed, `B 의 지난 응답에 A 의 attempt ${sub.attemptId} 가 보인다`).not.toContain(sub.attemptId)
      ev.fact('learnerB.history', { rows: listed.length, emptyNotice: await page.getByTestId('practice-history-empty').isVisible().catch(() => false) })
      await ev.shot(page, 'learner-b-practice-history')
    })

    await ev.step('J04-B2 학습자 B 로 A 의 영수증 주소를 열면 「찾지 못함」', async () => {
      const first = shared.submissions[0]
      await page.goto(`/practice/receipt/${first.attemptId}`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('receipt-not-found'), 'B 에게 A 의 영수증이 보인다').toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('receipt-ready')).toHaveCount(0)
      await ev.shot(page, 'learner-b-receipt-not-found')
    })

    await ev.step('J04-B3 학습자 B 로 같은 기사의 연습 관문 — 본인 글이 없어 열리지 않는다(쓰기 없음)', async () => {
      await page.goto(`/practice/article/${shared.articleId}`, { waitUntil: 'domcontentloaded' })
      const reason = page.getByTestId('article-practice-reason')
      await expect(reason.or(page.getByTestId('article-goal-picker')).or(page.getByTestId('dcp-item-start')).first()).toBeVisible({ timeout: 30_000 })
      const reasonShown = await reason.isVisible().catch(() => false)
      ev.fact('learnerB.practiceGate', { reasonShown, reason: reasonShown ? await reason.getAttribute('data-reason') : null })
      await ev.shot(page, 'learner-b-practice-gate')
      expect(reasonShown, 'B 에게 A 의 본인 글로 연습이 열렸다(계정 경계 위반)').toBe(true)
    })

    await page.close()
  })
})
