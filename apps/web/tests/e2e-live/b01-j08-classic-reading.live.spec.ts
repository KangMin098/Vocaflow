// apps/web/tests/e2e-live/b01-j08-classic-reading.live.spec.ts
// B01-J08 고전 작품 실환경 수용 러너 — 고정 도서 1권(Pride and Prejudice · library_books ac506006-… · 61장 · 2026-11-12 사용자 승인,
// 범위 store/display/transmit/derive, 조건: 학습자 화면에 Project Gutenberg 이름·머리말·라이선스 문구 노출 금지).
//   학습자 A 실제 로그인 → 도서 상세 → (책장에 없으면) 이 도서만 「내 학습에 추가」 → 장 1개 완료 → 새로고침 뒤 완료 유지 ·
//   이어 읽기가 다음 장 → 학습자 B 로 같은 도서를 열어 A 의 진척이 보이지 않음(계정 경계).
//   읽기 화면·도서 상세의 보이는 글에 Gutenberg 문구가 없는지 확인한다(있으면 권리 조건 FAIL).
//
// 승인된 1회 실행 전용: B01_LIVE_RUN=1 그리고 B01_J08_RUN=1 이 아니면 skip. 재시도 0.
// 쓰기는 컨텍스트 라우트 가드(guardWrites)로 상한에 닿으면 보내지 않는다 — 서버 쪽 쓰기(장 완료 server action 안의 texts 갱신 ·
//   읽기 세션 · 자동 단어 추출)는 막지 못하므로 행 수 정본은 Team Lead SQL before/after 다.
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { guardWrites, isAnalyticsEvent, type WriteCapGuard, type WriteCapRule } from './b01-live-support'
import {
  Evidence,
  LIVE_SKIP_REASON,
  completeCurrentChapter,
  countAsViewer,
  ensureLearnerState,
  expectedResume,
  liveRunEnabled,
  readChapterList,
  readReaderHeader,
  readShelfCard,
  summarizeWrites,
  textIdFromUrl,
  watchWrites,
  type WriteWatch,
} from './utils/live-run'

const J08_ENABLED = liveRunEnabled() && process.env.B01_J08_RUN === '1'
if (!J08_ENABLED) test.skip(true, `${LIVE_SKIP_REASON} + B01_J08_RUN=1`)

/** 승인된 J08 작품 — Pride and Prejudice(61장). 다른 도서는 담지 않는다. */
// 2026-11-13: Pride and Prejudice 가 계보 불일치로 비공개(Cycle 8 승인)된 뒤 대체 고전으로 재검증할 수 있게 env 로 바꿀 수 있다
// (J08_BOOK_ID · J08_CHAPTERS — 공개·copyright_safe_in_kr·source_fetched_at 있는 도서만). 기본값은 원래 승인 도서.
const BOOK_ID = process.env.J08_BOOK_ID ?? 'ac506006-6147-4d23-8dba-72698eb7e9ae'
const EXPECTED_CHAPTERS = Number(process.env.J08_CHAPTERS ?? 61)

/** 학습자에게 보이면 안 되는 출처 문구(대소문자 무시). */
const FORBIDDEN_RIGHTS_TEXT = [/project gutenberg/i, /gutenberg\.org/i, /start of the project/i, /\*\*\* end of/i] as const

const ANALYTICS_CAP = { A: 24, B: 6 } as const
const WRITE_CAP = {
  reading_sessions_post: 20,
  texts_patch: 4,
  vocabularies: 150,
  enroll_library_book_rpc: 1,
} as const

const restPath = (url: string): string => new URL(url).pathname
const isWrite = (method: string): boolean => method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS'

