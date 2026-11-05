// apps/web/tests/e2e/scriptquiz-evidence.dev.spec.ts
// T-0193 — 채점 뒤 근거 문장 짚기. 개발 서버 + 실제 QA 로그인(storageState) 전용 — CI 대상 아님.
// 데모 세션(서버 샘플 채점 · DB 없음). ⚠️ 마지막 문항 뒤 결과로 넘기지 않는다 — 넘기면 점수가 기록된다.
import { expect, test, type Page } from '@playwright/test'

if (process.env.T0195_BOOK_UI_APPROVED === '1') {
  test.use({ trace: 'off', video: 'off', screenshot: 'off' })
}

const STATE = process.env.QA_STORAGE_STATE

const MIN = 44

// Pinned from the existing book-QA compiled client/server action manifests at main b0d69708b.
// The mount-time recommendation is planned and blocked; only the single grade action may pass.
const RECOMMENDATION_ACTION_ID = 'f9b1748099fd6f7d7ef8806c52801d5e9199bc92'
const GRADE_ACTION_ID = 'd082e61e6f42dbde9ab3dcd7dfc25f9022aa2c54'

type BookUiPhase =
  | 'PRIVACY_GUARD' | 'CONTEXT_SETUP' | 'ROUTE_GUARD' | 'LOGIN_NAVIGATION' | 'LOGIN_FIELDS'
  | 'BOOK_SUBMIT' | 'BOOK_URL_WAIT' | 'BOOK_RESPONSE_WAIT' | 'BOOK_HTTP_STATUS' | 'BOOK_BODY_READ'
  | 'BOOK_LEAK_PREDICATE' | 'BOOK_SCREEN_READY' | 'QUIZ_START' | 'GRADE_DISPATCH' | 'GRADE_WAIT_RESPONSE'
  | 'GRADE_CHECK_HTTP' | 'GRADE_WAIT_FEEDBACK' | 'NEXT_QUESTION' | 'FINAL_GUARDS'

type SafeErrorName = 'ERROR' | 'TYPE_ERROR' | 'TIMEOUT_ERROR' | 'ABORT_ERROR' | 'REDIRECT_BODY_ERROR' | 'OTHER'
type SafeErrorCategory = 'GENERIC' | 'TYPE' | 'TIMEOUT' | 'ABORT' | 'REDIRECT_BODY_UNAVAILABLE' | 'OTHER'
type SafeRequestType = 'DOCUMENT' | 'FETCH' | 'XHR' | 'OTHER' | 'UNKNOWN'
type SafeResponseType = 'RSC_FLIGHT' | 'HTML' | 'OTHER' | 'UNKNOWN'

function classifySafeError(error: unknown): { name: SafeErrorName; category: SafeErrorCategory } {
  const name = error instanceof Error ? error.name : ''
  const message = error instanceof Error ? error.message : ''
  if (name === 'Error' && message === 'Response body is unavailable for redirect responses') {
    return { name: 'REDIRECT_BODY_ERROR', category: 'REDIRECT_BODY_UNAVAILABLE' }
  }
  switch (name) {
    case 'Error': return { name: 'ERROR', category: 'GENERIC' }
    case 'TypeError': return { name: 'TYPE_ERROR', category: 'TYPE' }
    case 'TimeoutError': return { name: 'TIMEOUT_ERROR', category: 'TIMEOUT' }
    case 'AbortError': return { name: 'ABORT_ERROR', category: 'ABORT' }
    default: return { name: 'OTHER', category: 'OTHER' }
  }
}

function classifySafeRequestType(resourceType: string): SafeRequestType {
  if (resourceType === 'document') return 'DOCUMENT'
  if (resourceType === 'fetch') return 'FETCH'
  if (resourceType === 'xhr') return 'XHR'
  if (
    resourceType === 'script' ||
    resourceType === 'stylesheet' ||
    resourceType === 'image' ||
    resourceType === 'font' ||
    resourceType === 'media' ||
    resourceType === 'manifest' ||
    resourceType === 'other'
  ) return 'OTHER'
  return 'UNKNOWN'
}

