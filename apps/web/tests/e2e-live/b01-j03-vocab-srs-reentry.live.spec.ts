// apps/web/tests/e2e-live/b01-j03-vocab-srs-reentry.live.spec.ts
//
// B01-J03 live — VCP · WordVault · Flashcard: 세트 담기 → Flashcard 10장 평가 → 저장 ACK → 새로고침 재진입 → (선택) 아케이드 1판 → 계정 경계.
// 패키지: docs/final/review/B01-live-save-reentry-package-20261110.md §J03. 승인된 범위 그대로 **1회** 실행한다.
//
// 쓰기 상한(패키지 표): user_word_set_subscriptions +1 · vocabularies +40 / update 10 · learning_records +10 · scores +1.
//   - 세트 담기 1회(subscribeSet 의 INITIAL_IMPORT_LIMIT=40 이 vocabularies 상한을 코드로 보장한다 — 화면 토스트의 담은 수를 기록한다)
//   - Flashcard 는 ?limit=10 으로 열어 큐가 더 길어도 10장까지만 평가한다(허브가 보여 준 앞 10장)
//   - 아케이드는 WordBlitz 1판(B01_J03_ARCADE=0 이면 실행하지 않고 SKIP 으로 남긴다 — PASS 아님)
//   - 재진입 확인은 읽기만(두 번째 세션은 첫 카드만 보고 평가 없이 떠난다 — useSrsFlushOnLeave 는 평가가 없으면 보낼 것이 없다)
//   - 학습자 B 는 읽기만(담기 · 평가 없음)
//
// 자료는 화면에서 고른다(ID 하드코딩 없음): 공용 단어장 중 A 가 아직 담지 않은 첫 세트. 새 콘텐츠 생성 · 발행 · 삭제 없음 · service_role 없음.
// 게이트: B01_LIVE_RUN=1 이 아니면 skip. 자동 재시도 없음(retries 0) — 단계 실패는 그 자리에서 멈추고 증거를 보존한다.

import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { Evidence, LIVE, LIVE_SKIP_REASON, VIEWPORT, firstInt, heroStat, openLearnerContext, squash } from './b01-live-support'

const FLASHCARD_LIMIT = 10
const ARCADE = process.env.B01_J03_ARCADE !== '0'
const WRITE_CAP = { user_word_set_subscriptions: 1, vocabularies_insert: 40, vocabularies_update: 10, learning_records: 10, scores: 1 } as const

const ADD_SUFFIX = ' 내 단어장에 추가'
const REMOVE_SUFFIX = ' 내 학습에서 제외'
const FLIP_SUFFIX = ' — 카드 뒤집어 정답 확인'
const GOOD_PREFIX = '기억나요, '

interface HubSnapshot {
  session: number | null
  overdue: number | null
  queue: string
}

interface RatedCard {
  word: string
  predictedNextReview: string
}

/** 구독 성공 토스트(SubscribeSuccessToast)의 네 문구에서 「이번에 담은 수」를 읽는다. 읽지 못하면 null. */
export function importedCountFromToast(text: string): number | null {
  const t = squash(text)
  let m = t.match(/새 단어 ([\d,]+)개 추가/)
  if (m) return Number(m[1].replace(/,/g, ''))
  m = t.match(/([\d,]+)개로 시작해요/)
  if (m) return Number(m[1].replace(/,/g, ''))
  m = t.match(/([\d,]+)개 단어가 추가됐어요/)
  if (m) return Number(m[1].replace(/,/g, ''))
  if (/이미 내 단어장에 있어요/.test(t)) return 0
  return null
}

