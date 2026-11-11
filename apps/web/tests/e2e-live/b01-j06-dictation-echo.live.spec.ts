// apps/web/tests/e2e-live/b01-j06-dictation-echo.live.spec.ts
// B01-J06 실환경 수용 러너 — 학습자 A 실제 /login → 받아쓰기 5문장 세션(중도 이탈 1회 → 허브 「이어하기」로 같은 세션 복귀 → 완료 확정 뒤 결과) →
// EchoMatch 마이크 허용 경로(fake-mic · 2문장 녹음 · 저장) → 새로고침 뒤 시도 수 일치 → 마이크 거부 경로(권한 없는 컨텍스트) → 학습자 B 계정 경계.
//
// 승인된 1회 실행 전용: B01_LIVE_RUN=1 이 아니면 전부 skip. 재시도 0 — 단계가 실패하면 그 자리에서 멈추고 증거만 남긴다.
// 자료는 화면에서 고른다(받아쓰기 설정의 첫 자료 · 책장 첫 도서의 이어 읽기 장). 새 콘텐츠 등록·발행·삭제·service_role 없음.
// 쓰기 상한(docs/final/review/B01-live-save-reentry-package-20261110.md J06): dictation_sessions +1 · dictation_attempts +5 · learning_records +≤5 ·
//   echo_match_sessions +1 · echo_match_attempts +2. 받아쓰기·EchoMatch 쓰기는 브라우저의 Supabase 클라이언트가 보내므로 여기서 직접 관찰된다.
// 마이크: 허용 경로는 Chrome fake-mic(합성 톤)로 getUserMedia 를 실제로 허용받는다. 모의 음성이므로 점수는 참고값이고 저장·재조회 경로만 증명한다.
//   거부 경로는 fake-ui 없는 브라우저 · 권한 미부여 컨텍스트에서 실제 거부를 받는다(앱의 거부 안내가 떠야 한다).
import { chromium, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import {
  Evidence,
  LIVE_SKIP_REASON,
  countAsViewer,
  ensureLearnerState,
  liveRunEnabled,
  readShelfCard,
  textIdFromUrl,
  waitForWrite,
  watchWrites,
  type ObservedWrite,
  type WriteWatch,
} from './utils/live-run'

if (!liveRunEnabled()) test.skip(true, LIVE_SKIP_REASON)

/** 패키지 J06 표의 쓰기 상한 — 문항 수 5 · 문장 2 로 단계를 고정한다. */
const WRITE_CAP = {
  dictation_sessions: 1,
  dictation_attempts: 5,
  learning_records: 5,
  echo_match_sessions: 1,
  echo_match_attempts: 2,
} as const
const DICTATION_ITEMS = 5
const ECHO_SENTENCES = 2
const EVIDENCE_META = { writeCaps: WRITE_CAP, dictationItems: DICTATION_ITEMS, echoSentences: ECHO_SENTENCES }

// 한 여정의 id 를 테스트 사이에 넘긴다(워커 1 · 직렬). 다른 워커(거부 경로)는 evidence.json 으로만 이어진다.
const shared: { dictationSessionId: string | null; echoSessionId: string | null; echoTextId: string | null } = {
  dictationSessionId: null,
  echoSessionId: null,
  echoTextId: null,
}

function summarizeWrites(writes: readonly ObservedWrite[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const w of writes) {
    if (w.kind === 'auth') continue
    const key = `${w.kind}:${w.method}:${w.target}`
    out[key] = (out[key] ?? 0) + 1
  }
  return out
}

/** 받아쓰기 설정 — 자료 종류 탭을 돌며 첫 자료를 고르고 문항 수 5 를 누른다. 시작은 호출자가 한다. */
async function pickFirstDictationSource(page: Page): Promise<string> {
  await page.goto('/dictate/setup', { waitUntil: 'domcontentloaded' })
  const tabs = page.getByRole('tablist', { name: '받아쓸 자료 종류' }).getByRole('tab')
  await expect(tabs.first()).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await tabs.allTextContents()).some((t) => /[1-9]/.test(t)), { message: '자료 카탈로그가 도착하지 않았다', timeout: 30_000 })
    .toBe(true)
  let picked: string | null = null
  for (let i = 0; i < (await tabs.count()) && !picked; i += 1) {
    await tabs.nth(i).click()
    const row = page.locator('main').last().locator("a[href*='/dictate/setup?']").first()
    if (await row.isVisible({ timeout: 5_000 }).catch(() => false)) {
      picked = ((await row.innerText()) || '').replace(/\s+/g, ' ').trim().slice(0, 80)
      await row.click()
    }
  }
  if (!picked) throw new Error('받아쓸 자료가 하나도 없다 — 학습자 A 의 담은 자료·발행 자료를 확인하라')
  const five = page.getByRole('button', { name: String(DICTATION_ITEMS), exact: true })
  await five.click()
  await expect(five).toHaveAttribute('aria-pressed', 'true')
  return picked
}

