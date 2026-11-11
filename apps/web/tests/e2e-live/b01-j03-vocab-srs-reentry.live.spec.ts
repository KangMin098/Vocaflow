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
//
// /library/vocab 기본 진입(필터 없음)은 카드 격자가 아니라 **선반**(VocabSetGrid isGrouped → VocabSetCarousel `[data-vocab-wall]`)이다.
//   - 표지 버튼(EditionCover): aria-label `<제목> · N 단어[ · 추가됨] — 상세 열기` — 구독 여부는 「· 추가됨」 으로 읽는다.
//   - 가리킨(hover/focus) 권이 상단 캡션(h2 제목)과 담기 단추(`[data-vocab-action]` · 텍스트 「내 단어장에 추가」/「추가됨」)의 대상이 된다.
//   - 카테고리 탭(`tablist "카테고리"`)마다 그 분류의 권만 보이므로 탭을 차례로 열어 찾는다.
//   - 종전 가정(`<제목> 내 단어장에 추가` aria-label)은 카드 격자(VocabSetCard)의 것이라 기본 진입에서는 맞지 않았다(2026-11-10 1회 실행에서 실패).

import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test'

import { Evidence, LIVE, LIVE_SKIP_REASON, VIEWPORT, firstInt, heroStat, openLearnerContext, squash } from './b01-live-support'

const FLASHCARD_LIMIT = 10
const ARCADE = process.env.B01_J03_ARCADE !== '0'
/** 재개 모드 — 앞선 승인 실행에서 담기(구독 +1 · 단어 담기)는 서버에 반영됐으나 토스트만 관찰하지 못했을 때, 같은 세트로 J03-3 이후를
 *  이어 간다(새 구독 없음 · DB 쓰기는 평가·세션만). 담은 수는 Team Lead 의 SQL before/after 를 B01_J03_RESUME_IMPORTED 로 넘긴다. */
const RESUME_SET = process.env.B01_J03_RESUME_SET?.trim() ?? ''
const RESUME_IMPORTED = process.env.B01_J03_RESUME_IMPORTED ? Number(process.env.B01_J03_RESUME_IMPORTED) : null
/** 재개 모드의 아케이드 전용 — J03-3~J03-8(새로고침 유지 · Flashcard 평가 · 저장 ACK · 재진입)이 앞선 재개 실행에서 PASS 했을 때 J03-9 만 다시 돈다(평가 쓰기 반복 없음). */
const ARCADE_ONLY = RESUME_SET !== '' && process.env.B01_J03_ARCADE_ONLY === '1'
const WRITE_CAP = { user_word_set_subscriptions: 1, vocabularies_insert: 40, vocabularies_update: 10, learning_records: 10, scores: 1 } as const

const FLIP_SUFFIX = ' — 카드 뒤집어 정답 확인'
const GOOD_PREFIX = '기억나요, '
/** 선반 표지 중 「· 추가됨」 이 없는 권(미구독). */
const UNSUBSCRIBED_TILE = / 단어 — 상세 열기$/
/** 카테고리 탭 순회 상한 — VOCAB_CATEGORIES 는 10개 미만이다. */
const SHELF_TAB_LIMIT = 12
/** /flashcard/play 의 빈 상태 문구(play/page.tsx 176·252행 · CompletionState 107행). */
const EMPTY_SESSION = /복습할 단어가 아직 없어요|학습할 단어가 아직 없어요|내 단어가 아직 없어요|학습할 단어가 없어요|오늘의 학습이 완료됐어요/

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 선반 표지 버튼 aria-label(`<제목> · N 단어[ · 추가됨] — 상세 열기`)에서 제목과 구독 여부를 읽는다. 꼴이 다르면 null. */
export function parseTileLabel(label: string): { title: string; subscribed: boolean } | null {
  const m = label.match(/^(.+) · [\d,]+ 단어( · 추가됨)? — 상세 열기$/)
  return m ? { title: m[1], subscribed: m[2] !== undefined } : null
}

/** 제목과 구독 상태가 정확히 맞는 표지 버튼의 접근성 이름 패턴. */
export function tileNamePattern(title: string, subscribed: boolean): RegExp {
  return new RegExp(`^${escapeRegExp(title)} · [\\d,]+ 단어${subscribed ? ' · 추가됨' : ''} — 상세 열기$`)
}

function shelf(page: Page): Locator {
  return page.locator('[data-vocab-wall]')
}

function shelfTabs(page: Page): Locator {
  return page.getByRole('tablist', { name: '카테고리' }).getByRole('tab')
}

/** 선반 상단 캡션 — 지금 가리킨 권의 제목(h2). */
function shelfHeading(page: Page): Locator {
  return shelf(page).locator('h2').first()
}