function classifySafeResponseType(contentType: string | undefined): SafeResponseType {
  const mediaType = contentType?.split(';', 1)[0]?.trim().toLowerCase()
  if (mediaType === 'text/x-component') return 'RSC_FLIGHT'
  if (mediaType === 'text/html') return 'HTML'
  return mediaType ? 'OTHER' : 'UNKNOWN'
}

test('book UI failure diagnostics keep only closed error and transport categories', () => {
  const privateValue = 'https://example.invalid/path?token=private-token&book=private-id&body=private-answer'
  const namedError = (name: string) => {
    const error = new Error(privateValue)
    error.name = name
    return error
  }
  const genericError = classifySafeError(new Error(privateValue))
  const typedError = classifySafeError(new TypeError(privateValue))
  const timeoutError = classifySafeError(namedError('TimeoutError'))
  const abortError = classifySafeError(namedError('AbortError'))
  const redirectError = classifySafeError(new Error('Response body is unavailable for redirect responses'))
  const redirectWithSuffix = classifySafeError(new Error(`Response body is unavailable for redirect responses ${privateValue}`))
  const unknownError = classifySafeError(namedError(privateValue))
  const nonError = classifySafeError({ name: 'TimeoutError', message: privateValue })
  const safeRequestType = classifySafeRequestType('fetch')
  const unknownRequestType = classifySafeRequestType(privateValue)
  const safeResponseType = classifySafeResponseType('text/x-component; boundary=private')
  const htmlResponseType = classifySafeResponseType('text/html; charset=utf-8')
  const unknownResponseType = classifySafeResponseType(privateValue)
  const unknownContentType = classifySafeResponseType(undefined)
  const safeJson = JSON.stringify({
    phase: 'BOOK_BODY_READ',
    genericError,
    typedError,
    timeoutError,
    abortError,
    redirectError,
    redirectWithSuffix,
    unknownError,
    nonError,
    requestType: safeRequestType,
    unknownRequestType,
    responseType: safeResponseType,
    htmlResponseType,
    unknownResponseType,
    unknownContentType,
    requestFailed: true,
    bodyReadFailed: true,
  })

  expect(genericError.name === 'ERROR' && genericError.category === 'GENERIC').toBe(true)
  expect(typedError.name === 'TYPE_ERROR' && typedError.category === 'TYPE').toBe(true)
  expect(timeoutError.name === 'TIMEOUT_ERROR' && timeoutError.category === 'TIMEOUT').toBe(true)
  expect(abortError.name === 'ABORT_ERROR' && abortError.category === 'ABORT').toBe(true)
  expect(redirectError.name === 'REDIRECT_BODY_ERROR' && redirectError.category === 'REDIRECT_BODY_UNAVAILABLE').toBe(true)
  expect(redirectWithSuffix.name === 'ERROR' && redirectWithSuffix.category === 'GENERIC').toBe(true)
  expect(unknownError.name === 'OTHER' && nonError.name === 'OTHER').toBe(true)
  expect(!safeJson.includes(privateValue)).toBe(true)
  expect(!safeJson.includes('private-token') && !safeJson.includes('private-id') && !safeJson.includes('private-answer')).toBe(true)
  expect(safeRequestType === 'FETCH' && unknownRequestType === 'UNKNOWN').toBe(true)
  expect(safeResponseType === 'RSC_FLIGHT' && htmlResponseType === 'HTML').toBe(true)
  expect(unknownResponseType === 'OTHER' && unknownContentType === 'UNKNOWN').toBe(true)
})

async function startDemo(page: Page) {
  await page.goto('/scriptquiz/play')
  await page.getByRole('button', { name: /시작/ }).first().click()
  await expect(page.getByText('01 / 05')).toBeVisible()
}