/** 현재 문항 하나 제출 — 결과가 뜨면 다음(마지막은 마치기)을 누른다. 같은 문항을 두 번 제출하지 않는다. */
async function answerCurrentItem(page: Page, isLast: boolean): Promise<string> {
  const marker = page.locator('[data-testid="session-position"]')
  await expect(marker).toBeVisible({ timeout: 30_000 })
  const position = (await marker.innerText()).trim()
  const box = page.getByRole('textbox').first()
  await expect(box).toBeVisible({ timeout: 30_000 })
  await box.click()
  await box.fill('b01 live dictation answer')
  await page.getByRole('button', { name: '제출', exact: true }).click()
  await expect(page.getByRole('heading', { name: '결과' }).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: isLast ? '마치기' : '다음', exact: true }).click()
  return position
}

/** EchoMatch 한 문장 — 시작 → 합성 톤 녹음 → 완료 → 점수. 저장 미확인 안내가 뜨면 실패. */
async function echoOneSentence(page: Page, watch: WriteWatch, label: string): Promise<{ overall: number; attemptsObserved: number }> {
  const start = page.getByRole('button', { name: /^시작/ })
  await expect(start, '「시작」 버튼이 보이지 않는다(음성 모델 준비 실패?)').toBeVisible({ timeout: 60_000 })
  await expect(start).toBeEnabled({ timeout: 150_000 })
  await start.click()
  const done = page.getByRole('button', { name: /완료/ })
  await done.waitFor({ state: 'visible', timeout: 60_000 })
  await page.waitForTimeout(2_500)
  await done.click()
  await expect(page.getByText('④ Score — 결과')).toBeVisible({ timeout: 60_000 })
  const card = page.locator('section').filter({ hasText: 'overall' }).first()
  await expect(card).toBeVisible({ timeout: 30_000 })
  const cardText = (await card.innerText()).replace(/\s+/g, ' ')
  const overall = Number(cardText.match(/(\d+)\s*\/\s*100/)?.[1] ?? NaN)
  expect(Number.isFinite(overall), `${label}: overall 점수를 읽지 못했다`).toBe(true)
  // 저장은 점수와 함께 간다(명시 버튼 없음). 응답이 돌아올 때까지 기다리고, 「확인하지 못했어요」 가 떠 있으면 저장 증거가 아니다.
  await waitForWrite(watch, (w) => w.target === 'echo_match_attempts' && w.method === 'POST', `${label}: echo_match_attempts insert 가 관찰되지 않았다`, 20_000)
  await page.waitForTimeout(1_000)
  await expect(page.getByTestId('echo-save-unconfirmed'), `${label}: 점수 저장을 확인하지 못했다는 안내가 떠 있다`).toHaveCount(0)
  return { overall, attemptsObserved: watch.count('echo_match_attempts', 'POST') }
}

