// apps/web/tests/e2e/v2-platform.ipad.spec.ts
// Opt-in live development audit; no fixtures, DB client, deletes, or automatic cleanup.
// UI writes are retained: one plan item, DCP attempts, one story unit/word, scoped vocabulary
// ratings, one book enrollment when needed, one five-item dictation, placement and diagnostic. The last two change this TEST
// account's audience/level using SYNTHETIC SELF-REPORT, not evidence of learner improvement.
// Run serially on the existing server. Green means the selected audit scope was inspected,
// not that every feature has a learning endpoint. CLOSED/EMPTY/PARTIAL remain explicit.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

type Status = 'COMPLETED' | 'EXPLORATION_ONLY' | 'CLOSED' | 'EMPTY' | 'PARTIAL' | 'UNAVAILABLE' | 'FAILED'
type Observation = { route: string; status: Status; detail: string; count?: number }
type Receipt = { target: string; method: string; status: number }

const visible = (locator: Locator) => locator.isVisible().catch(() => false)
const observation = (status: Status, detail: string, count?: number) => ({ status, detail, count })

async function noHorizontalOverflow(page: Page) {
  const size = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
  expect(size.content, 'Page overflows the project viewport').toBeLessThanOrEqual(size.viewport + 1)
}

async function dcp(page: Page, route: string): Promise<Omit<Observation, 'route'>> {
  await page.goto(route)
  const commonPool = page.getByTestId('textbook-scope-choose')
  const item = page.getByTestId('dcp-item-start')
  const done = page.getByTestId('dcp-done-title')
  const empty = page.getByRole('region', { name: /^(연습 문항 없음|구문 연습 없음|오늘 구문 연습 완료)$/ })
  const unavailable = page.getByRole('region', { name: '문항을 불러오지 못함' }).or(page.getByTestId('dcp-practice-unavailable'))
  await expect(item.or(done).or(empty).or(unavailable).or(commonPool).first()).toBeVisible()
  if (await visible(commonPool)) await commonPool.click()
  if (await visible(unavailable)) return observation('UNAVAILABLE', 'Practice query failed; not an empty bank or a passed learning session')
  if (await visible(empty)) return observation('EMPTY', 'No eligible new practice items, or today queue already exhausted')
  let submitted = 0
  for (; submitted < 30; submitted += 1) {
    if (await visible(done)) break
    await expect(item).toBeVisible()
    const marker = await item.getAttribute('aria-label')
    const radio = page.getByRole('radio').first()
    const insertion = page.getByRole('button', { name: /번째 위치에 삽입/ }).first()
    if (await visible(radio)) await radio.click()
    else if (await visible(insertion)) await insertion.click()
    // Order items accept their currently displayed order. This is a synthetic answer,
    // deliberately not a correctness claim or a lookup of hidden answer keys.
    await page.getByRole('button', { name: '제출', exact: true }).click()
    const next = page.getByRole('button', { name: /^(다음 문항|다음|마치기)$/ }).last()
    await expect(next.or(page.getByTestId('dcp-outcome-unknown')).first()).toBeVisible()
    await expect(page.getByTestId('dcp-outcome-unknown')).toHaveCount(0)
    await next.click()
    await expect.poll(async () => await visible(done) || await item.getAttribute('aria-label') !== marker).toBe(true)
  }
  await expect(done, 'Practice did not finish within the bounded item budget').toBeVisible()
  expect(submitted, 'An already finished screen is not a new practice completion').toBeGreaterThan(0)
  await noHorizontalOverflow(page)
  const back = page.getByTestId('dcp-back')
  const href = await back.getAttribute('href')
  expect(href).toBeTruthy()
  await back.click()
  await page.waitForURL(url => url.pathname === new URL(href!, 'http://local').pathname, { timeout: 30_000 })
  return observation('COMPLETED', 'All offered items submitted; server feedback and return link reached; synthetic answers', submitted)
}