/** 학습자 A — J02 와 같은 대상 + enroll RPC(POST /rest/v1/rpc/enroll_library_book, lib/library/enroll.ts enrollBook) 1회. */
function learnerARules(): WriteCapRule[] {
  return [
    { name: 'analytics_event', cap: ANALYTICS_CAP.A, match: (m, u) => isAnalyticsEvent(m, u) },
    { name: 'reading_sessions_post', cap: WRITE_CAP.reading_sessions_post, match: (m, u) => m === 'POST' && restPath(u) === '/rest/v1/reading_sessions' },
    { name: 'texts_patch', cap: WRITE_CAP.texts_patch, match: (m, u) => m === 'PATCH' && restPath(u) === '/rest/v1/texts' },
    { name: 'vocabularies', cap: WRITE_CAP.vocabularies, match: (m, u) => isWrite(m) && restPath(u) === '/rest/v1/vocabularies' },
    {
      name: 'enroll_library_book_rpc',
      cap: WRITE_CAP.enroll_library_book_rpc,
      match: (m, u) => m === 'POST' && restPath(u) === '/rest/v1/rpc/enroll_library_book',
    },
  ]
}

/** 학습자 B — 분석 이벤트 ≤6 외의 모든 쓰기(REST·RPC·서버 액션) 0. 인증(토큰 갱신)은 쓰기 대상이 아니다. */
function learnerBRules(): WriteCapRule[] {
  return [
    { name: 'analytics_event', cap: ANALYTICS_CAP.B, match: (m, u) => isAnalyticsEvent(m, u) },
    { name: 'rest_or_rpc_write', cap: 0, match: (m, u) => isWrite(m) && restPath(u).startsWith('/rest/v1/') },
    { name: 'server_action', cap: 0, match: (m, _u, h) => m === 'POST' && Boolean(h['next-action']) },
  ]
}

interface RightsCheck {
  surface: string
  url: string
  hits: string[]
}

/** 보이는 글(body innerText)에 금지 문구가 있는지 — 결과를 증거로 남기고 돌려준다. */
async function checkRightsText(page: Page, surface: string, evidence: Evidence, log: RightsCheck[]): Promise<RightsCheck> {
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 30_000 })
  const text = await page.locator('body').innerText()
  const hits = FORBIDDEN_RIGHTS_TEXT.filter((re) => re.test(text)).map((re) => re.source)
  const check: RightsCheck = { surface, url: page.url(), hits }
  log.push(check)
  await evidence.step(page, `rights-${surface}`, { ...check, verdict: hits.length === 0 ? 'PASS' : 'RIGHTS_CONDITION_FAIL' })
  expect(hits, `권리 조건 FAIL — ${surface} 에 Gutenberg 문구가 보인다`).toEqual([])
  return check
}

test.describe.configure({ mode: 'serial' })