/** 선반 상단의 담기/추가됨 단추 — 지금 가리킨 권이 대상이다. */
function shelfAction(page: Page): Locator {
  return shelf(page).locator('[data-vocab-action]')
}

/** 카테고리 탭을 차례로 열어 이름이 맞는 첫 표지를 찾는다. 찾으면 그 탭을 연 채로 돌려주고, 없으면 null. */
async function findShelfTile(page: Page, name: RegExp): Promise<{ tile: Locator; tab: number } | null> {
  const tabs = shelfTabs(page)
  await expect(tabs.first(), '선반 카테고리 탭이 보이지 않는다').toBeVisible({ timeout: 20_000 })
  const n = Math.min(await tabs.count(), SHELF_TAB_LIMIT)
  for (let i = 0; i < n; i += 1) {
    const tab = tabs.nth(i)
    if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    const tile = shelf(page).getByRole('button', { name }).first()
    if ((await tile.count()) > 0) return { tile, tab: i }
  }
  return null
}

/** 표지를 가리켜(hover) 상단 캡션과 담기 단추를 그 권으로 맞춘다 — EditionCover onPointerEnter → setActive. */
async function pointAt(page: Page, tile: Locator, title: string): Promise<void> {
  await tile.hover()
  await expect(shelfHeading(page), '가리킨 권의 제목이 상단 캡션에 오지 않았다').toHaveText(title, { timeout: 5_000 })
}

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
    setTab: -1,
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

    await ev.step('J03-1 공용 단어장 선반에서 아직 담지 않은 세트 1개 고르기', async () => {
      await page.goto('/library/vocab', { waitUntil: 'domcontentloaded' })
      await expect(shelf(page), '단어장 선반이 뜨지 않았다(기본 진입이 선반이 아니거나 발행 세트가 없다)').toBeVisible({ timeout: 20_000 })
      if (RESUME_SET) {
        const resumed = await findShelfTile(page, tileNamePattern(RESUME_SET, true))
        if (!resumed) throw new Error(`재개 대상 세트 「${RESUME_SET}」 가 「· 추가됨」 표지로 보이지 않는다`)
        shared.setTitle = RESUME_SET
        shared.setTab = resumed.tab
        shared.importedCount = RESUME_IMPORTED
        await pointAt(page, resumed.tile, shared.setTitle)
        await expect(shelfAction(page), '재개 대상의 담기 단추가 「추가됨」 이 아니다').toHaveText(/추가됨/)
        ev.fact('set', { title: shared.setTitle, tab: shared.setTab, pickedBy: 'B01_J03_RESUME_SET — 앞선 승인 실행에서 담긴 세트(구독·단어 담기는 SQL 로 확인 · 토스트 미관찰)', importedCountSource: 'B01_J03_RESUME_IMPORTED(SQL before/after)' })
        await ev.shot(page, 'vocab-library-before')
        return
      }
      const found = await findShelfTile(page, UNSUBSCRIBED_TILE)
      if (!found) throw new Error('담을 수 있는(미구독) 발행 세트가 어느 카테고리 선반에도 없다')
      const parsed = parseTileLabel((await found.tile.getAttribute('aria-label')) ?? '')
      if (!parsed) throw new Error('표지 aria-label 에서 세트 제목을 읽지 못했다')
      shared.setTitle = parsed.title
      shared.setTab = found.tab
      expect(shared.setTitle.length, '세트 제목을 읽지 못했다').toBeGreaterThan(0)
      expect(parsed.subscribed, '고른 표지가 이미 「추가됨」 이다').toBe(false)
      await pointAt(page, found.tile, shared.setTitle)
      await expect(shelfAction(page), '가리킨 권의 담기 단추가 「내 단어장에 추가」 가 아니다').toHaveText(/내 단어장에 추가/)
      ev.fact('set', { title: shared.setTitle, tab: shared.setTab, pickedBy: '첫 번째 미구독 표지(카테고리 탭 순서 → 선반 순서)' })
      await ev.shot(page, 'vocab-library-before')
    })

    if (ARCADE_ONLY) {
      ev.skip(`J03-2 「추가」 1회 — 담은 수 ≤ 40 · 「다시 담기」 표지 없음(부분 성공 아님)`, 'B01_J03_ARCADE_ONLY — 앞선 재개 실행에서 PASS(evidence 참조) · 평가 쓰기를 반복하지 않는다')
      ev.skip(`J03-3 새로고침 뒤 구독이 유지된다(표지 「· 추가됨」 · 담기 단추 「추가됨」)`, 'B01_J03_ARCADE_ONLY — 앞선 재개 실행에서 PASS(evidence 참조) · 평가 쓰기를 반복하지 않는다')
      ev.skip(`J03-4 Flashcard 허브 기준 상태(평가 전)`, 'B01_J03_ARCADE_ONLY — 앞선 재개 실행에서 PASS(evidence 참조) · 평가 쓰기를 반복하지 않는다')
      ev.skip(`J03-5 Flashcard ?limit=\${FLASHCARD_LIMIT} — 카드마다 「기억나요」 1회`, 'B01_J03_ARCADE_ONLY — 앞선 재개 실행에서 PASS(evidence 참조) · 평가 쓰기를 반복하지 않는다')
      ev.skip(`J03-6 완료 화면의 저장 ACK — 평가 N개가 모두 저장됐어요`, 'B01_J03_ARCADE_ONLY — 앞선 재개 실행에서 PASS(evidence 참조) · 평가 쓰기를 반복하지 않는다')
      ev.skip(`J03-7 새로고침 재진입 — 허브 복습 큐가 두 번의 새로고침에서 같고, 지난 평가가 큐를 줄였다`, 'B01_J03_ARCADE_ONLY — 앞선 재개 실행에서 PASS(evidence 참조) · 평가 쓰기를 반복하지 않는다')
      ev.skip(`J03-8 같은 카드를 다시 평가할 수 없다 — 재진입 세션의 첫 카드가 방금 평가한 낱말이 아니다(평가 없이 떠난다)`, 'B01_J03_ARCADE_ONLY — 앞선 재개 실행에서 PASS(evidence 참조) · 평가 쓰기를 반복하지 않는다')
    } else {
    if (RESUME_SET) ev.skip('J03-2 「추가」 1회 — 담은 수 ≤ 40 · 「다시 담기」 표지 없음(부분 성공 아님)', `B01_J03_RESUME_SET — 앞선 승인 실행에서 서버 반영(구독 +1 · 단어 ${RESUME_IMPORTED ?? '?'}건) 확인 · 토스트 미관찰은 별도 기록`)
    else await ev.step('J03-2 「추가」 1회 — 담은 수 ≤ 40 · 「다시 담기」 표지 없음(부분 성공 아님)', async () => {
      // 상단 캡션이 아직 고른 권을 가리키는지 확인한 뒤 누른다(담기 단추의 대상 = 캡션의 권).
      await expect(shelfHeading(page)).toHaveText(shared.setTitle)
      const addBtn = shelfAction(page)
      await expect(addBtn).toHaveText(/내 단어장에 추가/)
      await addBtn.click()
      const toast = page.getByRole('status').filter({ hasText: /추가|시작해요|이미 내 단어장에 있어요/ })
      await expect(toast.first(), '구독 성공 토스트가 뜨지 않았다').toBeVisible({ timeout: 30_000 })
      const toastText = squash(await toast.first().innerText())
      shared.importedCount = importedCountFromToast(toastText)
      expect(shared.importedCount, `토스트에서 담은 수를 읽지 못했다: "${toastText}"`).not.toBeNull()
      expect(shared.importedCount as number, '담은 수가 상한 40 을 넘는다').toBeLessThanOrEqual(WRITE_CAP.vocabularies_insert)
      await expect(page.getByTestId('vocab-import-retry'), '「다시 담기」 목록이 떴다(부분 성공)').toHaveCount(0)
      await expect(page.getByTestId('vocab-toggle-errors')).toHaveCount(0)
      await expect(addBtn, '담기 단추가 「추가됨」 으로 바뀌지 않았다').toHaveText(/추가됨/, { timeout: 10_000 })
      await expect(shelf(page).getByRole('button', { name: tileNamePattern(shared.setTitle, true) }).first(), '표지에 「· 추가됨」 이 붙지 않았다').toBeVisible({ timeout: 10_000 })
      ev.fact('subscribe', { toast: toastText, importedCount: shared.importedCount, importRetryShown: false })
      await ev.shot(page, 'vocab-subscribed-toast')
    })

    await ev.step('J03-3 새로고침 뒤 구독이 유지된다(표지 「· 추가됨」 · 담기 단추 「추가됨」)', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(shelf(page)).toBeVisible({ timeout: 20_000 })
      const found = await findShelfTile(page, tileNamePattern(shared.setTitle, true))
      if (!found) throw new Error('새로고침 뒤 고른 세트의 표지가 「· 추가됨」 으로 보이지 않는다')
      await expect(shelf(page).getByRole('button', { name: tileNamePattern(shared.setTitle, false) })).toHaveCount(0)
      await pointAt(page, found.tile, shared.setTitle)
      await expect(shelfAction(page)).toHaveText(/추가됨/)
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
      const empty = page.getByText(EMPTY_SESSION).first()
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
      const empty = page.getByText(EMPTY_SESSION).first()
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

    }

    if (!ARCADE) {
      ev.skip('J03-9 (선택) WordBlitz 1판', 'B01_J03_ARCADE=0 — 실행하지 않음(PASS 아님 · scores 쓰기 0)')
    } else {
      await ev.step('J03-9 (선택) WordBlitz 1판 → 끝화면 점수 · 기록 표시 → 나가기(세션 적재)', async () => {
        await page.goto('/play/wordblitz?from=/arcade', { waitUntil: 'domcontentloaded' })
        // 처음 여는 학습자에게는 브리핑이 먼저 뜬다 — 실제 학습자처럼 「시작하기」 를 누른다(열람 기록 심기 없음).
        const launch = page.getByRole('button', { name: /^(시작하기|계속하기)$/ })
        // isVisible 은 기다리지 않는다 — 브리핑이 뜨기 전에 거짓을 받아 보드를 45s 기다리다 멈췄다(2026-11-11 재개 실행). 보일 때까지 기다린다.
        if (await launch.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false)) await launch.click()
        const board = page.getByRole('group', { name: /단어 선택|뜻 선택/ })
        // 단계 사이의 「조임 카드 선택」(main.wbz-cards) — 첫 카드를 골라야 다음 단계 보드가 온다. 첫 판은 보드부터 시작한다(phase 초기값 'playing').
        const stageCard = page.locator('main.wbz-cards .wbz-card').first()
        await expect(board.or(stageCard), 'WordBlitz 보드가 뜨지 않았다').toBeVisible({ timeout: 45_000 })
        await ev.shot(page, 'wordblitz-board')
        const done = page.locator('main.gk-done')
        const deadline = Date.now() + 300_000
        let clicks = 0
        let stagePicks = 0
        while (!(await done.isVisible().catch(() => false))) {
          if (Date.now() > deadline) throw new Error('WordBlitz 한 판이 5분 안에 끝나지 않았다')
          if (await stageCard.isVisible().catch(() => false)) {
            await stageCard.click({ timeout: 2_000 }).catch(() => undefined)
            stagePicks += 1
            await page.waitForTimeout(350)
            continue
          }
          // 보기 버튼은 공개(reveal) 중 aria-disabled 라 isEnabled 가 거짓이다 — 그동안은 누르지 않는다.
          const tile = board.getByRole('button').first()
          if (await tile.isEnabled({ timeout: 300 }).catch(() => false)) {
            await tile.click({ timeout: 2_000 }).catch(() => undefined)
            clicks += 1
          }
          await page.waitForTimeout(350)
        }
        const doneText = squash(await done.innerText())
        const bestEl = done.locator('.gk-done-best')
        const best = (await bestEl.count()) > 0 ? squash(await bestEl.first().innerText()) : null
        ev.fact('arcade', { game: 'wordblitz', tileClicks: clicks, stagePicks, doneText, bestText: best })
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

    await ev.step('J03-B1 학습자 B 의 공용 단어장 선반 — 같은 세트는 「· 추가됨」 없이 「내 단어장에 추가」 상태(구독 없음)', async () => {
      await page.goto('/library/vocab', { waitUntil: 'domcontentloaded' })
      await expect(shelf(page)).toBeVisible({ timeout: 20_000 })
      const found = await findShelfTile(page, tileNamePattern(shared.setTitle, false))
      if (!found) throw new Error('B 의 선반에 같은 세트가 미구독 표지로 보이지 않는다')
      await expect(shelf(page).getByRole('button', { name: tileNamePattern(shared.setTitle, true) }), 'B 의 표지에 「· 추가됨」 이 붙어 있다').toHaveCount(0)
      await pointAt(page, found.tile, shared.setTitle)
      await expect(shelfAction(page), 'B 의 담기 단추가 「내 단어장에 추가」 가 아니다').toHaveText(/내 단어장에 추가/)
      ev.fact('learnerB.set', { title: shared.setTitle, tab: found.tab, subscribed: false })
      await ev.shot(page, 'learner-b-vocab-library')
    })

    await ev.step('J03-B2 학습자 B 의 Flashcard 허브 — A 가 평가한 낱말이 B 의 첫 카드에 없다(평가 없이 떠난다)', async () => {
      const hub = await hubSnapshot(page)
      ev.fact('learnerB.hub', hub)
      await ev.shot(page, 'learner-b-flashcard-hub')
      await page.goto(`/flashcard/play?limit=${FLASHCARD_LIMIT}`, { waitUntil: 'domcontentloaded' })
      const card = page.getByRole('button', { name: /카드 뒤집어 정답 확인$/ }).first()
      const empty = page.getByText(EMPTY_SESSION).first()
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