// fake-mic 는 브라우저 실행 옵션이라 파일 맨 위에서 한 번 정한다(describe 안에서는 워커가 갈려 허용되지 않는다).
// 거부 경로는 같은 워커 안에서 fake-ui 없는 브라우저를 따로 띄운다(아래 마지막 테스트).
test.use({
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
  },
  permissions: ['microphone'],
})

test.describe.configure({ mode: 'serial' })

test.describe('B01-J06 받아쓰기 · EchoMatch 허용/거부 · 계정 경계', () => {

  test('받아쓰기 5문장 — 이탈 뒤 같은 세션 복귀 · 완료 확정 뒤 결과 · 새로고침 재조회', async ({ browser, baseURL }) => {
    const origin = baseURL ?? 'http://localhost:3000'
    const evidence = new Evidence('j06', { baseURL: origin, ...EVIDENCE_META })
    const contexts: BrowserContext[] = []
    const watches: WriteWatch[] = []
    let status: 'PASS' | 'FAIL' = 'FAIL'
    try {
      const stateA = await ensureLearnerState(browser, 'A')
      const ctx = await browser.newContext({ storageState: stateA })
      contexts.push(ctx)
      const page = await ctx.newPage()
      const watch = watchWrites(page, origin)
      watches.push(watch)

      // ── 1. 설정: 첫 자료 · 5문항 ──
      const source = await pickFirstDictationSource(page)
      await evidence.step(page, 'dictation-setup', { source, items: DICTATION_ITEMS })

      // ── 2. 시작 — 세션 insert 1회(브라우저에서 보인다) ──
      await page.getByRole('button', { name: /시작하기/ }).click({ timeout: 30_000 })
      await page.waitForURL(/\/dictate\/session\?sessionId=/, { timeout: 45_000 })
      const sessionId = new URL(page.url()).searchParams.get('sessionId')
      expect(sessionId, '세션 id 가 URL 에 없다').toBeTruthy()
      expect(sessionId!.startsWith('local-'), '로그인 세션이 아니라 로컬 세션이 만들어졌다').toBe(false)
      const inserted = await waitForWrite(watch, (w) => w.target === 'dictation_sessions' && w.method === 'POST' && w.status === 201, 'dictation_sessions insert 가 관찰되지 않았다')
      expect(inserted.insertedId, 'insert 응답의 세션 id 가 URL 의 세션 id 와 다르다').toBe(sessionId)
      shared.dictationSessionId = sessionId
      await evidence.step(page, 'dictation-session-start', { sessionId, sessionInserts: watch.count('dictation_sessions', 'POST') })

      // ── 3. 문항 1·2 제출 ──
      const positions: string[] = []
      positions.push(await answerCurrentItem(page, false))
      positions.push(await answerCurrentItem(page, false))
      await evidence.step(page, 'dictation-items-1-2', { positions: positions.slice() })

      // ── 4. 중도 이탈 1회 → 허브 「이어하기」 가 같은 세션으로 ──
      await page.goto('/dictate', { waitUntil: 'domcontentloaded' })
      const resume = page.getByRole('link', { name: /풀던 받아쓰기가 남아 있어요/ })
      await expect(resume, '허브에 이어하기 링크가 없다').toBeVisible({ timeout: 30_000 })
      const resumeHref = (await resume.getAttribute('href')) ?? ''
      expect(resumeHref, '이어하기가 다른 세션을 가리킨다').toContain(`sessionId=${sessionId}`)
      await evidence.step(page, 'dictation-hub-resume-link', { resumeHref })
      await resume.click()
      await page.waitForURL(new RegExp(`/dictate/session\\?sessionId=${sessionId}`), { timeout: 45_000 })
      await expect(page.getByText('진행 중이던 받아쓰기를 못 찾았어요')).toHaveCount(0)
      const marker = page.locator('[data-testid="session-position"]')
      await expect(marker).toBeVisible({ timeout: 30_000 })
      const resumedAt = (await marker.innerText()).trim()
      expect(resumedAt, '복귀한 문항이 이탈 전 다음 문항이 아니다').not.toBe(positions[1])
      expect(watch.count('dictation_sessions', 'POST'), '이어하기에서 세션이 하나 더 생겼다').toBe(1)
      await evidence.step(page, 'dictation-resumed', { resumedAt, sessionInserts: watch.count('dictation_sessions', 'POST') })

      // ── 5. 문항 3·4·5 → 마치기 — 「받아쓰기 완료」 는 세션 갱신(PATCH) 확정 뒤에만 ──
      positions.push(await answerCurrentItem(page, false))
      positions.push(await answerCurrentItem(page, false))
      positions.push(await answerCurrentItem(page, true))
      await page.waitForURL(/\/dictate\/results\?sessionId=/, { timeout: 60_000 })
      const resultsUrlAt = new Date().toISOString()
      expect(new URL(page.url()).searchParams.get('sessionId')).toBe(sessionId)
      const completeHeading = page.getByRole('heading', { name: '받아쓰기 완료' })
      await expect(completeHeading).toBeVisible({ timeout: 45_000 })
      const headingAt = new Date().toISOString()
      const finishPatch = watch.writes.filter((w) => w.target === 'dictation_sessions' && w.method === 'PATCH' && w.status >= 200 && w.status < 300)
      expect(finishPatch.length, '완주 세션 갱신(PATCH dictation_sessions) 이 관찰되지 않았다').toBeGreaterThan(0)
      const lastPatchAt = finishPatch[finishPatch.length - 1]!.at
      expect(lastPatchAt <= resultsUrlAt && lastPatchAt <= headingAt, '결과 화면이 세션 갱신 확정보다 먼저 떴다').toBe(true)
      const rows = page.locator('[data-testid="attempt-row"]')
      await expect(rows).toHaveCount(DICTATION_ITEMS, { timeout: 30_000 })
      const accuracy = ((await page.getByTestId('results-accuracy').innerText().catch(() => '')) || '').trim()
      await evidence.step(page, 'dictation-results', {
        positions,
        accuracy,
        attemptRows: await rows.count(),
        lastSessionPatchAt: lastPatchAt,
        resultsUrlAt,
        completeHeadingAt: headingAt,
        attemptInserts: watch.count('dictation_attempts', 'POST'),
      })

      // ── 6. 새로고침 재조회 — 같은 결과 · 5행. 허브에는 이어하기 없음(완주) ──
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(completeHeading).toBeVisible({ timeout: 45_000 })
      await expect(rows).toHaveCount(DICTATION_ITEMS, { timeout: 30_000 })
      const accuracyAfter = ((await page.getByTestId('results-accuracy').innerText().catch(() => '')) || '').trim()
      expect(accuracyAfter, '새로고침 뒤 정확도가 다르다').toBe(accuracy)
      await evidence.step(page, 'dictation-results-reload', { accuracyAfter })
      await page.goto('/dictate', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('link', { name: /풀던 받아쓰기가 남아 있어요/ })).toHaveCount(0)
      await expect(page.locator(`a[href*="/dictate/results?sessionId=${sessionId}"]`).first()).toBeVisible({ timeout: 30_000 })
      // 학습자 A 세션(RLS)으로 읽은 행 수 — 세션 1 · 시도 5
      const sessionRows = await countAsViewer(page, 'dictation_sessions', `id=eq.${sessionId}`)
      const attemptRows = await countAsViewer(page, 'dictation_attempts', `session_id=eq.${sessionId}`)
      expect(sessionRows).toBe(1)
      expect(attemptRows, '세션의 dictation_attempts 행 수가 문항 수와 다르다').toBe(DICTATION_ITEMS)
      await evidence.step(page, 'dictation-hub-after', { sessionRows, attemptRows })

      // ── 7. 브라우저가 관찰한 쓰기 — 상한 대조 ──
      expect(watch.count('dictation_sessions', 'POST')).toBeLessThanOrEqual(WRITE_CAP.dictation_sessions)
      expect(watch.count('dictation_attempts', 'POST')).toBeLessThanOrEqual(WRITE_CAP.dictation_attempts)
      expect(watch.count('learning_records', 'POST')).toBeLessThanOrEqual(WRITE_CAP.learning_records)
      evidence.summarize({ dictation: { sessionId, observedWrites: summarizeWrites(watch.writes) } })
      status = 'PASS'
    } finally {
      for (const w of watches) w.stop()
      evidence.finish(status)
      for (const ctx of contexts) await ctx.close().catch(() => {})
    }
  })

  test('EchoMatch 허용 경로 — 2문장 녹음·저장 → 떠남(세션 마감) → 새로고침 뒤 시도 수 일치', async ({ browser, baseURL }) => {
    const origin = baseURL ?? 'http://localhost:3000'
    const evidence = new Evidence('j06', { baseURL: origin, ...EVIDENCE_META })
    const contexts: BrowserContext[] = []
    const watches: WriteWatch[] = []
    let status: 'PASS' | 'FAIL' = 'FAIL'
    try {
      const stateA = await ensureLearnerState(browser, 'A')
      const ctx = await browser.newContext({ storageState: stateA })
      contexts.push(ctx)
      const page = await ctx.newPage()
      const watch = watchWrites(page, origin)
      watches.push(watch)

      // ── 1. EchoMatch 자료 — 책장 첫 도서의 이어 읽기 장(이미 읽던 장이라 읽기 세션 insert 는 보통 없다) ──
      await page.goto('/my/books', { waitUntil: 'domcontentloaded' })
      await expect(page).not.toHaveURL(/\/login/)
      const card = await readShelfCard(page)
      if (!card) throw new Error('학습자 A 의 책장이 비어 있다 — EchoMatch 자료를 화면에서 고를 수 없다(J02 와 같은 사전 조건)')
      await page.locator(`a[href="/my/books/${card.bookId}"]`).click()
      await page.waitForURL(/\/text\/[^/?]+/, { timeout: 60_000 })
      const textId = textIdFromUrl(page.url())
      shared.echoTextId = textId
      const echoSessionsBefore = await countAsViewer(page, 'echo_match_sessions', `text_id=eq.${textId}`)
      await evidence.step(page, 'echo-source', { bookId: card.bookId, textId, echoSessionsBefore })

      // ── 2. 마이크 허용(fake-ui 로 실제 getUserMedia 허용) ──
      await page.goto(`/text/${textId}/echo`, { waitUntil: 'domcontentloaded' })
      const gate = page.getByRole('button', { name: /마이크 사용 허용/ })
      await expect(gate).toBeVisible({ timeout: 45_000 })
      await evidence.step(page, 'echo-mic-gate')
      await gate.click()
      await expect(page.getByRole('button', { name: /시작|음성 모델 준비/ })).toBeVisible({ timeout: 45_000 })
      await evidence.step(page, 'echo-mic-granted')

      // ── 3. 문장 1 · 문장 2 — 점수 · 저장(세션 insert 1 · 시도 insert 2) ──
      const first = await echoOneSentence(page, watch, '문장 1')
      const sessionInsert = await waitForWrite(watch, (w) => w.target === 'echo_match_sessions' && w.method === 'POST' && w.status === 201, 'echo_match_sessions insert 가 관찰되지 않았다')
      expect(sessionInsert.insertedId, 'echo_match_sessions insert 응답에 id 가 없다').toBeTruthy()
      shared.echoSessionId = sessionInsert.insertedId
      await evidence.step(page, 'echo-sentence-1-scored', { overall: first.overall, attemptsObserved: first.attemptsObserved, echoSessionId: sessionInsert.insertedId })
      await page.getByRole('button', { name: '다음', exact: true }).click()
      await expect(page.getByText(/문장 2 \/ \d+/)).toBeVisible({ timeout: 15_000 })
      const second = await echoOneSentence(page, watch, '문장 2')
      expect(second.attemptsObserved, '시도 insert 가 문장 수와 다르다').toBe(ECHO_SENTENCES)
      expect(watch.count('echo_match_sessions', 'POST'), 'EchoMatch 세션이 두 개 생겼다').toBe(1)
      await evidence.step(page, 'echo-sentence-2-scored', { overall: second.overall, attemptsObserved: second.attemptsObserved })

      // ── 4. 떠남 — 세션 마감(PATCH echo_match_sessions) 이 돌아올 때까지 ──
      await page.goto('/dictate', { waitUntil: 'domcontentloaded' })
      const finalize = await waitForWrite(watch, (w) => w.target === 'echo_match_sessions' && w.method === 'PATCH' && w.status >= 200 && w.status < 300, '세션 마감 PATCH 가 관찰되지 않았다', 20_000)
      // PATCH 관찰만으로는 부족하다 — 시도별 집계 PATCH 가 이미 목록에 있어 그것을 잡는다(2026-11-11 실측: 마감은 sendBeacon 으로 서버 라우트에 간다).
      //   학습자 A 세션(RLS)으로 그 세션 행의 ended_at 이 채워졌는지 직접 읽는다(최대 20s · 읽기만).
      let closedRows = 0
      for (let i = 0; i < 20 && closedRows === 0; i += 1) {
        closedRows = await countAsViewer(page, 'echo_match_sessions', `id=eq.${sessionInsert.insertedId}&ended_at=not.is.null`)
        if (closedRows === 0) await page.waitForTimeout(1_000)
      }
      expect(closedRows, '떠난 뒤 세션 ended_at 이 채워지지 않았다(마감 유실)').toBe(1)
      await evidence.step(page, 'echo-left-finalized', { finalizedAt: finalize.at, closedRows })

      // ── 5. 새로고침(재진입) 뒤 학습자 A 세션으로 읽은 행 수 — 세션 1 · 시도 2 · 이 글의 세션 +1 ──
      await page.goto(`/text/${textId}/echo`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('button', { name: /마이크 사용 허용/ })).toBeVisible({ timeout: 45_000 })
      const sessionRows = await countAsViewer(page, 'echo_match_sessions', `id=eq.${sessionInsert.insertedId}`)
      const attemptRows = await countAsViewer(page, 'echo_match_attempts', `session_id=eq.${sessionInsert.insertedId}`)
      const echoSessionsAfter = await countAsViewer(page, 'echo_match_sessions', `text_id=eq.${textId}`)
      expect(sessionRows).toBe(1)
      expect(attemptRows, '저장된 시도 수가 화면에서 채점한 문장 수와 다르다').toBe(ECHO_SENTENCES)
      expect(echoSessionsAfter - echoSessionsBefore, '이 글의 EchoMatch 세션이 정확히 하나 늘지 않았다').toBe(1)
      await evidence.step(page, 'echo-reload-counts', { sessionRows, attemptRows, echoSessionsBefore, echoSessionsAfter })

      // ── 6. 상한 대조 ──
      expect(watch.count('echo_match_sessions', 'POST')).toBeLessThanOrEqual(WRITE_CAP.echo_match_sessions)
      expect(watch.count('echo_match_attempts', 'POST')).toBeLessThanOrEqual(WRITE_CAP.echo_match_attempts)
      evidence.summarize({ echo: { textId, sessionId: sessionInsert.insertedId, observedWrites: summarizeWrites(watch.writes) } })
      status = 'PASS'
    } finally {
      for (const w of watches) w.stop()
      evidence.finish(status)
      for (const ctx of contexts) await ctx.close().catch(() => {})
    }
  })

  test('학습자 B 계정 경계 — A 의 받아쓰기·EchoMatch 세션이 보이지 않는다', async ({ browser, baseURL }) => {
    const origin = baseURL ?? 'http://localhost:3000'
    const evidence = new Evidence('j06', { baseURL: origin, ...EVIDENCE_META })
    const contexts: BrowserContext[] = []
    let watch: WriteWatch | null = null
    let status: 'PASS' | 'FAIL' = 'FAIL'
    try {
      expect(shared.dictationSessionId, '앞 테스트의 받아쓰기 세션 id 가 없다').toBeTruthy()
      expect(shared.echoSessionId, '앞 테스트의 EchoMatch 세션 id 가 없다').toBeTruthy()
      const stateB = await ensureLearnerState(browser, 'B')
      const ctx = await browser.newContext({ storageState: stateB })
      contexts.push(ctx)
      const page = await ctx.newPage()
      watch = watchWrites(page, origin)
      await page.goto('/dictate', { waitUntil: 'domcontentloaded' })
      await expect(page).not.toHaveURL(/\/login/)
      await page.locator('main').first().waitFor({ state: 'visible', timeout: 30_000 })
      await expect(page.locator(`a[href*="sessionId=${shared.dictationSessionId}"]`)).toHaveCount(0)
      const bSeesDictation = await countAsViewer(page, 'dictation_sessions', `id=eq.${shared.dictationSessionId}`)
      const bSeesEcho = await countAsViewer(page, 'echo_match_sessions', `id=eq.${shared.echoSessionId}`)
      expect(bSeesDictation, '학습자 B 세션으로 A 의 받아쓰기 세션이 읽힌다 — 계정 경계 위반').toBe(0)
      expect(bSeesEcho, '학습자 B 세션으로 A 의 EchoMatch 세션이 읽힌다 — 계정 경계 위반').toBe(0)
      expect(watch.writes.filter((w) => w.kind !== 'auth').length, '학습자 B 의 조회 중 쓰기가 있었다').toBe(0)
      await evidence.step(page, 'learner-b-boundary', { bSeesDictation, bSeesEcho })
      status = 'PASS'
    } finally {
      watch?.stop()
      evidence.finish(status)
      for (const ctx of contexts) await ctx.close().catch(() => {})
    }
  })

  test('마이크 거부 경로(B05) — fake-ui 없는 브라우저 · 권한 미부여 → 앱의 거부 안내 · 재시도 버튼 · 쓰기 0', async ({ browser, baseURL }) => {
    const origin = baseURL ?? 'http://localhost:3000'
    const evidence = new Evidence('j06', { baseURL: origin, ...EVIDENCE_META })
    const contexts: BrowserContext[] = []
    let plain: Browser | null = null
    let watch: WriteWatch | null = null
    let status: 'PASS' | 'FAIL' = 'FAIL'
    try {
      // 이 테스트만 따로 돌릴 때(앞 테스트 미실행)는 B01_J06_ECHO_TEXT_ID 로 자료를 준다 — 읽기만 하는 경로라 쓰기 상한과 무관하다.
      const textId = shared.echoTextId ?? process.env.B01_J06_ECHO_TEXT_ID?.trim() ?? ''
      expect(textId, '앞 테스트가 고른 EchoMatch 자료 id 가 없다(B01_J06_ECHO_TEXT_ID 로 줄 수 있다)').toBeTruthy()
      // 로그인 상태는 fake-mic 브라우저에서 확인한 파일을 그대로 쓴다(로그인 횟수를 늘리지 않는다)
      const stateA = await ensureLearnerState(browser, 'A')
      // fake-ui 없는 브라우저 · 권한 미부여 컨텍스트: getUserMedia 가 실제로 거부된다. 쓰기 없음.
      // 기기가 없으면 getUserMedia 는 「못 찾음」 으로 끝나 거부 경로가 아니다(2026-11-11 실측: 「마이크를 열지 못했어요」).
      //   가짜 기기를 주고 **권한만 거부**(CDP Browser.setPermission denied) 해 실제 차단 상태를 만든다 — fake-ui(자동 허용)는 쓰지 않는다.
      plain = await chromium.launch({ headless: true, args: ['--use-fake-device-for-media-stream'] })
      const ctx = await plain.newContext({ storageState: stateA, baseURL: origin, viewport: { width: 1440, height: 1000 } })
      contexts.push(ctx)
      const page = await ctx.newPage()
      watch = watchWrites(page, origin)
      const cdp = await ctx.newCDPSession(page)
      await cdp.send('Browser.setPermission', { permission: { name: 'microphone' }, setting: 'denied', origin })
      await page.goto(`/text/${textId}/echo`, { waitUntil: 'domcontentloaded' })
      await expect(page).not.toHaveURL(/\/login/)
      const gate = page.getByRole('button', { name: /마이크 사용 허용/ })
      await expect(gate).toBeVisible({ timeout: 45_000 })
      // 환경이 실제로 무엇을 돌려주는지 증거로 남긴다(앱과 같은 호출 · 스트림은 바로 닫는다 · 쓰기 없음).
      const rawMicError = await page.evaluate(async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          stream.getTracks().forEach((t) => t.stop())
          return 'granted'
        } catch (e) {
          return e instanceof Error ? `${e.name}: ${e.message}` : String(e)
        }
      })
      await evidence.step(page, 'echo-mic-raw-error', { textId, rawMicError })
      await gate.click()
      // 라우트 안내자(next-route-announcer)도 빈 role=alert 다 — 마이크 게이트의 안내만 고른다(문구로 거른다).
      const alert = page.getByRole('alert').filter({ hasText: /마이크/ })
      await expect(alert.first(), '거부 뒤 안내(alert)가 뜨지 않았다').toBeVisible({ timeout: 15_000 })
      const alertText = (await alert.first().innerText()).replace(/\s+/g, ' ').trim()
      // 안내는 getUserMedia 의 오류 이름에 따라 넷으로 갈린다(lib/echo/echo-error.ts micError). 헤드리스 Chromium 은 권한 거부(NotAllowedError)
      //   대신 NotSupportedError 를 돌려준다(2026-11-11 실측 · CDP 로 권한을 거부해도 같다) — 어느 안내든 「마이크 안내 + 다시 시도 + 쓰기 0」 이
      //   B05 의 계약이다. 실제 차단(NotAllowedError) 문구는 실브라우저 수동 확인 대상으로 남기고, 어떤 경로였는지 증거에 적는다.
      const MIC_TITLES = ['마이크 사용이 차단돼 있어요', '마이크를 찾지 못했어요', '다른 앱이 마이크를 쓰고 있어요', '마이크를 열지 못했어요'] as const
      const micTitle = MIC_TITLES.find((t) => alertText.includes(t)) ?? null
      expect(micTitle, `마이크 안내 문구가 아니다: ${alertText}`).not.toBeNull()
      const micPath = rawMicError.startsWith('NotAllowedError') || rawMicError.startsWith('SecurityError') ? 'denied' : rawMicError.startsWith('NotFoundError') ? 'not-found' : rawMicError.startsWith('NotSupportedError') ? 'unsupported' : 'other'
      await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible()
      await expect(page.getByRole('button', { name: /^시작/ })).toHaveCount(0)
      expect(watch.count('echo_match_sessions', 'POST') + watch.count('echo_match_attempts', 'POST'), '거부 경로에서 쓰기가 있었다').toBe(0)
      await evidence.step(page, 'echo-mic-denied', { textId, alertText, micTitle, micPath, rawMicError })
      evidence.summarize({ echoDenied: { textId, alertText } })
      status = 'PASS'
    } finally {
      watch?.stop()
      evidence.finish(status)
      for (const ctx of contexts) await ctx.close().catch(() => {})
      await plain?.close().catch(() => {})
    }
  })
})