test.describe('B01-J08 고전 작품(Pride and Prejudice) 읽기 → 장 완료 → 재진입 · 계정 경계 · 출처 문구', () => {
  test('학습자 A 이 도서만 담아 장 1개 완료 · 새로고침 재조회 · 학습자 B 경계', async ({ browser, baseURL }) => {
    const origin = baseURL ?? 'http://localhost:3000'
    const evidence = new Evidence('j08', {
      baseURL: origin,
      bookId: BOOK_ID,
      expectedChapters: EXPECTED_CHAPTERS,
      analyticsCap: ANALYTICS_CAP,
      writeCaps: WRITE_CAP,
      approval: '2026-11-12 사용자 승인 — store/display/transmit/derive, Gutenberg 이름·머리말·라이선스 노출 금지',
    })
    const contexts: BrowserContext[] = []
    const watches: WriteWatch[] = []
    const rights: RightsCheck[] = []
    let guardA: WriteCapGuard | null = null
    let guardB: WriteCapGuard | null = null
    let status: 'PASS' | 'FAIL' = 'FAIL'
    try {
      // ── 1. 학습자 A — 가드를 먼저 건 컨텍스트 ──
      const stateA = await ensureLearnerState(browser, 'A')
      const ctxA = await browser.newContext({ storageState: stateA })
      contexts.push(ctxA)
      guardA = await guardWrites(ctxA, learnerARules())
      const page = await ctxA.newPage()
      const watchA = watchWrites(page, origin)
      watches.push(watchA)

      // ── 2. 도서 상세 — 책장에 있으면 이어 읽기 장으로 넘어간다(enroll 생략) ──
      await page.goto(`/library/books/${BOOK_ID}`, { waitUntil: 'domcontentloaded' })
      await expect(page).not.toHaveURL(/\/login/)
      let enrolled = false
      if (/^\/text\//.test(new URL(page.url()).pathname)) {
        await evidence.step(page, 'already-on-shelf', { bookId: BOOK_ID, note: '상세가 이어 읽기 장으로 보냈다 — enroll 생략' })
      } else {
        const reader = page.locator('article[aria-label$="본문 reader"]').first()
        await expect(reader, '도서 상세 reader 가 보이지 않는다').toBeVisible({ timeout: 45_000 })
        await checkRightsText(page, 'book-detail-a', evidence, rights)
        const enrollButton = page.getByRole('button', { name: '내 학습에 추가', exact: true })
        await expect(enrollButton, '「내 학습에 추가」가 없다').toBeVisible()
        await enrollButton.click()
        await page.waitForURL(/\/text\/[^/?]+/, { timeout: 60_000 })
        enrolled = true
        await evidence.step(page, 'enrolled', { bookId: BOOK_ID, note: `enroll_library_book RPC 1회 — texts +${EXPECTED_CHAPTERS}(서버 RPC 안, SQL 로 확인)` })
      }

      // ── 3. 현재 장(이어 읽기 대상) ──
      const textId1 = textIdFromUrl(page.url())
      const header1 = await readReaderHeader(page)
      expect(header1.total, `도서 장 수가 기대한 ${EXPECTED_CHAPTERS}장과 다르다`).toBe(EXPECTED_CHAPTERS)
      const listBefore = await readChapterList(page)
      await evidence.step(page, 'chapter-open', { textId: textId1, header: header1, chapters: listBefore.length })
      await checkRightsText(page, 'reader-chapter', evidence, rights)

      // ── 4. 정확히 1장 완료 ──
      const done = await completeCurrentChapter(page)
      await evidence.step(page, 'chapter-complete', { textId: textId1, outcome: done.outcome })
      expect(done.outcome, '이번 실행에서 장을 새로 완료하지 못했다 — 저장을 증명하지 못한다').toBe('completed')
      const expectedDone = header1.done + 1

      // ── 5. 새로고침 — 완료 유지 ──
      await page.reload({ waitUntil: 'domcontentloaded' })
      const headerAfter = await readReaderHeader(page)
      await expect(page.getByRole('status').filter({ hasText: '완료됨' })).toBeVisible()
      expect(headerAfter.done, '새로고침 뒤 헤더 완료 수가 저장한 수와 다르다').toBe(expectedDone)
      const listAfter = await readChapterList(page)
      expect(listAfter.find((r) => r.textId === textId1)?.status, '완료한 장이 목차에서 완료가 아니다').toBe('완료')
      expect(listAfter.filter((r) => r.status === '완료').length).toBe(expectedDone)
      await evidence.step(page, 'reload-persisted', { header: headerAfter })

      // ── 6. 이어 읽기 — 도서 상세 재진입이 다음 장으로 보낸다 ──
      const expected = expectedResume(listAfter)
      const completedIdx = listAfter.find((r) => r.textId === textId1)?.chapterIdx ?? header1.chapterIdx
      expect(expected?.chapterIdx, '이어 읽기 계산 대상이 완료한 장 뒤가 아니다').toBeGreaterThan(completedIdx)
      await page.goto(`/library/books/${BOOK_ID}`, { waitUntil: 'domcontentloaded' })
      await page.waitForURL(/\/text\/[^/?]+/, { timeout: 60_000 })
      const resumeTextId = textIdFromUrl(page.url())
      const resumeHeader = await readReaderHeader(page)
      expect(resumeTextId, '이어 읽기 대상이 목차 상태로 계산한 장과 다르다').toBe(expected?.textId)
      expect(resumeHeader.done).toBe(expectedDone)
      await evidence.step(page, 'resume-next-chapter', { resumeTextId, resumeChapterIdx: resumeHeader.chapterIdx, completedIdx })
      await checkRightsText(page, 'reader-resume', evidence, rights)

      // ── 7. 책장 카드 ──
      await page.goto('/my/books', { waitUntil: 'domcontentloaded' })
      const shelf = await readShelfCard(page, BOOK_ID)
      expect(shelf, '책장에 도서 카드가 없다').not.toBeNull()
      expect(shelf!.completed).toBe(expectedDone)
      expect(shelf!.total).toBe(EXPECTED_CHAPTERS)
      await evidence.step(page, 'shelf-after', { shelf })

      // ── 8. 학습자 A 세션 RLS 행 — 완료한 장 ──
      const completedRows = await countAsViewer(page, 'texts', `id=eq.${textId1}&status=eq.completed&progress_percent=eq.100`)
      expect(completedRows).toBe(1)
      await evidence.step(null, 'viewer-count-a', { textId: textId1, completedRows })

      // ── 9. 학습자 B — 같은 도서에서 A 의 진척이 보이지 않는다 ──
      const stateB = await ensureLearnerState(browser, 'B')
      const ctxB = await browser.newContext({ storageState: stateB })
      contexts.push(ctxB)
      guardB = await guardWrites(ctxB, learnerBRules())
      const pageB = await ctxB.newPage()
      const watchB = watchWrites(pageB, origin)
      watches.push(watchB)
      await pageB.goto(`/library/books/${BOOK_ID}`, { waitUntil: 'domcontentloaded' })
      await expect(pageB).not.toHaveURL(/\/login/)
      await expect(pageB.getByRole('button', { name: '내 학습에 추가', exact: true })).toBeVisible({ timeout: 45_000 })
      await expect(pageB.getByRole('link', { name: '이어 읽기' })).toHaveCount(0)
      await expect(pageB.getByTestId('resume-unavailable')).toHaveCount(0)
      await evidence.step(pageB, 'learner-b-book-detail', { bookId: BOOK_ID })
      await checkRightsText(pageB, 'book-detail-b', evidence, rights)
      await pageB.goto('/my/books', { waitUntil: 'domcontentloaded' })
      await pageB.locator('main').first().waitFor({ state: 'visible', timeout: 30_000 })
      await expect(pageB.locator(`a[href="/my/books/${BOOK_ID}"]`)).toHaveCount(0)
      const bSees = await countAsViewer(pageB, 'texts', `id=eq.${textId1}`)
      expect(bSees, '학습자 B 세션으로 A 의 texts 행이 읽힌다 — 계정 경계 위반').toBe(0)
      await evidence.step(pageB, 'learner-b-shelf', { bSeesCompletedText: bSees })

      // ── 10. 쓰기 상한 대조 ──
      expect(Object.values(guardA.blocked).reduce((a, b) => a + b, 0), `학습자 A 쓰기가 상한에 닿아 막혔다: ${JSON.stringify(guardA.blocked)}`).toBe(0)
      expect(Object.values(guardB.blocked).reduce((a, b) => a + b, 0), `학습자 B 쓰기가 막혔다: ${JSON.stringify(guardB.blocked)}`).toBe(0)
      expect(watchB.writes.filter((w) => w.kind !== 'auth').length, '학습자 B 의 조회 중 쓰기가 있었다').toBe(0)
      evidence.summarize({
        bookId: BOOK_ID,
        enrolled,
        completedTextId: textId1,
        expectedDone,
        resumeTextId,
        rights,
        observedWrites: { learnerA: summarizeWrites(watchA.writes), learnerB: summarizeWrites(watchB.writes) },
        note: '장 완료·읽기 세션·자동 단어 추출·enroll 의 texts 행은 서버에서 쓴다 — 행 수 정본은 Team Lead SQL before/after',
      })
      status = 'PASS'
    } finally {
      for (const w of watches) w.stop()
      evidence.summarize({
        guardA: guardA ?? null,
        guardB: guardB ?? null,
        rightsVerdict: rights.length === 0 ? 'NOT_RUN' : rights.every((r) => r.hits.length === 0) ? 'PASS' : 'RIGHTS_CONDITION_FAIL',
      })
      evidence.finish(status)
      for (const ctx of contexts) await ctx.close().catch(() => {})
    }
  })
})