/** /flashcard 허브의 수치 · 큐 요약 — navigate=false 면 지금 열린 허브를 그대로 읽는다(새로고침 비교용). */
async function hubSnapshot(page: Page, navigate = true): Promise<HubSnapshot> {
  if (navigate) await page.goto('/flashcard', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[aria-label="hub stats"]')).toBeVisible({ timeout: 20_000 })
  const queueEl = page.locator('[aria-label="오늘의 학습 큐"]')
  const queue = (await queueEl.count()) > 0 ? squash(await queueEl.first().innerText()) : ''
  return { session: await heroStat(page, 'This Session'), overdue: await heroStat(page, 'Overdue'), queue }
}

/** 카드 한 장: 회상(3초) → FirstJudge 가 보이면 카드를 눌러 뒤집기 → 「기억나요」 의 예고 복습 시각을 읽고 누른다. */
async function rateOneCard(page: Page, index: number, total: number): Promise<RatedCard> {
  await page.locator(`[aria-label="${index + 1}번째 카드, 총 ${total}개"]`).waitFor({ timeout: 20_000 })
  const card = page.getByRole('button', { name: /카드 뒤집어 정답 확인$/ }).first()
  await expect(card).toBeVisible({ timeout: 10_000 })
  const front = (await card.getAttribute('aria-label')) ?? ''
  const word = front.endsWith(FLIP_SUFFIX) ? front.slice(0, -FLIP_SUFFIX.length) : front
  expect(word.length, '카드 앞면 낱말이 비어 있다').toBeGreaterThan(0)
  // 회상 단계가 끝나야 뒤집힌다(FirstJudge 가 보이는 시점 = flippable). 그 전 클릭은 무시된다.
  await expect(page.getByRole('button', { name: '떠올랐어요' })).toBeVisible({ timeout: 15_000 })
  await card.click()
  const good = page.getByRole('button', { name: /^기억나요, / })
  await expect(good).toBeVisible({ timeout: 10_000 })
  const label = (await good.getAttribute('aria-label')) ?? ''
  const predictedNextReview = label.startsWith(GOOD_PREFIX) ? label.slice(GOOD_PREFIX.length) : label
  await good.click()
  return { word, predictedNextReview }
}

test.describe('B01-J03 live — 세트 담기 → Flashcard 평가 → 저장 ACK → 재진입 → 계정 경계', () => {
  test.skip(!LIVE, LIVE_SKIP_REASON)
  test.describe.configure({ mode: 'serial', retries: 0 })
  test.use({ viewport: VIEWPORT, storageState: { cookies: [], origins: [] } })

  let ev: Evidence
  let ctxA: BrowserContext | undefined
  let ctxB: BrowserContext | undefined
  const shared = {
    setTitle: '',
    importedCount: null as number | null,
    rated: [] as RatedCard[],
    hubBefore: null as HubSnapshot | null,
    hubAfter: null as HubSnapshot | null,
    arcadePlayed: false,
  }

  test.beforeAll(() => {
    ev = new Evidence('j03', { flashcardLimit: FLASHCARD_LIMIT, arcade: ARCADE, writeCap: WRITE_CAP })
  })

  test.afterAll(async () => {
    ev?.save()
    await ctxA?.close()
    await ctxB?.close()
  })

  test('학습자 A — 세트 1개 담기 · Flashcard 10장 평가 · 저장 확인 · 새로고침 재진입 · (선택) 아케이드 1판', async ({ browser }) => {
    test.setTimeout(ARCADE ? 600_000 : 300_000)
    ctxA = await openLearnerContext(browser, 'A', '/library/vocab')
    const page = await ctxA.newPage()

    await ev.step('J03-1 공용 단어장에서 아직 담지 않은 세트 1개 고르기', async () => {
      await page.goto('/library/vocab', { waitUntil: 'domcontentloaded' })
      const addButtons = page.getByRole('button', { name: /내 단어장에 추가$/ })
      await expect(addButtons.first(), '담을 수 있는(미구독) 발행 세트가 화면에 없다').toBeVisible({ timeout: 20_000 })
      const label = (await addButtons.first().getAttribute('aria-label')) ?? ''
      shared.setTitle = label.endsWith(ADD_SUFFIX) ? label.slice(0, -ADD_SUFFIX.length) : label
      expect(shared.setTitle.length, '세트 제목을 읽지 못했다').toBeGreaterThan(0)
      ev.fact('set', { title: shared.setTitle, pickedBy: '첫 번째 미구독 세트(화면 순서)' })
      await ev.shot(page, 'vocab-library-before')
    })

    await ev.step('J03-2 「추가」 1회 — 담은 수 ≤ 40 · 「다시 담기」 표지 없음(부분 성공 아님)', async () => {
      const addBtn = page.getByRole('button', { name: `${shared.setTitle}${ADD_SUFFIX}`, exact: true }).first()
      await addBtn.hover()
      await addBtn.click()
      const toast = page.getByRole('status').filter({ hasText: /추가|시작해요|이미 내 단어장에 있어요/ })
      await expect(toast.first(), '구독 성공 토스트가 뜨지 않았다').toBeVisible({ timeout: 30_000 })
      const toastText = squash(await toast.first().innerText())
      shared.importedCount = importedCountFromToast(toastText)
      expect(shared.importedCount, `토스트에서 담은 수를 읽지 못했다: "${toastText}"`).not.toBeNull()
      expect(shared.importedCount as number, '담은 수가 상한 40 을 넘는다').toBeLessThanOrEqual(WRITE_CAP.vocabularies_insert)
      await expect(page.getByTestId('vocab-import-retry'), '「다시 담기」 목록이 떴다(부분 성공)').toHaveCount(0)
      await expect(page.getByTestId('vocab-toggle-errors')).toHaveCount(0)
      await expect(page.getByRole('button', { name: `${shared.setTitle}${REMOVE_SUFFIX}`, exact: true }).first()).toBeVisible({ timeout: 10_000 })
      ev.fact('subscribe', { toast: toastText, importedCount: shared.importedCount, importRetryShown: false })
      await ev.shot(page, 'vocab-subscribed-toast')
    })

    await ev.step('J03-3 새로고침 뒤 구독이 유지된다(세트 카드가 「내 학습에서 제외」 상태)', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('button', { name: `${shared.setTitle}${REMOVE_SUFFIX}`, exact: true }).first()).toBeVisible({ timeout: 20_000 })
      await expect(page.getByTestId('vocab-import-retry')).toHaveCount(0)
      await ev.shot(page, 'vocab-subscribed-after-reload')
    })

    await ev.step('J03-4 Flashcard 허브 기준 상태(평가 전)', async () => {
      shared.hubBefore = await hubSnapshot(page)
      ev.fact('hubBefore', shared.hubBefore)
      await ev.shot(page, 'flashcard-hub-before')
    })

    await ev.step(`J03-5 Flashcard ?limit=${FLASHCARD_LIMIT} — 카드마다 「기억나요」 1회`, async () => {
      await page.goto(`/flashcard/play?limit=${FLASHCARD_LIMIT}`, { waitUntil: 'domcontentloaded' })
      const counter = page.locator('[aria-label^="1번째 카드, 총 "]')
      const empty = page.getByText(/복습할 단어가 아직 없어요|학습할 단어가 아직 없어요|학습할 단어가 없어요|오늘의 학습이 완료됐어요/).first()
      await expect(counter.or(empty), '카드도 빈 상태도 안 나왔다').toBeVisible({ timeout: 30_000 })
      expect(await counter.count(), '세션에 카드가 없다 — 방금 담은 세트가 큐에 들어오지 않았다').toBeGreaterThan(0)
      const total = firstInt(((await counter.getAttribute('aria-label')) ?? '').replace(/^1번째 카드, 총 /, ''))
      expect(total, '카드 총수를 읽지 못했다').not.toBeNull()
      expect(total as number, `세션 길이가 상한 ${FLASHCARD_LIMIT} 을 넘는다`).toBeLessThanOrEqual(FLASHCARD_LIMIT)
      ev.fact('flashcardSessionTotal', total)
      for (let i = 0; i < (total as number); i += 1) {
        const rated = await rateOneCard(page, i, total as number)
        shared.rated.push(rated)
        if (i === 0) await ev.shot(page, 'flashcard-first-rating')
      }
      ev.fact('rated', shared.rated)
    })

    await ev.step('J03-6 완료 화면의 저장 ACK — 평가 N개가 모두 저장됐어요', async () => {
      await expect(page.getByRole('heading', { name: '오늘의 학습이 완료됐어요' })).toBeVisible({ timeout: 20_000 })
      const status = page.getByTestId('flashcard-save-status')
      await expect(status).toHaveAttribute('data-phase', /^(acknowledged|unconfirmed|identity-unavailable)$/, { timeout: 45_000 })
      const phase = await status.getAttribute('data-phase')
      const text = squash(await status.innerText())
      ev.fact('saveAck', { phase, text, retryButtons: await page.getByRole('button', { name: /남은 평가/ }).count() })
      await ev.shot(page, 'flashcard-save-ack')
      expect(phase, `저장 확인이 acknowledged 가 아니다: ${text}`).toBe('acknowledged')
      expect(text).toContain(`평가 ${shared.rated.length}개가 모두 저장됐어요`)
    })

    await ev.step('J03-7 새로고침 재진입 — 허브 복습 큐가 두 번의 새로고침에서 같고, 지난 평가가 큐를 줄였다', async () => {
      const first = await hubSnapshot(page)
      await page.reload({ waitUntil: 'domcontentloaded' })
      const second = await hubSnapshot(page, false)
      shared.hubAfter = first
      ev.fact('hubAfter', { first, second })
      await ev.shot(page, 'flashcard-hub-after-reload')
      expect(second, '새로고침 두 번의 허브 상태가 다르다(저장 결과가 흔들린다)').toEqual(first)
      if (shared.hubBefore?.overdue != null && first.overdue != null) {
        expect(first.overdue, 'Overdue 가 평가 전보다 늘었다').toBeLessThanOrEqual(shared.hubBefore.overdue)
      }
    })

    await ev.step('J03-8 같은 카드를 다시 평가할 수 없다 — 재진입 세션의 첫 카드가 방금 평가한 낱말이 아니다(평가 없이 떠난다)', async () => {
      await page.goto(`/flashcard/play?limit=${FLASHCARD_LIMIT}`, { waitUntil: 'domcontentloaded' })
      const card = page.getByRole('button', { name: /카드 뒤집어 정답 확인$/ }).first()
      const empty = page.getByText(/복습할 단어가 아직 없어요|학습할 단어가 아직 없어요|학습할 단어가 없어요|오늘의 학습이 완료됐어요/).first()
      await expect(card.or(empty)).toBeVisible({ timeout: 30_000 })
      const ratedWords = new Set(shared.rated.map((r) => r.word))
      if (await card.isVisible().catch(() => false)) {
        const front = (await card.getAttribute('aria-label')) ?? ''
        const word = front.endsWith(FLIP_SUFFIX) ? front.slice(0, -FLIP_SUFFIX.length) : front
        ev.fact('reentryFirstCard', { word, wasRatedThisRun: ratedWords.has(word) })
        await ev.shot(page, 'flashcard-reentry-first-card')
        expect(ratedWords.has(word), `방금 평가한 낱말 "${word}" 이 재진입 큐 맨 앞에 다시 왔다`).toBe(false)
      } else {
        ev.fact('reentryFirstCard', { word: null, emptyState: squash(await empty.innerText()) })
        await ev.shot(page, 'flashcard-reentry-empty')
      }
      // 평가 없이 허브로 — 아무것도 보내지 않는다
      await page.goto('/flashcard', { waitUntil: 'domcontentloaded' })
    })

    if (!ARCADE) {
      ev.skip('J03-9 (선택) WordBlitz 1판', 'B01_J03_ARCADE=0 — 실행하지 않음(PASS 아님 · scores 쓰기 0)')
    } else {
      await ev.step('J03-9 (선택) WordBlitz 1판 → 끝화면 점수 · 기록 표시 → 나가기(세션 적재)', async () => {
        await page.goto('/play/wordblitz?from=/arcade', { waitUntil: 'domcontentloaded' })
        // 처음 여는 학습자에게는 브리핑이 먼저 뜬다 — 실제 학습자처럼 「시작하기」 를 누른다(열람 기록 심기 없음).
        const launch = page.getByRole('button', { name: /^(시작하기|계속하기)$/ })
        if (await launch.isVisible({ timeout: 5_000 }).catch(() => false)) await launch.click()
        const board = page.getByRole('group', { name: /단어 선택|뜻 선택/ })
        await expect(board, 'WordBlitz 보드가 뜨지 않았다').toBeVisible({ timeout: 45_000 })
        await ev.shot(page, 'wordblitz-board')
        const done = page.locator('main.gk-done')
        const deadline = Date.now() + 300_000
        let clicks = 0
        while (!(await done.isVisible().catch(() => false))) {
          if (Date.now() > deadline) throw new Error('WordBlitz 한 판이 5분 안에 끝나지 않았다')
          const tile = page.getByRole('group', { name: /단어 선택|뜻 선택/ }).getByRole('button').first()
          if (await tile.isEnabled({ timeout: 300 }).catch(() => false)) {
            await tile.click({ timeout: 2_000 }).catch(() => undefined)
            clicks += 1
          }
          await page.waitForTimeout(350)
        }
        const doneText = squash(await done.innerText())
        const bestEl = done.locator('.gk-done-best')
        const best = (await bestEl.count()) > 0 ? squash(await bestEl.first().innerText()) : null
        ev.fact('arcade', { game: 'wordblitz', tileClicks: clicks, doneText, bestText: best })
        await ev.shot(page, 'wordblitz-done')
        expect(doneText).toContain('점수')
        // 「나가기」 가 세션 레코더를 flush 한다(scores +1 · 아케이드 메타). 「한 판 더」 는 누르지 않는다(2판째 금지).
        await done.getByRole('button', { name: '나가기' }).click()
        await page.waitForURL((url) => !url.pathname.startsWith('/play/wordblitz'), { timeout: 20_000 })
        shared.arcadePlayed = true
        ev.fact('arcadeExitUrl', new URL(page.url()).pathname)
      })
    }

    ev.fact('expectedWrites', {
      user_word_set_subscriptions: 1,
      vocabularies_insert: shared.importedCount,
      vocabularies_update: shared.rated.length,
      learning_records: shared.rated.length,
      scores: shared.arcadePlayed ? 1 : 0,
      cap: WRITE_CAP,
    })
    await page.close()
  })

  test('학습자 B — 같은 세트가 구독되지 않았고 A 의 평가가 B 의 큐에 보이지 않는다(읽기만)', async ({ browser }) => {
    test.setTimeout(180_000)
    expect(shared.setTitle, '학습자 A 단계가 세트를 남기지 않았다').not.toBe('')
    ctxB = await openLearnerContext(browser, 'B', '/library/vocab')
    const page = await ctxB.newPage()

    await ev.step('J03-B1 학습자 B 의 공용 단어장 — 같은 세트는 「내 단어장에 추가」 상태(구독 없음)', async () => {
      await page.goto('/library/vocab', { waitUntil: 'domcontentloaded' })
      const addBtn = page.getByRole('button', { name: `${shared.setTitle}${ADD_SUFFIX}`, exact: true })
      await expect(addBtn.first(), 'B 에게 같은 세트의 「추가」 단추가 보이지 않는다').toBeVisible({ timeout: 20_000 })
      await expect(page.getByRole('button', { name: `${shared.setTitle}${REMOVE_SUFFIX}`, exact: true })).toHaveCount(0)
      ev.fact('learnerB.set', { title: shared.setTitle, subscribed: false })
      await ev.shot(page, 'learner-b-vocab-library')
    })

    await ev.step('J03-B2 학습자 B 의 Flashcard 허브 — A 가 평가한 낱말이 B 의 첫 카드에 없다(평가 없이 떠난다)', async () => {
      const hub = await hubSnapshot(page)
      ev.fact('learnerB.hub', hub)
      await ev.shot(page, 'learner-b-flashcard-hub')
      await page.goto(`/flashcard/play?limit=${FLASHCARD_LIMIT}`, { waitUntil: 'domcontentloaded' })
      const card = page.getByRole('button', { name: /카드 뒤집어 정답 확인$/ }).first()
      const empty = page.getByText(/복습할 단어가 아직 없어요|학습할 단어가 아직 없어요|학습할 단어가 없어요|오늘의 학습이 완료됐어요/).first()
      await expect(card.or(empty)).toBeVisible({ timeout: 30_000 })
      const ratedWords = new Set(shared.rated.map((r) => r.word))
      if (await card.isVisible().catch(() => false)) {
        const front = (await card.getAttribute('aria-label')) ?? ''
        const word = front.endsWith(FLIP_SUFFIX) ? front.slice(0, -FLIP_SUFFIX.length) : front
        ev.fact('learnerB.firstCard', { word, isLearnerARatedWord: ratedWords.has(word) })
        expect(ratedWords.has(word), `A 가 평가한 낱말 "${word}" 이 B 의 큐에 있다`).toBe(false)
      } else {
        ev.fact('learnerB.firstCard', { word: null, emptyState: squash(await empty.innerText()) })
      }
      await ev.shot(page, 'learner-b-flashcard-session')
      await page.goto('/flashcard', { waitUntil: 'domcontentloaded' })
    })

    await page.close()
  })
})
