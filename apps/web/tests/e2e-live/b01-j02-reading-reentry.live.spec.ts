// apps/web/tests/e2e-live/b01-j02-reading-reentry.live.spec.ts
// B01-J02 실환경 수용 러너 — 학습자 A 실제 /login → 책장 첫 도서의 장 2개 읽기·「이 장 완료」 → 새로고침 뒤 헤더·책장·이어 읽기 일치 →
// 재로그인 뒤 재진입 → 학습자 B 로 같은 도서를 열어 A 의 진척이 보이지 않음(계정 경계).
//
// 승인된 1회 실행 전용: B01_LIVE_RUN=1 이 아니면 전부 skip. 재시도 0 — 단계가 실패하면 그 자리에서 멈추고 증거만 남긴다.
// 자료는 화면에서 고른다(학습자 A 의 책장 첫 카드 · ID 하드코딩 없음). 새 콘텐츠 등록·발행·삭제·service_role 없음.
// 쓰기 상한(docs/final/review/B01-live-save-reentry-package-20261110.md J02): reading_sessions +2 · texts update 2 · vocabularies +20.
//   · 장 완료(server action) · 읽기 세션(layout) · 자동 단어 추출(layout, 장당 ≤25 — 상한 20 을 넘을 수 있어 SQL 대조가 정본)은 서버에서 쓰므로
//     브라우저에서는 서버 액션 호출만 보인다. evidence.json 의 writes 는 「브라우저가 관찰한 것」이다.
//   · 책장이 비어 있으면 enroll(texts +장 수)이 필요해 상한 밖이다 — 기본은 실패로 멈추고, B01_J02_ALLOW_ENROLL=1 일 때만 첫 발행 도서를 담는다.
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import {
  Evidence,
  LIVE_SKIP_REASON,
  countAsViewer,
  ensureLearnerState,
  learnerCredentials,
  liveRunEnabled,
  loginLearner,
  readReaderHeader,
  readShelfCard,
  textIdFromUrl,
  watchWrites,
  type ObservedWrite,
  type ShelfCard,
  type WriteWatch,
} from './utils/live-run'

if (!liveRunEnabled()) test.skip(true, LIVE_SKIP_REASON)

/** 패키지 J02 표의 쓰기 상한 — 단계 수를 고정해 넘지 않는다(장 2개 · 수동 단어 추출 없음). */
const WRITE_CAP = { reading_sessions: 2, texts_update: 2, vocabularies: 20 } as const
const CHAPTERS_TO_COMPLETE = 2

interface ChapterRow {
  chapterIdx: number
  textId: string
  status: '완료' | '진행 중' | '시작 전'
  current: boolean
}