async function answerWithKey(page: Page, key: string) {
  await page.keyboard.press(key)
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: /맞혔어요|아쉬워요/ })).toBeVisible()
  // 판정 상자의 등장 애니메이션(스케일)이 끝난 뒤에 잰다 — 도중에는 크기가 작게 읽힌다
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
}

for (const width of [1280, 1440]) {
  test.describe(`${width}px`, () => {
    test.skip(!STATE, 'QA_STORAGE_STATE required only for existing demo sample cases')
    test.use({ storageState: STATE })
    test.use({ viewport: { width, height: 1000 } })

    test('채점 전 근거 비노출 → 답 → 피커(근거 숨김) → Tab·Enter 선택 → 등록 근거 대조 · Enter 로 다음', async ({ page }) => {
      await startDemo(page)
      await expect(page.getByTestId('evidence-picker')).toHaveCount(0)
      await expect(page.getByText('스크립트 근거')).toHaveCount(0)
      await answerWithKey(page, '1')
      const picker = page.getByTestId('evidence-picker')
      await expect(picker).toBeVisible()
      await expect(page.getByText('스크립트 근거')).toHaveCount(0)
      const options = picker.locator('[data-evidence-option]')
      await expect(options).toHaveCount(4)
      for (let i = 0; i < 4; i++) expect((await options.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(MIN)
      // 피커 중 Enter 는 다음으로 넘기지 않는다
      await options.nth(0).focus()
      const ring = await options.nth(0).evaluate((el) => getComputedStyle(el).outlineStyle)
      expect(ring).not.toBe('none')
      await page.keyboard.press('Enter')
      await expect(page.getByText('01 / 05')).toBeVisible()
      await expect(picker.getByRole('status')).toContainText(/등록된 근거/)
      await expect(picker.getByText('등록된 근거', { exact: true })).toHaveCount(1)
      await expect(page.getByText('스크립트 근거')).toBeVisible()
      await expect(options.nth(0)).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByText('02 / 05')).toBeVisible()
      await expect(page.getByTestId('evidence-picker')).toHaveCount(0)
    })

    test('숫자 키로 근거 선택 · 건너뛰기 · 본문에 없는 근거(q5)는 피커 없이 근거만', async ({ page }) => {
      await startDemo(page)
      await answerWithKey(page, '1')
      await page.keyboard.press('3')
      await expect(page.getByTestId('evidence-picker').getByRole('status')).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(page.getByText('02 / 05')).toBeVisible()
      await answerWithKey(page, '1')
      const skip = page.getByRole('button', { name: /근거 보기\(건너뛰기\)/ })
      expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(MIN)
      await skip.click()
      await expect(page.getByTestId('evidence-picker').getByRole('status')).toContainText('표시된 문장이 등록된 근거예요')
      // 건너뛰기 버튼이 사라져도 포커스는 등록 근거 문장으로 — body 로 떨어지지 않는다
      await expect(page.getByTestId('evidence-picker').locator('[data-evidence-option]:focus')).toContainText('등록된 근거')
      for (const n of ['03', '04', '05']) {
        await page.keyboard.press('Enter')
        await expect(page.getByText(`${n} / 05`)).toBeVisible()
        if (n === '05') break
        await answerWithKey(page, '1')
        if (await page.getByTestId('evidence-picker').count()) await page.keyboard.press('1')
      }
      await answerWithKey(page, '1')
      await expect(page.getByTestId('evidence-picker')).toHaveCount(0)
      await expect(page.getByText('스크립트 근거')).toBeVisible()
    })

    test('잘못된·부분 범위(R03)는 데모·절삭 장 대신 「확인할 수 없어요」', async ({ page }) => {
      const B = '00000000-0000-4000-8000-000000000001'
      for (const q of [`book=${B}`, `book=${B}&ch=bad`, `book=${B}&ch=1junk`, `book=${B}&ch=1.5`]) {
        await page.goto(`/scriptquiz/play?${q}`)
        await expect(page.getByRole('heading', { name: '어느 글의 퀴즈인지 확인할 수 없어요' })).toBeVisible()
        await expect(page.getByText('The Great Gatsby')).toHaveCount(0)
      }
    })

    test('범위를 주었는데 문항이 없으면 데모 대신 빈 상태', async ({ page }) => {
      await page.goto('/scriptquiz/play?text=00000000-0000-4000-8000-000000000000')
      await expect(page.getByRole('heading', { name: '이 글에는 아직 퀴즈가 없어요' })).toBeVisible()
      await expect(page.getByText('The Great Gatsby')).toHaveCount(0)
      const back = page.getByRole('link', { name: '읽던 곳으로' })
      expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(MIN)
    })
  })
}

test.describe('book chapter quiz live UI one-question acceptance', () => {
  test.describe.configure({ retries: 0 })
  const email = process.env.VFC_STORY_DEV_LEARNER_A_EMAIL
  const password = process.env.VFC_STORY_DEV_LEARNER_A_PASSWORD
  const userId = process.env.VFC_STORY_DEV_LEARNER_A_USER_ID
  const bookId = process.env.T0195_BOOK_ID
  if (process.env.T0195_BOOK_UI_APPROVED !== '1' || !email || !password || !userId || !bookId) {
    test.skip(true, 'Requires a fresh exact approval and private QA inputs; no stored session is reused')
  }
  test.use({
    storageState: { cookies: [], origins: [] },
    viewport: { width: 1280, height: 900 },
  })

  test('fresh login -> book RSC -> one server grade -> feedback -> next question; stop before completion', async ({ page }) => {
    test.setTimeout(240_000)
    let phase: BookUiPhase = 'PRIVACY_GUARD'
    let phaseStartedAt = performance.now()
    const phaseDurationsMs: Partial<Record<BookUiPhase, number>> = {}
    const setPhase = (next: BookUiPhase) => {
      phaseDurationsMs[phase] = Math.max(0, Math.round(performance.now() - phaseStartedAt))
      phase = next
      phaseStartedAt = performance.now()
    }
    const observed = {
      passwordGrant: 0,
      authUserGets: 0,
      profileStatusGets: 0,
      profileFullGets: 0,
      authPreflights: 0,
      profilePreflights: 0,
      nextActionPosts: 0,
      recommendationActionPostsBlocked: 0,
      analyticsBlocked: 0,
      externalAssetsBlocked: 0,
      unexpectedExternalBlocked: 0,
      unexpectedAppRequestsBlocked: 0,
      scoreWritesBlocked: 0,
      otherWritesBlocked: 0,
      unexpectedSupabaseBlocked: 0,
    }
    let gradeWindow = false
    let unexpectedRequestLatched = false
    let gradeResponseObserved = false
    let gradeHttpStatus: number | null = null
    const bookRscEvidence = {
      submitStarted: false,
      submitCompleted: false,
      bookUrlObserved: false,
      responseObserved: false,
      httpStatus: null as number | null,
      httpStatusOk: null as boolean | null,
      requestType: 'UNKNOWN' as SafeRequestType,
      responseType: 'UNKNOWN' as SafeResponseType,
      requestFailed: null as boolean | null,
      bodyRead: false,
      bodyReadFailed: false,
      bodyReadErrorName: 'NOT_OBSERVED' as SafeErrorName | 'NOT_OBSERVED',
      bodyReadErrorCategory: 'NOT_OBSERVED' as SafeErrorCategory | 'NOT_OBSERVED',
      leakPredicateCompleted: false,
      answerFieldsLeaked: null as boolean | null,
      screenReady: false,
    }
    const emitSafeResult = (failure: { name: SafeErrorName; category: SafeErrorCategory } | null = null) => {
      const snapshot = {
        phase,
        phaseDurationsMs: {
          ...phaseDurationsMs,
          [phase]: Math.max(0, Math.round(performance.now() - phaseStartedAt)),
        },
        bookRsc: { ...bookRscEvidence },
        counters: { ...observed },
        gradeResponseObserved,
        gradeHttpStatus,
        unexpectedRequestLatched,
        failure,
      }
      console.log(`T0195_BOOK_UI_SAFE_RESULT ${JSON.stringify(snapshot)}`)
    }
    try {
    if (process.env.PLAYWRIGHT_NO_COPY_PROMPT !== '1') throw new Error('NO_COPY_PROMPT_REQUIRED')
    setPhase('CONTEXT_SETUP')
    const qaEmail = email!
    const qaPassword = password!
    const qaUserId = userId!
    const target = '/scriptquiz/play?book=' + encodeURIComponent(bookId!) + '&ch=1'
    const base = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000'
    const appOrigin = new URL(base).origin
    const supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin
    const exactQaUserFilter = `eq.${qaUserId}`
    page.setDefaultTimeout(120_000)
    page.setDefaultNavigationTimeout(120_000)
    setPhase('ROUTE_GUARD')
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const method = request.method().toUpperCase()
      const headers = request.headers()
      if (unexpectedRequestLatched) return route.abort()
      if (url.origin !== appOrigin && url.origin !== supabaseOrigin) {
        const expectedExternalAsset = ['GET', 'HEAD'].includes(method)
          && ['font', 'stylesheet', 'image', 'media'].includes(request.resourceType())
        if (expectedExternalAsset) observed.externalAssetsBlocked++
        else {
          observed.unexpectedExternalBlocked++
          if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) observed.otherWritesBlocked++
          unexpectedRequestLatched = true
        }
        return route.abort()
      }

      if (url.origin === supabaseOrigin) {
        if (method === 'OPTIONS') {
          const requested = headers['access-control-request-method']?.toUpperCase()
          if (url.pathname === '/auth/v1/token' && requested === 'POST' && observed.authPreflights === 0) {
            observed.authPreflights++
            return route.continue()
          }
          if (url.pathname === '/auth/v1/user' && requested === 'GET' && observed.authPreflights < 3) {
            observed.authPreflights++
            return route.continue()
          }
          const profileSelect = url.searchParams.get('select')
          const profileUserFilter = url.searchParams.get('user_id')
          if (url.pathname === '/rest/v1/user_profiles'
            && requested === 'GET'
            && profileUserFilter === exactQaUserFilter
            && (profileSelect === 'status' || profileSelect === '*')
            && observed.profilePreflights < 3) {
            observed.profilePreflights++
            return route.continue()
          }
          observed.unexpectedSupabaseBlocked++
          unexpectedRequestLatched = true
          return route.abort()
        }
        if (method === 'POST' && url.pathname === '/auth/v1/token' && url.search === '?grant_type=password' && observed.passwordGrant === 0) {
          observed.passwordGrant++
          return route.continue()
        }
        if (method === 'GET' && url.pathname === '/auth/v1/user' && observed.authUserGets < 2) {
          observed.authUserGets++
          return route.continue()
        }
        if (method === 'GET' && url.pathname === '/rest/v1/user_profiles') {
          const select = url.searchParams.get('select')
          const userFilter = url.searchParams.get('user_id')
          if (select === 'status' && userFilter === exactQaUserFilter && observed.profileStatusGets === 0) {
            observed.profileStatusGets++
            return route.continue()
          }
          if (select === '*' && userFilter === exactQaUserFilter && observed.profileFullGets < 2) {
            observed.profileFullGets++
            return route.continue()
          }
        }
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
          if (/\/(?:scores|rpc\/[^/]*score[^/]*)$/i.test(url.pathname)) observed.scoreWritesBlocked++
          else observed.otherWritesBlocked++
        } else {
          observed.unexpectedSupabaseBlocked++
        }
        unexpectedRequestLatched = true
        return route.abort()
      }

      if (method === 'POST' && url.pathname.startsWith('/api/analytics')) {
        observed.analyticsBlocked++
        return route.abort()
      }
      if (method === 'POST' && headers['next-action']) {
        const isBookChapter = url.pathname === '/scriptquiz/play'
          && url.searchParams.get('book') === bookId
          && url.searchParams.get('ch') === '1'
        if (headers['next-action'] === RECOMMENDATION_ACTION_ID && isBookChapter) {
          observed.recommendationActionPostsBlocked++
          return route.abort()
        }
        if (headers['next-action'] === GRADE_ACTION_ID && gradeWindow && isBookChapter && observed.nextActionPosts === 0) {
          observed.nextActionPosts++
          return route.continue()
        }
        observed.otherWritesBlocked++
        unexpectedRequestLatched = true
        return route.abort()
      }
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        if (url.pathname.includes('/scores')) observed.scoreWritesBlocked++
        else observed.otherWritesBlocked++
        unexpectedRequestLatched = true
        return route.abort()
      }
      if (['GET', 'HEAD'].includes(method)) {
        const expectedAppRead = url.pathname === '/login'
          || url.pathname === '/scriptquiz/play'
          || url.pathname.startsWith('/_next/')
          || url.pathname.startsWith('/fonts/')
          || url.pathname === '/favicon.ico'
        if (!expectedAppRead) {
          observed.unexpectedAppRequestsBlocked++
          unexpectedRequestLatched = true
          return route.abort()
        }
      }
      if (method === 'OPTIONS') {
        observed.unexpectedAppRequestsBlocked++
        unexpectedRequestLatched = true
        return route.abort()
      }
      return route.continue()
    })
    page.on('requestfailed', (request) => {
      try {
        const url = new URL(request.url())
        if (url.origin === appOrigin
          && url.pathname === '/scriptquiz/play'
          && url.searchParams.get('book') === bookId
          && url.searchParams.get('ch') === '1') {
          bookRscEvidence.requestFailed = true
        }
      } catch {
        // URLs and event errors are intentionally not retained in the safe result.
      }
    })

    setPhase('LOGIN_NAVIGATION')
    await page.goto('/login?next=' + encodeURIComponent(target))
    setPhase('LOGIN_FIELDS')
    await page.locator('input[type="email"]').fill(qaEmail)
    await page.locator('input[type="password"]').fill(qaPassword)
    setPhase('BOOK_SUBMIT')
    const bookResponseOutcome = page.waitForResponse((response) => {
      const url = new URL(response.url())
      return url.origin === appOrigin && url.pathname === '/scriptquiz/play'
    }, { timeout: 120_000 }).then((response) => {
      bookRscEvidence.responseObserved = true
      bookRscEvidence.httpStatus = response.status()
      return { response }
    }, () => ({ response: null }))
    bookRscEvidence.submitStarted = true
    await page.locator('form button[type="submit"]').click()
    bookRscEvidence.submitCompleted = true
    setPhase('BOOK_URL_WAIT')
    await page.waitForURL((url) => url.pathname === '/scriptquiz/play' && url.searchParams.get('book') === bookId && url.searchParams.get('ch') === '1', { timeout: 120_000 })
    bookRscEvidence.bookUrlObserved = true
    setPhase('BOOK_RESPONSE_WAIT')
    const { response: bookResponse } = await bookResponseOutcome
    if (!bookResponse) throw new Error('BOOK_RESPONSE_NOT_OBSERVED')
    setPhase('BOOK_HTTP_STATUS')
    bookRscEvidence.httpStatusOk = bookRscEvidence.httpStatus === 200
    expect(bookRscEvidence.httpStatusOk).toBe(true)
    setPhase('BOOK_BODY_READ')
    const bookRequest = bookResponse.request()
    bookRscEvidence.requestType = classifySafeRequestType(bookRequest.resourceType())
    bookRscEvidence.responseType = classifySafeResponseType(bookResponse.headers()['content-type'])
    let rscHtml: string
    try {
      rscHtml = await bookResponse.text()
      bookRscEvidence.bodyRead = true
    } catch (error) {
      bookRscEvidence.bodyReadFailed = true
      const safeError = classifySafeError(error)
      bookRscEvidence.bodyReadErrorName = safeError.name
      bookRscEvidence.bodyReadErrorCategory = safeError.category
      throw new Error('BOOK_BODY_READ_FAILED')
    }
    setPhase('BOOK_LEAK_PREDICATE')
    bookRscEvidence.answerFieldsLeaked = /(?:correctIndex|correct_index|sourceSnippet|source_snippet|answer_key)/i.test(rscHtml)
    bookRscEvidence.leakPredicateCompleted = true
    expect(bookRscEvidence.answerFieldsLeaked).toBe(false)

    const startButton = page.getByRole('button', { name: '\uC2DC\uC791' }).first()
    setPhase('BOOK_SCREEN_READY')
    await expect(startButton).toBeVisible()
    bookRscEvidence.screenReady = true
    setPhase('QUIZ_START')
    await startButton.click()
    await expect(page.getByText('01 / 05')).toBeVisible()
    const questionHeading = page.locator('h2.font-english').first()
    await expect(questionHeading).toBeVisible()
    const questionTextPresent = await questionHeading.evaluate((el) => Boolean(el.textContent?.trim()))
    expect(questionTextPresent).toBe(true)
    const options = page.locator('ul button')
    await expect(options.first()).toBeVisible()
    const firstChoiceText = options.first().locator('span.font-english').first()
    await expect(firstChoiceText).toBeVisible()
    const firstChoiceTextPresent = await firstChoiceText.evaluate((el) => Boolean(el.textContent?.trim()))
    expect(firstChoiceTextPresent).toBe(true)
    const box = await options.first().boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
    await page.keyboard.press('Tab')
    await options.first().focus()
    const firstChoiceFocused = await options.first().evaluate((el) => el === document.activeElement)
    expect(firstChoiceFocused).toBe(true)
    const firstChoiceFocusVisible = await options.first().evaluate((el) => getComputedStyle(el).outlineStyle !== 'none')
    expect(firstChoiceFocusVisible).toBe(true)

    setPhase('GRADE_DISPATCH')
    const gradeResponsePromise = page.waitForResponse((response) => {
      const request = response.request()
      const url = new URL(response.url())
      return request.method() === 'POST'
        && request.headers()['next-action'] === GRADE_ACTION_ID
        && url.origin === appOrigin
        && url.pathname === '/scriptquiz/play'
        && url.searchParams.get('book') === bookId
        && url.searchParams.get('ch') === '1'
    }, { timeout: 120_000 })
    gradeWindow = true
    const responseOutcome = gradeResponsePromise.then((response) => ({ response }), () => ({ response: null }))
    const dispatchPromise = page.keyboard.press('Enter').then(() => { setPhase('GRADE_WAIT_RESPONSE') })
    const [, outcome] = await Promise.all([dispatchPromise, responseOutcome])
    if (!outcome.response) throw new Error('GRADE_RESPONSE_NOT_OBSERVED')
    const gradeResponse = outcome.response
    gradeWindow = false
    setPhase('GRADE_CHECK_HTTP')
    gradeResponseObserved = true
    gradeHttpStatus = gradeResponse.status()
    expect(gradeResponse.status()).toBe(200)
    expect(observed.passwordGrant).toBe(1)
    expect(observed.profileStatusGets).toBe(1)
    expect(observed.nextActionPosts).toBe(1)
    setPhase('GRADE_WAIT_FEEDBACK')
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: /맞혔어요|아쉬워요/ })).toBeVisible()
    const registeredSnippetCount = await page.locator('p.font-english.italic').count()
    if (registeredSnippetCount > 0) await expect(page.locator('p.font-english.italic').first()).toBeVisible()

    setPhase('NEXT_QUESTION')
    await page.keyboard.press('Enter')
    await expect(page.getByText('02 / 05')).toBeVisible()
    setPhase('FINAL_GUARDS')
    expect(observed.nextActionPosts).toBe(1)
    expect(observed.scoreWritesBlocked).toBe(0)
    expect(observed.unexpectedSupabaseBlocked).toBe(0)
    expect(observed.unexpectedExternalBlocked).toBe(0)
    expect(observed.unexpectedAppRequestsBlocked).toBe(0)
    expect(observed.otherWritesBlocked).toBe(0)
    expect(unexpectedRequestLatched).toBe(false)
    // book+chapter only intentionally leaves the own-evidence picker and original-text return NOT_RUN.
    await expect(page.getByTestId('evidence-picker')).toHaveCount(0)
    emitSafeResult()
    test.info().annotations.push(
      { type: 'auth-user-gets', description: String(observed.authUserGets) },
      { type: 'profile-reads-status-full', description: `${observed.profileStatusGets}+${observed.profileFullGets}` },
      { type: 'browser-preflights', description: `${observed.authPreflights}+${observed.profilePreflights}` },
      { type: 'grade-response-observed', description: String(gradeResponseObserved) },
      { type: 'grade-http-status', description: String(gradeHttpStatus) },
      { type: 'analytics-blocked', description: String(observed.analyticsBlocked) },
      { type: 'external-assets-blocked', description: String(observed.externalAssetsBlocked) },
      { type: 'unexpected-external-blocked', description: String(observed.unexpectedExternalBlocked) },
      { type: 'unexpected-app-requests-blocked', description: String(observed.unexpectedAppRequestsBlocked) },
      { type: 'registered-snippet', description: registeredSnippetCount > 0 ? 'VISIBLE' : 'NOT_RUN_ABSENT' },
      { type: 'recommendation-action-posts-blocked', description: String(observed.recommendationActionPostsBlocked) },
      { type: 'other-writes-blocked', description: String(observed.otherWritesBlocked) },
      { type: 'scores-blocked', description: String(observed.scoreWritesBlocked) },
      { type: 'unexpected-supabase-blocked', description: String(observed.unexpectedSupabaseBlocked) },
    )
    } catch (error) {
      emitSafeResult(classifySafeError(error))
      test.info().annotations.push(
        { type: 'closed-phase', description: phase },
        { type: 'grade-response-observed', description: String(gradeResponseObserved) },
        { type: 'grade-http-status', description: gradeHttpStatus === null ? 'NOT_OBSERVED' : String(gradeHttpStatus) },
        { type: 'password-grants', description: String(observed.passwordGrant) },
        { type: 'auth-user-gets', description: String(observed.authUserGets) },
        { type: 'profile-status-gets', description: String(observed.profileStatusGets) },
        { type: 'profile-full-gets', description: String(observed.profileFullGets) },
        { type: 'auth-preflights', description: String(observed.authPreflights) },
        { type: 'profile-preflights', description: String(observed.profilePreflights) },
        { type: 'grade-action-posts-allowed', description: String(observed.nextActionPosts) },
        { type: 'recommendation-action-posts-blocked', description: String(observed.recommendationActionPostsBlocked) },
        { type: 'analytics-blocked', description: String(observed.analyticsBlocked) },
        { type: 'external-assets-blocked', description: String(observed.externalAssetsBlocked) },
        { type: 'other-writes-blocked', description: String(observed.otherWritesBlocked) },
        { type: 'score-writes-blocked', description: String(observed.scoreWritesBlocked) },
        { type: 'unexpected-supabase-blocked', description: String(observed.unexpectedSupabaseBlocked) },
        { type: 'unexpected-app-requests-blocked', description: String(observed.unexpectedAppRequestsBlocked) },
        { type: 'unexpected-external-blocked', description: String(observed.unexpectedExternalBlocked) },
        { type: 'unexpected-request-latched', description: String(unexpectedRequestLatched) },
      )
      throw new Error(`T0195_BOOK_UI_${phase}_FAILED`)
    }
  })
})