test('Platform 2.0 stage-zero live route audit (inspect observations; synthetic test account)', async ({ page }, testInfo) => {
  const file = process.env.KIDS_QA_ACCOUNT_FILE
  const account = file ? JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) as { email?: string; password?: string } : {
    email: process.env.KIDS_QA_EMAIL, password: process.env.KIDS_QA_PASSWORD,
  }
  test.skip(!account.email || !account.password, 'Requires explicitly supplied development test-account credentials')
  test.setTimeout(900_000)
  page.setDefaultTimeout(20_000)
  page.setDefaultNavigationTimeout(90_000)
  const observations: Observation[] = []
  const receipts: Receipt[] = []
  // Exact route keys, or the base route before its explanatory suffix. Selected-out
  // routes do not run and are not reported as passed. Successful writes need not repeat.
  const selectedRoutes = (process.env.V2_AUDIT_ROUTES ?? '').split(',').map(value => value.trim()).filter(Boolean)
  const attemptedRoutes = new Set<string>()
  // Store only allowlisted table/RPC names, methods and status codes. Never bodies, tokens,
  // full URLs, login screenshots, console output, or raw page errors in the attachment.
  page.on('response', response => {
    const target = new URL(response.url()).pathname.split('/').pop() ?? ''
    const method = response.request().method()
    if (['user_diagnostic_results', 'analyze_and_apply_diagnostic_result', 'analyze_and_apply_track_diagnostic_result', 'analyze_and_apply_comprehensive_diagnostic_result', 'dictation_sessions', 'dictation_attempts'].includes(target) && ['POST', 'PATCH'].includes(method)) {
      receipts.push({ target, method, status: response.status() })
    }
  })
  const run = async (route: string, action: () => Promise<Omit<Observation, 'route'>>) => {
    const routeKey = route.split(' ')[0]
    if (selectedRoutes.length > 0 && !selectedRoutes.some(value => value === route || value === routeKey)) return
    for (const selected of selectedRoutes) if (selected === route || selected === routeKey) attemptedRoutes.add(selected)
    await test.step(route, async () => {
      try {
        const result = await action()
        observations.push({ route, ...result })
        if (['CLOSED', 'EMPTY', 'PARTIAL'].includes(result.status)) testInfo.annotations.push({ type: 'NOT_COMPLETED', description: `${route}: ${result.status} — ${result.detail}` })
      } catch (error) {
        // Login is outside this catch. Still redact explicitly supplied credentials before
        // retaining the UI-contract message, and never include a request/response body.
        let detail = error instanceof Error ? error.message : 'Unknown UI contract failure'
        for (const secret of [account.email, account.password]) if (secret) detail = detail.split(secret).join('[redacted]')
        detail = detail.replace(/\u001b\[[0-9;]*m/g, '').trim().slice(0, 1800)
        observations.push({ route, status: 'FAILED', detail })
        await page.screenshot({ path: testInfo.outputPath(`${routeKey.replace(/[^a-z0-9]+/gi, '-')}-failed.png`), timeout: 5000 }).catch(() => {})
        // Continue independent routes. The aggregate fails below; there are no retries here.
      }
    })
  }

  try {
    await page.goto('/login?next=%2Fhub')
    await page.locator('input[type=email]').fill(account.email!)
    await page.locator('input[type=password]').fill(account.password!)
    await page.locator('button[type=submit]').click()
    await page.waitForURL('**/hub')

    await run('/hub', async () => {
      await page.goto('/hub')
      const rail = page.getByRole('navigation', { name: 'Vocaflow 둘러보기' })
      const band = page.getByRole('heading', { name: /오늘은 무엇을 해 볼까요\?|오늘 할 것 셋/ })
      await expect(rail.or(band).first()).toBeVisible()
      if (!await visible(rail)) return observation('PARTIAL', 'Audience-specific hub shown; general Today flow is not available to this profile')
      const steps = rail.locator('[data-today-flow]')
      await expect(steps).toBeVisible()
      const links = rail.locator('ol a[href]')
      expect(await links.count()).toBeGreaterThan(0)
      await noHorizontalOverflow(page)
      await page.screenshot({ path: testInfo.outputPath('course-hub.png'), fullPage: true })
      return observation('EXPLORATION_ONLY', 'Actual dynamic Today rail visible; five active blocks and learning completion are not inferred', await links.count())
    })

    await run('/plan', async () => {
      await page.goto('/plan')
      await expect(page.getByTestId('plan-heading')).toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('plan-controls')).toBeVisible()
      if (await visible(page.getByTestId('plan-read-failed')) || await visible(page.getByTestId('plan-materials-failed'))) return observation('UNAVAILABLE', 'Plan or material query unavailable; not an empty plan')
      const composer = page.getByRole('region', { name: '자료 추가·구성' })
      await composer.getByRole('tab', { name: /^Decks/ }).click()
      const categories = composer.getByRole('navigation', { name: '카테고리', exact: true }).getByRole('button')
      if (await categories.count() === 0) return observation('EMPTY', 'No real word-set material for a one-item plan')
      await categories.first().click()
      const books = composer.getByRole('navigation', { name: '책', exact: true }).getByRole('button')
      await expect(books.first()).toBeVisible()
      await books.first().click()
      const row = composer.locator('li > button[title][aria-pressed]').first()
      await expect(row).toBeVisible()
      const title = await row.getAttribute('title')
      expect(title).toBeTruthy()
      await row.click()
      const today = composer.getByRole('group', { name: '학습 요일 선택' }).getByRole('button', { name: /\(오늘\)/ })
      if (await today.getAttribute('aria-pressed') !== 'true') await today.click()
      await composer.getByRole('button', { name: /^계획에 담기 \(1개 자료/ }).click()
      await expect(page.getByRole('region', { name: '오늘의 학습', exact: true })).toContainText(title!)
      await expect(page.getByTestId('plan-batch-unknown-count')).toHaveCount(0)
      await expect(page.getByTestId('plan-batch-unprocessed-count')).toHaveCount(0)
      await page.reload()
      await expect(page.getByRole('region', { name: '오늘의 학습', exact: true })).toContainText(title!)
      await noHorizontalOverflow(page)
      await page.goto('/hub')
      await expect(page.getByText(/^오늘은 직접 정한 계획부터 이어가요\./)).toBeVisible()
      return observation('COMPLETED', 'One actual word-set plan saved for today, retained after reload; active Course explicitly yields priority to the manual plan on hub', 1)
    })

    await run('/practice/dcp', () => dcp(page, '/practice/dcp'))
    await run('/library/textbooks/reading/2/practice', () => dcp(page, '/library/textbooks/reading/2/practice'))

    await run('/reading-lab', async () => {
      await page.goto('/reading-lab')
      const board = page.getByRole('region', { name: '끊어 읽기 동작판' })
      const preparation = page.locator('#course-coming-title')
      await expect(board.or(preparation).first()).toBeVisible()
      if (await visible(preparation)) return observation('EMPTY', 'No eligible published sentence; preparation screen, not a completed lesson')
      const gap = board.getByRole('button', { name: / 앞에서 끊기$/ }).first()
      await gap.click()
      await expect(board.getByRole('button', { name: / 앞에서 끊기 지우기$/ }).first()).toBeVisible()
      await board.getByRole('button', { name: '보기와 대 보기', exact: true }).click()
      await expect(board.getByRole('button', { name: '보기와 대 보기', exact: true })).toHaveAttribute('aria-pressed', 'true')
      await expect(board).toContainText('점수에 들어가지 않아요')
      await board.getByRole('button', { name: '덩어리 역할', exact: true }).click()
      await expect(board.getByRole('button', { name: '덩어리 역할', exact: true })).toHaveAttribute('aria-pressed', 'true')
      const next = board.getByRole('button', { name: '다음 문장', exact: true })
      if (await visible(next)) {
        const before = await board.locator(':scope > p').first().innerText()
        await next.click()
        await expect(board.locator(':scope > p').first()).not.toHaveText(before)
      }
      await noHorizontalOverflow(page)
      return observation('EXPLORATION_ONLY', 'Segment, compare, role labels and available next sentence exercised; no scoring or persistence exists')
    })

    await run('/phonics', async () => {
      await page.goto('/phonics')
      await expect(page.getByRole('heading', { name: '파닉스', exact: true })).toBeVisible()
      if (await visible(page.locator('section[aria-labelledby="phonics-title"]').getByText('낱말을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.', { exact: true }))) return observation('UNAVAILABLE', 'Phonics dictionary query unavailable')
      const available = page.getByRole('navigation', { name: '소리 규칙 단원' }).getByRole('link').filter({ hasText: /[1-9]\d*낱말/ }).first()
      if (!await visible(available)) return observation('EMPTY', 'No dictionary-backed phonics unit')
      await available.click()
      const slots = page.getByRole('list', { name: '만들 자리' })
      const pieces = page.getByRole('list', { name: '글자 조각' })
      await expect(slots).toBeVisible()
      const count = await pieces.getByRole('button').count()
      expect(count).toBeGreaterThan(1)
      await pieces.getByRole('button').first().click()
      const placed = slots.getByRole('button', { name: /눌러서 되돌리기/ }).first()
      await expect(placed).toBeEnabled()
      await placed.click()
      await expect(pieces.getByRole('button')).toHaveCount(count)
      // The board intentionally withholds the answer until assembled. Exercise real tile
      // placement rather than reading React state or pretending a random order is correct.
      for (let n = 0; n < count; n += 1) await pieces.getByRole('button').first().click()
      await expect(pieces.getByRole('button')).toHaveCount(0)
      const listen = page.getByRole('button', { name: '읽어 듣기 임시 음성', exact: true })
      if (await listen.isEnabled()) await listen.click()
      await page.getByRole('button', { name: '다시 섞기', exact: true }).click()
      await expect(pieces.getByRole('button')).toHaveCount(count)
      await page.getByRole('button', { name: '다음 낱말', exact: true }).click()
      await expect(slots.getByRole('button', { name: /빈 자리/ }).first()).toBeVisible()
      await noHorizontalOverflow(page)
      return observation('EXPLORATION_ONLY', 'Place, undo, fill, reset and next exercised; random arrangement is not mastery; TTS audibility unverified')
    })

    await run('/library/stories → word save → Vault → review', async () => {
      await page.goto('/library/stories')
      await expect(page.locator('[data-story-catalog="ready"]')).toBeVisible()
      const open = page.locator('[data-story-open="reader"]').first()
      if (!await visible(open)) return observation('EMPTY', 'No published story release')
      await Promise.all([page.waitForURL(url => url.pathname.startsWith('/library/stories/')), open.click()])
      const body = page.locator('[data-story-reader="unit"][data-story-private="shown"] [data-story-body]')
      await expect(body).toBeVisible()
      const completion = page.locator('[data-story-complete]').filter({ visible: true }).first()
      await expect(completion).toBeVisible()
      const unit = await completion.getAttribute('data-unit')
      if (await completion.getAttribute('data-story-complete') === 'ready') await completion.click()
      await expect(page.locator(`[data-story-complete="marked"][data-unit="${unit}"]`)).toBeVisible()
      await page.reload()
      await expect(page.locator(`[data-story-complete="marked"][data-unit="${unit}"]`)).toBeVisible()
      const mode = page.locator('[data-story-word-mode]').first()
      if (await mode.getAttribute('data-story-word-mode') === 'off') await mode.click()
      const words = body.locator('button[data-word-index]')
      await expect(words.first()).toBeVisible()
      let headword: string | null = null
      let created = false
      for (let i = 0; i < Math.min(await words.count(), 16); i += 1) {
        await words.nth(i).click()
        await expect(page.locator('[data-story-word-save]').first()).toBeVisible()
        const save = page.locator('[data-story-word-save-button]')
        if (await visible(save)) {
          await save.click()
          const saved = page.locator('[data-story-word-save="saved"], [data-story-word-save="already"]')
          await expect(saved).toBeVisible()
          created = await saved.getAttribute('data-story-word-save') === 'saved'
          headword = (await saved.locator('strong[lang="en"]').innerText()).trim()
          await page.locator('[data-story-word-save-vault]').click()
          break
        }
        await page.keyboard.press('Escape')
      }
      expect(headword, 'No confirmed dictionary word in the bounded reader sample').toBeTruthy()
      await expect(page).toHaveURL(/\/wordvault\/browse/)
      await page.getByRole('textbox', { name: '단어 검색', exact: true }).fill(headword!)
      const row = page.getByTestId('word-row').filter({ hasText: headword! })
      await expect(row.first()).toBeVisible()
      await page.getByTestId('vocab-source-recall-start').click()
      let rated = 0
      for (; rated < 50; rated += 1) {
        const ack = page.getByTestId('study-done-ack')
        const reveal = page.getByRole('button', { name: /뜻 보기/ })
        await expect(ack.or(reveal).first()).toBeVisible()
        if (await visible(ack)) break
        await reveal.click()
        await page.getByRole('button', { name: /예문 보기/ }).click()
        await page.getByRole('button', { name: /^4\s+Easy$/ }).click()
      }
      const ack = page.getByTestId('study-done-ack')
      await expect(ack).toHaveAttribute('data-phase', /^(acknowledged|unconfirmed|identity-unavailable)$/)
      if (await ack.getAttribute('data-phase') === 'unconfirmed') {
        const retry = page.getByTestId('study-done-ack-retry')
        await expect(retry).toBeVisible()
        await retry.click()
      }
      await expect(ack).toHaveAttribute('data-phase', 'acknowledged', { timeout: 20_000 })
      expect(rated).toBeGreaterThan(0)
      await page.goto(`/wordvault/browse?q=${encodeURIComponent(headword!)}`)
      await expect(page.getByTestId('word-row').filter({ hasText: headword! }).first()).toBeVisible()
      return observation('COMPLETED', `One story unit retained (not entire book); ${created ? 'new' : 'idempotently existing'} word retained; search-scoped synthetic self-ratings acknowledged`, rated)
    })

    await run('/dictate', async () => {
      // Exercise the existing QuickPaste user flow even when this account has no books,
      // texts or subscriptions. These original sentences are entered only through UI;
      // custom source text is not inserted into the materials catalog. Session records remain.
      const sentences = [
        'Morning light falls across the quiet kitchen table.',
        'A small bird waits beside the open window.',
        'My brother puts fresh water in a bowl.',
        'We carry our books to the sunny garden.',
        'The children read a story before lunch begins.',
      ]
      await page.goto('/dictate')
      const textTab = page.getByRole('tablist', { name: '받아쓸 자료 종류' }).getByRole('tab', { name: /^Texts/ })
      await expect(textTab).toBeVisible()
      await textTab.click()
      await expect(textTab).toHaveAttribute('aria-selected', 'true')
      await page.getByRole('button', { name: '영어 글을 붙여넣어 바로 받아쓰기', exact: true }).click()
      await page.getByRole('textbox', { name: '붙여넣을 글의 제목', exact: true }).fill('Synthetic stage-zero dictation audit')
      await page.getByRole('textbox', { name: '붙여넣을 영어 스크립트', exact: true }).fill(sentences.join('\n'))
      await page.getByRole('button', { name: '받아쓰기 준비', exact: true }).click()
      await page.waitForURL(/\/dictate\/setup\?custom=1/)
      // B1 may recommend two-sentence chunks. Fix the real controls explicitly so five
      // input sentences become five sequential items, independent of account history.
      const oneSentence = page.getByRole('button', { name: /^1문장/ })
      await expect(oneSentence).toBeVisible({ timeout: 60_000 })
      await oneSentence.click()
      await expect(oneSentence).toHaveAttribute('aria-pressed', 'true')
      const sequential = page.getByRole('button', { name: /^순차 자료 순서 그대로$/ })
      await sequential.click()
      await expect(sequential).toHaveAttribute('aria-pressed', 'true')
      await page.getByRole('button', { name: '5', exact: true }).click()
      await expect(page.getByRole('button', { name: '5', exact: true })).toHaveAttribute('aria-pressed', 'true')
      const before = receipts.length
      await page.getByRole('button', { name: /시작하기/ }).click()
      await page.waitForURL(/\/dictate\/session\?sessionId=/)
      const sessionId = new URL(page.url()).searchParams.get('sessionId')
      expect(sessionId).toBeTruthy()
      expect(sessionId!.startsWith('local-')).toBe(false)
      for (let i = 0; i < 5; i += 1) {
        await expect(page.getByTestId('session-position')).toBeVisible()
        // Known, self-authored answers exercise scoring/persistence, not listening ability.
        await page.getByRole('textbox', { name: '받아쓴 내용', exact: true }).fill(sentences[i])
        await page.getByRole('button', { name: '제출', exact: true }).click()
        await expect(page.getByRole('heading', { name: '결과', exact: true }).first()).toBeVisible()
        await page.getByRole('button', { name: i === 4 ? '마치기' : '다음', exact: true }).click()
        if (i === 1) {
          await expect(page.getByRole('textbox', { name: '받아쓴 내용', exact: true })).toBeVisible()
          const position = await page.getByTestId('session-position').innerText()
          await page.goto('/dictate')
          const resume = page.getByRole('link', { name: /풀던 받아쓰기가 남아 있어요/ })
          await expect(resume).toHaveAttribute('href', new RegExp(`sessionId=${sessionId}`))
          await resume.click()
          await expect(page.getByTestId('session-position')).toHaveText(position)
          await page.reload()
          await expect(page.getByTestId('session-position')).toHaveText(position)
        }
      }
      await page.waitForURL(/\/dictate\/results\?sessionId=/)
      expect(new URL(page.url()).searchParams.get('sessionId')).toBe(sessionId)
      await expect(page.getByRole('heading', { name: '받아쓰기 완료', exact: true })).toBeVisible()
      await expect(page.getByTestId('attempt-row')).toHaveCount(5)
      const accuracy = await page.getByTestId('results-accuracy').innerText()
      expect(accuracy).toMatch(/100/)
      const writes = receipts.slice(before)
      expect(writes.filter(r => r.target === 'dictation_sessions' && r.method === 'POST' && r.status === 201)).toHaveLength(1)
      expect(writes.some(r => r.target === 'dictation_sessions' && r.method === 'PATCH' && r.status < 300)).toBe(true)
      await page.reload()
      await expect(page.getByTestId('attempt-row')).toHaveCount(5)
      await expect(page.getByTestId('results-accuracy')).toHaveText(accuracy)
      await noHorizontalOverflow(page)
      await page.goto('/dictate')
      await expect(page.locator(`a[href="/dictate/session?sessionId=${sessionId}"]`)).toHaveCount(0)
      await expect(page.locator(`a[href="/dictate/results?sessionId=${sessionId}"]`).first()).toBeVisible()
      return observation('COMPLETED', 'Five original sentences entered through custom QuickPaste UI; known answers scored, same-session resume/reload and finish receipt verified; listening ability not assessed', 5)
    })

    await run('/guardian', async () => {
      await page.goto('/guardian')
      const closed = page.getByRole('heading', { name: '보호자 보기는 아직 열리지 않았어요', exact: true })
      const open = page.getByRole('heading', { name: '우리 아이 이번 주', exact: true })
      await expect(closed.or(open)).toBeVisible()
      if (await visible(closed)) {
        await expect(page.getByRole('link', { name: '내 기록 보기', exact: true })).toHaveAttribute('href', '/dashboard')
        return observation('CLOSED', 'Feature flag is off; no guardian consent or report completion claimed')
      }
      if (await visible(page.getByRole('alert').first())) return observation('UNAVAILABLE', 'Guardian report query unavailable')
      if (await visible(page.getByText('연결된 아이가 없습니다. 보호자 연결 흐름은 아직 열리지 않았습니다.', { exact: true }))) return observation('EMPTY', 'No active guardian_links for this account; no links fabricated')
      await noHorizontalOverflow(page)
      return observation('EXPLORATION_ONLY', 'Existing linked-child report rendered; view may write audit log; consent/link creation is absent')
    })

    await run('/teacher', async () => {
      await page.goto('/teacher')
      await expect(page.getByPlaceholder('예: 3-2반 영어')).toBeVisible()
      await expect(page.getByPlaceholder('ABC123')).toBeVisible()
      if (await visible(page.getByRole('status').filter({ hasText: /클래스 목록을 지금 불러오지 못했어요|받은 과제를 불러오지 못했어요|보낸 과제를 불러오지 못했어요/ }).first())) return observation('UNAVAILABLE', 'Class or assignment query unavailable')
      const received = page.getByRole('region', { name: '받은 단어 과제', exact: true })
      const sent = page.getByRole('region', { name: '보낸 단어 과제', exact: true })
      if (!await visible(received) && !await visible(sent)) return observation('EMPTY', 'No existing assignment; two-account teacher delivery is not fabricated with a guardian-only account')
      if (await visible(received)) {
        const collect = received.getByRole('button', { name: '단어장에 담기', exact: true }).first()
        if (await visible(collect)) {
          await collect.click()
          await expect(received.getByRole('button', { name: '담았어요', exact: true }).first()).toBeVisible()
          await page.reload()
          await expect(received.getByRole('button', { name: '담았어요', exact: true }).first()).toBeVisible()
        }
      }
      return observation('PARTIAL', 'Existing assignment UI exercised; cross-account teacher delivery and Course assignment require separate prepared accounts')
    })

    await run('/track', async () => {
      await page.goto('/track')
      await expect(page.getByRole('heading', { name: '무엇을 위해 읽나요', exact: true })).toBeVisible()
      const group = page.getByRole('radiogroup', { name: '목적', exact: true })
      await group.getByRole('radio', { name: /^업무/ }).click()
      await expect(group.getByRole('radio', { name: /^업무/ })).toHaveAttribute('aria-checked', 'true')
      const shelf = page.locator('main a[href="/library/scripts"]').last()
      await expect(shelf).toBeVisible()
      await shelf.click()
      await expect(page).toHaveURL(/\/library\/scripts/)
      return observation('EXPLORATION_ONLY', 'Purpose selection and existing shelf navigation; no saved preference or course progress exists')
    })

    await run('/curriculum', async () => {
      await page.goto('/curriculum', { timeout: 120_000 })
      await expect(page.getByRole('heading', { name: '열두 칸의 사다리', exact: true })).toBeVisible()
      if (await visible(page.getByText('지도를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.', { exact: true }))) return observation('UNAVAILABLE', 'Curriculum rung query unavailable')
      const ladder = page.getByRole('list', { name: '칸 사다리 — 위가 높은 칸', exact: true })
      const rung = ladder.locator('button[aria-expanded]').first()
      await rung.click()
      await expect(rung).toHaveAttribute('aria-expanded', 'true')
      const card = page.getByRole('region', { name: /^V\d+ 단계 카드$/ })
      await expect(card).toBeVisible()
      await card.getByRole('button', { name: '닫기', exact: true }).click()
      await expect(card).toHaveCount(0)
      await expect(page.locator('main').getByRole('navigation', { name: '구간별 안내', exact: true }).getByRole('link')).toHaveCount(5)
      await noHorizontalOverflow(page)
      return observation('EXPLORATION_ONLY', 'Curriculum rung card opened and closed; five audience links present; supply counts are not learning evidence')
    })

    await run('/dashboard', async () => {
      await page.goto('/dashboard')
      if (await visible(page.getByTestId('dashboard-identity-unavailable'))) return observation('UNAVAILABLE', 'Dashboard identity query unavailable')
      await expect(page.getByRole('heading', { name: /님이 지나온 길$/ })).toBeVisible()
      if (await visible(page.getByTestId('dashboard-horizon-failed')) || await visible(page.locator('main [data-read-failed]').first()) || await visible(page.getByRole('region', { name: '최근 학습 활동을 불러오지 못했어요', exact: true }))) return observation('UNAVAILABLE', 'Dashboard learning-record or management query unavailable')
      const manage = page.getByRole('region', { name: '학습 관리', exact: true })
      for (const href of ['/diagnostic', '/plan', '/reports']) await expect(manage.locator(`a[href="${href}"]`)).toBeVisible()
      await noHorizontalOverflow(page)
      await manage.locator('a[href="/reports"]').click()
      await expect(page).toHaveURL(/\/reports$/)
      await expect(page.getByRole('heading', { name: '주간 리포트', exact: true })).toBeVisible()
      return observation('EXPLORATION_ONLY', 'Actual growth and management surfaces inspected; report navigation works; no synthetic growth or mastery claim')
    })

    await run('/reports', async () => {
      await page.goto('/reports')
      await expect(page.getByRole('heading', { name: '주간 리포트', exact: true })).toBeVisible()
      if (await visible(page.getByTestId('reports-read-failure'))) return observation('UNAVAILABLE', 'Weekly report read failed')
      const empty = await visible(page.getByText('아직 리포트가 없어요', { exact: true }))
      await noHorizontalOverflow(page)
      await page.getByRole('link', { name: '오늘 할 일 보러 가기', exact: true }).click()
      await expect(page).toHaveURL(/\/hub$/)
      return observation(empty ? 'EMPTY' : 'EXPLORATION_ONLY', empty ? 'No existing weekly report; honest empty state and return to Today verified; no report generated' : 'Existing weekly report and return to Today inspected; generation and learning improvement not claimed')
    })

    await run('/library/books', async () => {
      await page.goto('/library/books')
      await expect(page.getByRole('heading', { name: '도서', exact: true })).toBeVisible()
      if (await visible(page.getByText('지금 도서 목록을 불러오지 못했어요', { exact: true }))) return observation('UNAVAILABLE', 'Published book catalog query unavailable')
      const book = page.locator('a.book-title-card__main[href^="/library/books/"]').first()
      if (!await visible(book)) {
        await expect(page.getByText('조건에 맞는 도서가 없어요', { exact: true })).toBeVisible()
        return observation('EMPTY', 'No published book in the current catalog conditions; no source fabricated')
      }
      await book.click()
      const detail = page.getByRole('dialog')
      await expect(detail).toBeVisible()
      await detail.locator('a[href^="/library/books/"], a[href^="/text/"]').last().click()
      const add = page.getByRole('button', { name: '내 학습에 추가', exact: true })
      const workspace = page.locator('[data-reader-workspace]')
      await expect(add.or(workspace).or(page.getByTestId('resume-unavailable')).first()).toBeVisible({ timeout: 60_000 })
      if (await visible(page.getByTestId('resume-unavailable'))) return observation('UNAVAILABLE', 'Book enrollment/resume read unavailable')
      if (await visible(add)) await add.click()
      await expect(page).toHaveURL(/\/text\/[^/?]+(?:\?.*)?$/, { timeout: 60_000 })
      await expect(workspace).toBeVisible()
      const readerPath = new URL(page.url()).pathname
      await page.reload()
      await expect(workspace).toBeVisible()
      const exitFullscreen = workspace.getByRole('button', { name: '전체 화면 종료', exact: true })
      if (await visible(exitFullscreen)) await exitFullscreen.click()
      const tools = workspace.getByRole('button', { name: '학습 도구', exact: true })
      if (await visible(tools)) {
        if (await tools.getAttribute('aria-expanded') !== 'true') await tools.click()
        await expect(tools).toHaveAttribute('aria-expanded', 'true')
      }
      const modes = page.getByRole('navigation', { name: '학습 단계 선택', exact: true })
      await modes.getByRole('button', { name: /^읽기·듣기/ }).click()
      await modes.getByRole('link', { name: /^Shadow(?: 완료)?$/ }).click()
      await expect(page.getByRole('heading', { name: '따라읽기', exact: true })).toBeVisible({ timeout: 30_000 })
      const echoHref = await page.getByTestId('shadow-echo-link').getAttribute('href')
      expect(echoHref).toBe(`${readerPath}/echo`)
      await page.getByRole('button', { name: '시작하기', exact: true }).click()
      await expect(page.getByRole('button', { name: '다음 문장', exact: true })).toBeVisible()
      const pause = page.getByRole('button', { name: '잠깐 멈춤', exact: true })
      if (await visible(pause)) await pause.click()
      await page.getByRole('button', { name: '다음 문장', exact: true }).click()
      await page.getByRole('button', { name: '종료', exact: true }).click()
      await page.goto(echoHref!)
      if (await visible(page.getByTestId('echo-read-failure'))) return observation('UNAVAILABLE', 'Echo source read failed after book/Shadow navigation')
      const mic = page.getByRole('button', { name: '마이크 사용 허용', exact: true })
      const echoStart = page.getByRole('button', { name: /^(시작|음성 모델 준비 중…)$/ })
      await expect(mic.or(echoStart).first()).toBeVisible({ timeout: 60_000 })
      let micOutcome = 'Microphone already available; recording/scoring not attempted without a real speaker'
      if (await visible(mic)) {
        await expect(page.locator('[data-echo-privacy]')).toBeVisible()
        await mic.click()
        const retry = page.getByRole('button', { name: '다시 시도', exact: true })
        const settled = await retry.or(echoStart).first().waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)
        if (await visible(retry)) {
          await expect(page.locator('main').getByRole('alert').first()).toBeVisible()
          await expect(page.getByRole('link', { name: '이 글로 받아쓰기 준비', exact: true })).toHaveAttribute('href', new RegExp(`/dictate/setup\\?text=${readerPath.split('/').pop()}`))
          micOutcome = 'Actual microphone request unavailable/denied; scoped error and source-preserving Dictate fallback visible'
        } else micOutcome = settled ? 'Actual microphone permission accepted; voice model/recording entry reached, no synthetic speech or score' : 'Actual microphone request remains pending; recording/scoring unverified'
      }
      await page.goto(`${readerPath}?mode=read`)
      await expect(workspace).toBeVisible()
      await noHorizontalOverflow(page)
      return observation('EXPLORATION_ONLY', `Published book enrolled/resumed through UI, reader reload and Shadow start/pause/advance/exit exercised; ${micOutcome}; book quizzes excluded`)
    })

    for (const [band, heading] of [
      ['preschool', '소리와 그림으로 첫 낱말을 만납니다.'],
      ['elementary', '소리 규칙으로 낱말을 읽고, 짧은 이야기책 한 권을 끝까지 읽습니다.'],
      ['middle', '교과서 밖의 글을 처음부터 끝까지 읽어 냅니다.'],
      ['high', '시험 지문을 끝까지 읽고, 근거가 되는 문장으로 답을 고릅니다.'],
      ['adult', '목적에 맞는 칸까지, 원문으로 올라갑니다.'],
    ] as const) {
      await run(`/for/${band}`, async () => {
        await page.goto(`/for/${band}`, { timeout: 120_000 })
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
        await expect(page.getByRole('region', { name: '이 구간에서 하는 것', exact: true })).toBeVisible()
        const ladder = page.getByRole('list', { name: '칸 사다리 — 위가 높은 칸', exact: true })
        if (await visible(ladder)) {
          await ladder.locator('button[aria-expanded="false"]').first().click()
          const card = page.getByRole('region', { name: /^V\d+ 단계 카드$/ })
          await expect(card).toBeVisible()
          await card.getByRole('button', { name: '닫기', exact: true }).click()
          await expect(card).toHaveCount(0)
        }
        const next = page.getByRole('region', { name: '다음과 시작', exact: true })
        await expect(next.getByRole('link', { name: '전체 지도', exact: true })).toHaveAttribute('href', '/curriculum')
        await expect(next.getByRole('link', { name: '시작하기', exact: true })).toHaveAttribute('href', '/signup')
        await noHorizontalOverflow(page)
        return observation('EXPLORATION_ONLY', `Audience introduction and existing next links inspected; ${await visible(ladder) ? 'rung card opened/closed' : 'rung map absent'}; illustrations and supply counts are not completed learning`)
      })
    }

    // Placement goes last so its intentional profile/level writes do not change the
    // eligibility of the preceding route checks. There is no attempt to restore DB data.
    await run('/start (synthetic self-report)', async () => {
      await page.goto('/start')
      await expect(page.getByRole('heading', { name: '누가 배우나요?', exact: true })).toBeVisible()
      await page.getByRole('button', { name: '일반', exact: true }).click()
      await page.getByRole('button', { name: '학교에서 배운 만큼', exact: true }).click()
      const result = page.getByRole('heading', { name: /^V\d+에서 시작해요$/ })
      let answered = 0
      for (; answered < 100; answered += 1) {
        const know = page.getByRole('button', { name: '알아요', exact: true })
        const readable = page.getByRole('button', { name: '읽혀요', exact: true })
        await expect(know.or(readable).or(result).first()).toBeVisible()
        if (await visible(result)) break
        if (await visible(readable)) await readable.click()
        else await page.getByRole('button', { name: answered % 3 === 2 ? '몰라요' : '알아요', exact: true }).click()
      }
      await expect(result).toBeVisible()
      const supplyUnknown = await visible(page.getByText('자료 수를 못 읽었어요 — 서재에서 바로 찾아볼 수 있어요', { exact: true }))
      const noSupply = await visible(page.getByText('이 칸 자료는 아직 없어요 — 서재에서 가까운 칸 글을 골라 읽을 수 있어요', { exact: true }))
      if (!supplyUnknown && !noSupply) await expect(page.getByTestId('start-open-scope')).toBeVisible()
      await page.getByRole('button', { name: '시작', exact: true }).click()
      await page.waitForURL('**/hub')
      await page.reload()
      await expect(page).toHaveURL(/\/hub$/)
      return observation('COMPLETED', `Synthetic general-audience placement saved via UI; level changed, not real learner improvement${supplyUnknown ? '; supply counts unavailable, honest fallback shown and placement still saved' : noSupply ? '; no offered material at this rung' : ''}`, answered)
    })

    await run('/diagnostic (synthetic self-report)', async () => {
      await page.goto('/diagnostic/history')
      await expect(page.getByTestId('history-read-failure')).toHaveCount(0)
      // History can be empty initially; wait for the page heading before counting.
      await expect(page.locator('main h1').first()).toBeVisible()
      const baseline = await page.getByTestId('history-entry').count()
      await page.goto('/diagnostic')
      const start = page.getByTestId('diag-test-start').first()
      const blocked = page.getByTestId('diag-resume-blocked')
      await expect(start.or(blocked).first()).toBeVisible()
      expect(await visible(blocked), 'Retained diagnostic needs explicit recovery; do not clear storage').toBe(false)
      const before = receipts.length
      await start.click()
      const review = page.getByTestId('diag-review')
      const result = page.getByTestId('diag-result')
      let answered = 0
      for (; answered < 300; answered += 1) {
        const know = page.getByRole('button', { name: '알아요', exact: true })
        await expect(know.or(review).or(result).first()).toBeVisible()
        if (await visible(review) || await visible(result)) break
        await page.getByRole('button', { name: answered % 3 === 2 ? '모릅니다' : '알아요', exact: true }).click()
      }
      if (await visible(review)) await page.getByTestId('diag-review-submit').click()
      await expect(result).toBeVisible({ timeout: 60_000 })
      const writes = receipts.slice(before)
      expect(writes.some(r => r.target === 'user_diagnostic_results' && r.status >= 200 && r.status < 300)).toBe(true)
      expect(writes.some(r => /^analyze_and_apply_/.test(r.target) && r.status >= 200 && r.status < 300)).toBe(true)
      await page.goto('/diagnostic/history')
      await expect(page.getByTestId('history-entry').first()).toBeVisible()
      await expect(page.getByTestId('history-read-failure')).toHaveCount(0)
      expect(await page.getByTestId('history-entry').count()).toBeGreaterThan(baseline)
      return observation('COMPLETED', 'Synthetic vocabulary self-report, insert/apply receipts and persisted history; no comprehension gain claim', answered)
    })
  } finally {
    const report = testInfo.outputPath('stage-zero-observations.json')
    mkdirSync(dirname(report), { recursive: true })
    writeFileSync(report, JSON.stringify({ project: testInfo.project.name, scope: selectedRoutes.length ? selectedRoutes : 'all', syntheticSelfReport: true, retainedUiWrites: true, observations, receipts }, null, 2))
    await testInfo.attach('stage-zero-observations', { path: report, contentType: 'application/json' })
  }
  expect(selectedRoutes.filter(route => !attemptedRoutes.has(route)), 'Unrecognized V2_AUDIT_ROUTES selector; nothing was implicitly accepted').toEqual([])
  const failures = observations.filter(row => ['FAILED', 'UNAVAILABLE'].includes(row.status))
  expect(failures.map(row => `${row.route}: ${row.status} — ${row.detail}`), 'Runtime/storage failure or unavailable route; inspect observations. Other statuses are findings, not learning-completion claims.').toEqual([])
})