/** 헤더 「목차」 팝오버의 장 목록 — 상태 아이콘의 aria-label 로 읽는다. 닫고 돌아온다. */
async function readChapterList(page: Page): Promise<ChapterRow[]> {
  await page.getByRole('button', { name: '목차' }).first().click()
  const dialog = page.getByRole('dialog', { name: '장 목록' })
  await expect(dialog).toBeVisible()
  const links = dialog.getByRole('list').locator('a[href^="/text/"]')
  const n = await links.count()
  const rows: ChapterRow[] = []
  for (let i = 0; i < n; i += 1) {
    const a = links.nth(i)
    const href = (await a.getAttribute('href')) ?? ''
    const status = (await a.locator('svg[aria-label]').first().getAttribute('aria-label')) ?? ''
    const idx = Number(((await a.locator('span').first().innerText()) || '').trim())
    rows.push({
      chapterIdx: idx,
      textId: textIdFromUrl(new URL(href, 'http://x').toString()),
      status: status === '완료' || status === '진행 중' ? status : '시작 전',
      current: (await a.getAttribute('aria-current')) === 'page',
    })
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  return rows
}

/** resume-queries 규칙: 읽던 장(진행 중) 최저 idx → 시작 전 최저 idx → 모두 완료면 첫 장. */
function expectedResume(rows: ChapterRow[]): ChapterRow | null {
  const sorted = [...rows].sort((a, b) => a.chapterIdx - b.chapterIdx)
  return sorted.find((r) => r.status === '진행 중') ?? sorted.find((r) => r.status === '시작 전') ?? sorted[0] ?? null
}

type CompleteOutcome = 'completed' | 'already-completed' | 'book-completed'

/** 「이 장 완료」 1회 — 저장 결과(다음 장 · 책 완료 · 이미 완료됨)를 돌려준다. 실패 안내가 뜨면 재시도하지 않고 멈춘다. */
async function completeCurrentChapter(page: Page): Promise<{ outcome: CompleteOutcome; nextByButton: boolean }> {
  const button = page.getByTestId('complete-chapter')
  if ((await button.count()) === 0) {
    await expect(page.getByRole('status').filter({ hasText: '완료됨' })).toBeVisible()
    return { outcome: 'already-completed', nextByButton: false }
  }
  await expect(button).toHaveText(/이 장 완료/)
  await button.click()
  const next = page.getByRole('button', { name: '다음 장', exact: true })
  const bookDone = page.getByText('책 학습 완료!')
  const failed = page.getByTestId('complete-chapter-error')
  await expect(next.or(bookDone).or(failed).first()).toBeVisible({ timeout: 30_000 })
  if ((await failed.count()) > 0) {
    throw new Error(`장 완료 저장 실패 안내가 떴다(재시도하지 않는다): ${(await failed.innerText()).trim()}`)
  }
  if ((await bookDone.count()) > 0) return { outcome: 'book-completed', nextByButton: false }
  const already = (await page.getByRole('status').filter({ hasText: '이미 완료됨' }).count()) > 0
  return { outcome: already ? 'already-completed' : 'completed', nextByButton: true }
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

test.describe.configure({ mode: 'serial' })

test.describe('B01-J02 읽기 → 장 완료 → 저장 → 재진입 · 계정 경계', () => {
  test('학습자 A 장 2개 완료 · 새로고침/재로그인 재조회 · 학습자 B 경계', async ({ browser, baseURL }) => {
    const origin = baseURL ?? 'http://localhost:3000'
    const evidence = new Evidence('j02', { baseURL: origin, writeCaps: WRITE_CAP, chaptersToComplete: CHAPTERS_TO_COMPLETE })
    const contexts: BrowserContext[] = []
    const watches: WriteWatch[] = []
    let status: 'PASS' | 'FAIL' = 'FAIL'
    try {
      // ── 1. 학습자 A 실제 로그인(상태 파일 재사용) ──
      const stateA = await ensureLearnerState(browser, 'A')
      const ctxA = await browser.newContext({ storageState: stateA })
      contexts.push(ctxA)
      const page = await ctxA.newPage()
      const watchA = watchWrites(page, origin)
      watches.push(watchA)
      await page.goto('/my/books', { waitUntil: 'domcontentloaded' })
      await expect(page).not.toHaveURL(/\/login/)
      await evidence.step(page, 'login-a-shelf')

      // ── 2. 자료 선택 — 책장 첫 카드(이미 담은 발행 도서). 비어 있으면 상한 밖(enroll)이라 기본은 멈춘다 ──
      let before: ShelfCard | null = await readShelfCard(page)
      if (!before) {
        if (process.env.B01_J02_ALLOW_ENROLL !== '1') {
          throw new Error('학습자 A 의 책장이 비어 있다 — 도서를 담으면 texts +장 수 쓰기라 J02 상한 밖. 사전에 도서 1권을 담거나 B01_J02_ALLOW_ENROLL=1 로 명시 허용 뒤 다시 실행')
        }
        await page.goto('/library/books', { waitUntil: 'domcontentloaded' })
        const firstBook = page.locator('main').locator('a[href^="/library/books/"]').first()
        await expect(firstBook, '발행 도서 목록이 비어 있다').toBeVisible({ timeout: 45_000 })
        await firstBook.click()
        await page.waitForURL(/\/library\/books\/[^/?]+/)
        await evidence.step(page, 'library-book-detail-before-enroll')
        await page.getByRole('button', { name: '내 학습에 추가', exact: true }).click()
        await page.waitForURL(/\/text\/[^/?]+/, { timeout: 60_000 })
        await evidence.step(page, 'enrolled-first-chapter', { note: 'B01_J02_ALLOW_ENROLL=1 — enroll_library_book RPC 로 texts 가 장 수만큼 생겼다(J02 상한 밖, SQL 로 확인)' })
        await page.goto('/my/books', { waitUntil: 'domcontentloaded' })
        before = await readShelfCard(page)
        if (!before) throw new Error('도서를 담았는데 책장에 카드가 없다')
      }
      const { bookId } = before
      await evidence.step(page, 'shelf-before', { shelf: before })

      // ── 3. 장 1 열기(이어 읽기 대상) ──
      await page.locator(`a[href="/my/books/${bookId}"]`).click()
      await page.waitForURL(/\/text\/[^/?]+/, { timeout: 60_000 })
      const textId1 = textIdFromUrl(page.url())
      const header1 = await readReaderHeader(page)
      const listBefore = await readChapterList(page)
      await evidence.step(page, 'chapter-1-open', { textId: textId1, header: header1, chapters: listBefore })

      // ── 4. 장 1 완료 ──
      const done1 = await completeCurrentChapter(page)
      const completedTextIds: string[] = done1.outcome === 'completed' ? [textId1] : []
      await evidence.step(page, 'chapter-1-complete', { textId: textId1, outcome: done1.outcome })

      // ── 5. 장 2 열기 · 완료(도서가 한 장뿐이거나 책 완료면 기록만) ──
      let textId2: string | null = null
      let done2: { outcome: CompleteOutcome } | null = null
      if (done1.nextByButton) {
        await page.getByRole('button', { name: '다음 장', exact: true }).click()
        await page.waitForURL((u) => /^\/text\/[^/?]+/.test(u.pathname) && textIdFromUrl(u.toString()) !== textId1, { timeout: 60_000 })
        textId2 = textIdFromUrl(page.url())
        const header2 = await readReaderHeader(page)
        await evidence.step(page, 'chapter-2-open', { textId: textId2, header: header2 })
        done2 = await completeCurrentChapter(page)
        if (done2.outcome === 'completed') completedTextIds.push(textId2)
        await evidence.step(page, 'chapter-2-complete', { textId: textId2, outcome: done2.outcome })
      } else {
        await evidence.step(page, 'chapter-2-skipped', { reason: done1.outcome === 'book-completed' ? '장 1 완료로 책이 끝났다' : '다음 장 버튼이 없다' })
      }
      expect(completedTextIds.length, '이번 실행에서 새로 완료한 장이 하나도 없다 — 이미 완료된 도서로는 저장을 증명하지 못한다').toBeGreaterThan(0)
      const expectedDone = header1.done + completedTextIds.length

      // ── 6. 새로고침 — 헤더 ✓K 와 「완료됨」 상태 ──
      await page.reload({ waitUntil: 'domcontentloaded' })
      const headerAfter = await readReaderHeader(page)
      await expect(page.getByRole('status').filter({ hasText: '완료됨' })).toBeVisible()
      expect(headerAfter.done, '새로고침 뒤 헤더 완료 수가 저장한 수와 다르다').toBe(expectedDone)
      expect(headerAfter.total).toBe(header1.total)
      const listAfter = await readChapterList(page)
      expect(listAfter.filter((r) => r.status === '완료').length, '목차의 완료 장 수가 헤더와 다르다').toBe(expectedDone)
      for (const id of completedTextIds) {
        expect(listAfter.find((r) => r.textId === id)?.status, `완료한 장 ${id} 이 목차에서 완료가 아니다`).toBe('완료')
      }
      await evidence.step(page, 'reload-header', { header: headerAfter, chapters: listAfter })

      // ── 7. 책장 — N/M장 완료 · % 가 헤더와 같은 완료 정의 ──
      await page.goto('/my/books', { waitUntil: 'domcontentloaded' })
      const shelfAfter = await readShelfCard(page, bookId)
      expect(shelfAfter, '책장에서 그 도서 카드를 다시 찾지 못했다').not.toBeNull()
      expect(shelfAfter!.completed, '책장 완료 장 수가 헤더와 다르다').toBe(expectedDone)
      expect(shelfAfter!.total).toBe(header1.total)
      expect(shelfAfter!.percent).toBe(Math.round((expectedDone / header1.total) * 100))
      await evidence.step(page, 'shelf-after', { shelf: shelfAfter })

      // ── 8. 「이어 읽기」 대상 — resume 규칙(읽던 장 → 시작 전 → 첫 장)과 같은 장 ──
      const expected = expectedResume(listAfter)
      await page.locator(`a[href="/my/books/${bookId}"]`).click()
      await page.waitForURL(/\/text\/[^/?]+/, { timeout: 60_000 })
      const resumeTextId = textIdFromUrl(page.url())
      const resumeHeader = await readReaderHeader(page)
      expect(resumeTextId, '이어 읽기 대상이 목차 상태로 계산한 장과 다르다').toBe(expected?.textId)
      expect(resumeHeader.done).toBe(expectedDone)
      await evidence.step(page, 'resume-target', { resumeTextId, expectedChapterIdx: expected?.chapterIdx ?? null, header: resumeHeader })

      // ── 9. 재로그인(새 컨텍스트 · 실제 /login) 뒤 같은 책장 값 · 같은 이어 읽기 대상 ──
      const ctxRelogin = await browser.newContext()
      contexts.push(ctxRelogin)
      const relogin = await ctxRelogin.newPage()
      const watchRelogin = watchWrites(relogin, origin)
      watches.push(watchRelogin)
      await loginLearner(relogin, learnerCredentials('A'))
      await relogin.goto('/my/books', { waitUntil: 'domcontentloaded' })
      const shelfRelogin = await readShelfCard(relogin, bookId)
      expect(shelfRelogin?.completed, '재로그인 뒤 책장 완료 수가 다르다').toBe(expectedDone)
      expect(shelfRelogin?.percent).toBe(shelfAfter!.percent)
      await relogin.locator(`a[href="/my/books/${bookId}"]`).click()
      await relogin.waitForURL(/\/text\/[^/?]+/, { timeout: 60_000 })
      const reloginTextId = textIdFromUrl(relogin.url())
      expect(reloginTextId, '재로그인 뒤 이어 읽기 대상이 다르다').toBe(resumeTextId)
      await evidence.step(relogin, 'relogin-reentry', { shelf: shelfRelogin, resumeTextId: reloginTextId })

      // ── 10. 학습자 A 세션으로 읽은 RLS 범위 행 — 완료한 장의 texts 가 completed/100 ──
      const completedRows = await countAsViewer(
        page,
        'texts',
        `id=in.(${completedTextIds.join(',')})&status=eq.completed&progress_percent=eq.100`,
      )
      expect(completedRows, 'texts.status=completed·progress_percent=100 행 수가 완료한 장 수와 다르다').toBe(completedTextIds.length)
      await evidence.step(null, 'viewer-count-a', { completedTextIds, completedRows })

      // ── 11. 학습자 B — 같은 도서에서 A 의 진척이 보이지 않는다(등록 CTA 만 · 이어 읽기 없음 · 책장에 없음) ──
      const stateB = await ensureLearnerState(browser, 'B')
      const ctxB = await browser.newContext({ storageState: stateB })
      contexts.push(ctxB)
      const pageB = await ctxB.newPage()
      const watchB = watchWrites(pageB, origin)
      watches.push(watchB)
      await pageB.goto(`/library/books/${bookId}`, { waitUntil: 'domcontentloaded' })
      await expect(pageB).not.toHaveURL(/\/login/)
      await expect(pageB.getByRole('button', { name: '내 학습에 추가', exact: true })).toBeVisible({ timeout: 45_000 })
      await expect(pageB.getByRole('link', { name: '이어 읽기' })).toHaveCount(0)
      await expect(pageB.getByTestId('resume-unavailable')).toHaveCount(0)
      await evidence.step(pageB, 'learner-b-book-detail', { bookId })
      await pageB.goto('/my/books', { waitUntil: 'domcontentloaded' })
      await pageB.locator('main').first().waitFor({ state: 'visible', timeout: 30_000 })
      await expect(pageB.locator(`a[href="/my/books/${bookId}"]`)).toHaveCount(0)
      const bSeesCompleted = await countAsViewer(pageB, 'texts', `id=in.(${completedTextIds.join(',')})`)
      expect(bSeesCompleted, '학습자 B 세션으로 A 의 texts 행이 읽힌다 — 계정 경계 위반').toBe(0)
      await evidence.step(pageB, 'learner-b-shelf', { bookId, bSeesCompletedTexts: bSeesCompleted })

      // ── 12. 브라우저가 관찰한 쓰기 — 상한 대조(서버 쪽 쓰기는 SQL 정본) ──
      const aWrites = [...watchA.writes, ...watchRelogin.writes]
      const observed = {
        learnerA: summarizeWrites(aWrites),
        learnerB: summarizeWrites(watchB.writes),
        serverActionCalls: aWrites.filter((w) => w.kind === 'server-action').length,
      }
      expect(watchA.count('reading_sessions', 'POST') + watchRelogin.count('reading_sessions', 'POST')).toBeLessThanOrEqual(WRITE_CAP.reading_sessions)
      expect(watchA.count('texts', 'PATCH') + watchRelogin.count('texts', 'PATCH')).toBeLessThanOrEqual(WRITE_CAP.texts_update)
      expect(watchB.writes.filter((w) => w.kind !== 'auth').length, '학습자 B 의 조회 중 쓰기가 있었다').toBe(0)
      evidence.summarize({
        bookId,
        completedTextIds,
        expectedDone,
        resumeTextId,
        observedWrites: observed,
        note: '장 완료·읽기 세션·자동 단어 추출은 서버에서 쓴다 — 행 수 정본은 Team Lead SQL before/after',
      })
      status = 'PASS'
    } finally {
      for (const w of watches) w.stop()
      evidence.finish(status)
      for (const ctx of contexts) await ctx.close().catch(() => {})
    }
  })
})
