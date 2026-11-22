// apps/web/tests/e2e/47-csat-session.spec.ts
import fs from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { freshAccount, type FreshAccount } from './utils/fresh-account'

const directory = 'C:/Users/Administrator/Documents/영어/수능영어기출/수능기출'
function pdf(year: string) {
  const candidates = fs.readdirSync(directory).filter(f => f.includes(year) && f.includes('영어') && f.endsWith('.pdf') && !f.includes('정답'))
  if (!candidates.length) throw new Error(`${year} 영어 문제지 없음`)
  return path.join(directory, candidates[0])
}
async function readyPaper(page: Page, year: string) {
  const input = page.getByTestId('paper-input')
  await expect(input.or(page.getByTestId('item-screen'))).toBeVisible({ timeout: 90000 })
  if (await input.count()) await input.setInputFiles(pdf(year))
  await expect(page.getByTestId('item-screen')).toBeVisible({ timeout: 90000 })
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
}
async function theme(page: Page, value: 'light' | 'dark') {
  await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), value)
  // Audit settled colors rather than a sampled frame of the shared theme transition.
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a instanceof CSSTransition && a.playState === 'running').length)).toBe(0)
}
async function activate(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).focus()
  await page.keyboard.press('Enter')
}

// 실행마다 새 합성 학습자 계정(utils/fresh-account) — 고정 계정 세션 파일에 기대지 않는다
let account: FreshAccount['storageState'] | null = null
test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000)
  account = (await freshAccount(browser, 'session')).storageState
})
test.use({ storageState: async ({}, use) => use(account ?? undefined) })
for (const width of [1280, 1440, 1728]) test(`Learning Home 실제 패턴과 추천 ${width}px`, async ({ page }, info) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width, height: 900 })
  // 2026-10-10 다시 씀: 옛 Learning Home(출제 공식 증명 · 원리 고르기)은 cbd5d134c 「기출분석공간 재설계」로 사라졌다.
  // 2026-10-13 v3 M1: 홈의 계약 = 두 메뉴 레일 + 첫 제안 하나 + 시작 행동(이어서 · 복귀 · 처음이라면).
  await page.goto('/csat')
  await expect(page.getByTestId('csat-rail')).toBeVisible()
  // v3 M1(2026-10-13) — 홈 = 내 학습 지도. 첫 제안 하나 + 언제나 있는 시작 행동(처음이라면 · 기출 탐구) · 진행 중이면 이어서 카드
  await expect(page.getByTestId('csat-home')).not.toHaveAttribute('data-suggest', 'loading', { timeout: 30000 })
  await expect(page.getByTestId('home-suggest')).toBeVisible()
  const start = page.locator('[data-testid=continue-resume], [data-testid=continue-comeback], [data-testid=continue-next], [data-testid=home-return-item], [data-testid=home-start]').first()
  await expect(start).toBeVisible()
  await noOverflow(page)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([])
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: info.outputPath('learning-home.png'), fullPage: true })
  await page.screenshot({ path: info.outputPath('first-view.png') })
  if (width === 1440) expect((await start.boundingBox())!.y).toBeLessThan(800)
  await theme(page, 'dark')
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  await page.screenshot({ path: info.outputPath('learning-home-dark.png'), fullPage: true })
})
for (const width of [1280, 1440, 1728]) test(`통합 분석 탐색과 듣기 ${width}px`, async ({ page }, info) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width, height: 900 })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  // Deterministic browser voice boundary; the real LecturePlayer and adapter still run.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(public text: string) {} } })
    const voice = { name: 'Test Korean', lang: 'ko-KR', localService: true, default: true, voiceURI: 'test' }
    let spoken = 0; let cancelled = 0; let current: SpeechSynthesisUtterance | null = null
    Object.defineProperty(window.speechSynthesis, 'getVoices', { value: () => [voice] })
    Object.defineProperty(window.speechSynthesis, 'speak', { value: (u: SpeechSynthesisUtterance) => { current = u; spoken++; u.onstart?.(new Event('start') as SpeechSynthesisEvent) } })
    Object.defineProperty(window.speechSynthesis, 'cancel', { value: () => { cancelled++; const u = current; current = null; u?.onerror?.({ error: 'canceled' } as SpeechSynthesisErrorEvent) } })
    Object.defineProperty(window, '__speechCounts', { get: () => ({ spoken, cancelled }) })
    Object.defineProperty(window, '__finishSpeech', { value: () => { const u = current; current = null; u?.onend?.(new Event('end') as SpeechSynthesisEvent) } })
  })
  await page.goto('/csat')
  await expect(page.getByTestId('csat-rail')).toBeVisible({ timeout: 90000 })
  await noOverflow(page)
  await page.screenshot({ path: info.outputPath('integrated-hub.png'), fullPage: true })
  await page.goto('/csat/dissect?set=2026-32,2026-34,2025-31')
  await readyPaper(page, '2026')
  await activate(page, '출제자의 수 예측하기')
  await page.locator('[data-sentence] button').first().click()
  await activate(page, '이 문장')
  await page.getByRole('link', { name: '학습 허브', exact: true }).click()
  await page.getByTestId('continue-resume').click() // 옛 「하던 학습 이어가기」 → 지금 홈 카드의 「이어서 하기」
  await expect(page.getByTestId('item-screen')).toHaveAttribute('data-phase', 'compare1', { timeout: 30000 }) // 홈 → 해부 이동(문제지 복원 포함)
  await activate(page, '분석 바로 읽고 듣기')
  await expect(page.getByTestId('analysis-reading')).toBeVisible()
  await page.getByRole('button', { name: '근거에서 정답으로부터 듣기' }).click()
  await expect(page.locator('[data-analysis="evidence"]')).toHaveAttribute('data-current', 'true')
  await expect(page.getByTestId('question-architecture')).toHaveAttribute('data-focus', 'evidence')
  await expect(page.locator('[data-testid=visual-source-sentence][aria-pressed=true]').first()).toBeVisible()
  await expect.poll(async () => page.evaluate(() => (window as unknown as { __speechCounts: { spoken: number } }).__speechCounts.spoken)).toBeGreaterThan(0)
  await page.getByRole('button', { name: '일시정지', exact: true }).click()
  await expect(page.getByRole('button', { name: '이어서 듣기', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '이어서 듣기', exact: true }).click()
  await page.getByRole('button', { name: '현재 설명 위치' }).click()
  await page.screenshot({ path: info.outputPath('integrated-analysis.png'), fullPage: true })
  await expect.poll(async () => {
    await page.evaluate(() => (window as unknown as { __finishSpeech: () => void }).__finishSpeech())
    return page.getByTestId('question-architecture').getAttribute('data-focus')
  }, { intervals: [100], timeout: 10000 }).toBe('distractor')
  await expect(page.locator('[data-testid=visual-source-sentence][data-reject=true][aria-pressed=true]').first()).toBeVisible()
  await page.getByRole('button', { name: '오답 변형', exact: true }).click()
  await expect(page.getByRole('button', { name: '분석 듣기', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '그 관계를 비튼 오답부터 듣기' }).click()
  await expect(page.getByTestId('question-architecture')).toHaveAttribute('data-focus', 'distractor')
  await expect(page.getByTestId('question-architecture')).toHaveAttribute('data-speaking', 'true')
  await expect(page.locator('[data-analysis="distractor"]')).toHaveAttribute('data-current', 'true')
  await page.getByRole('button', { name: '출제 의도', exact: true }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  const scrollBefore = await page.evaluate(() => window.scrollY)
  await page.getByRole('button', { name: '출제자가 확인하려는 읽기부터 듣기' }).evaluate(el => (el as HTMLButtonElement).click())
  await expect(page.locator('[data-analysis="intent"]')).toHaveAttribute('data-current', 'true')
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)
  const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(a11y.violations.map(v => v.id)).toEqual([])
  if (width === 1440) {
    await theme(page, 'dark')
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
    await page.screenshot({ path: info.outputPath('analysis-dark.png'), fullPage: true })
    await theme(page, 'light')
  }
  await noOverflow(page)
  const before = await page.evaluate(() => (window as unknown as { __speechCounts: { cancelled: number } }).__speechCounts.cancelled)
  await page.getByRole('link', { name: '다음 문항', exact: true }).click()
  await expect(page.getByTestId('analysis-reading').locator('header')).toContainText('34번')
  await expect.poll(async () => page.evaluate(() => (window as unknown as { __speechCounts: { cancelled: number } }).__speechCounts.cancelled)).toBeGreaterThan(before)
  await expect(page.getByRole('button', { name: '분석 듣기', exact: true })).toBeVisible()
  if (width === 1440) {
    await page.goto('/csat/dissect?item=2026-32#analysis-evidence')
    await expect(page.locator('#analysis-evidence')).toBeInViewport()
    expect((await page.locator('#analysis-evidence h2').boundingBox())!.y).toBeGreaterThanOrEqual(56)
    await expect(page.getByRole('button', { name: '분석 듣기', exact: true })).toBeVisible()
  }
  if (width === 1280) {
    await page.getByRole('link', { name: '학습 허브', exact: true }).click()
    await page.getByTestId('continue-resume').click() // 옛 「하던 학습 이어가기」 → 지금 홈 카드의 「이어서 하기」
    await expect(page.getByTestId('item-screen')).toHaveAttribute('data-phase', 'compare1', { timeout: 30000 })
    await expect(page.getByText('분석을 먼저 읽은 문항이에요.', { exact: false })).toBeVisible()
    await activate(page, '다음 수 예측하기')
    await page.getByRole('radio').first().check()
    await activate(page, '이 예측으로 대조하기')
    await page.getByRole('link', { name: '학습 허브', exact: true }).click()
    const predictions = await page.evaluate(() => new Promise<number>((resolve, reject) => {
      const request = indexedDB.open('vocaflow-csat', 1)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const row = db.transaction('record').objectStore('record').get('dissection-v1')
        row.onsuccess = () => { resolve(row.result.predictions.length); db.close() }
        row.onerror = () => { reject(row.error); db.close() }
      }
    }))
    expect(predictions).toBe(1)
  }
  expect(errors).toEqual([])
})
for (const width of [1280, 1440, 1728]) test(`해부 3수·설계도·공식·전이 ${width}px`, async ({ page }, info) => {
  test.setTimeout(240000)
  await page.setViewportSize({ width, height: 900 })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/csat', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('csat-home')).toBeVisible({ timeout: 90000 }) // v3 M1 — 홈 = 내 학습 지도(첫 제안 · 지도 · 내 자료)
  await noOverflow(page)
  await page.screenshot({ path: info.outputPath('home.png'), fullPage: true })
  await page.goto('/csat/dissect?set=2026-32,2026-34,2025-31', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('paper-input').or(page.getByTestId('item-screen'))).toBeVisible({ timeout: 90000 })
  await readyPaper(page, '2026')
  await expect(page.getByTestId('item-screen')).toHaveAttribute('data-phase', 'scan')
  await expect(page.locator('[data-answer="true"]')).toHaveCount(1)
  await expect(page.getByTestId('evidence-note')).toHaveCount(0)
  await expect(page.getByTestId('trap-note')).toHaveCount(0)
  await expect(page.getByTestId('intent-note')).toHaveCount(0)
  expect(await page.getByTestId('passage').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18)
  await page.screenshot({ path: info.outputPath('scan.png'), fullPage: true })
  const history: string[] = []
  for (let item = 0; item < 3; item++) {
    if (item === 2) {
      await expect(page.getByTestId('pair-comparison')).toBeVisible()
      await activate(page, '다른 지문에서 확인하기')
      await expect(page.getByTestId('paper-input').or(page.getByTestId('item-screen'))).toBeVisible({ timeout: 30000 })
      await readyPaper(page, '2025')
    }
    if (item < 2) await activate(page, '출제자의 수 예측하기')
    const sentence = page.locator('[data-sentence] button').first()
    expect((await sentence.boundingBox())!.height).toBeGreaterThanOrEqual(48)
    await sentence.focus(); await page.keyboard.press('Enter')
    await activate(page, '이 문장')
    await expect(page.getByTestId('evidence-note')).toBeVisible()
    await expect(page.getByTestId('trap-note')).toHaveCount(0)
    await expect(page.getByTestId('intent-note')).toHaveCount(0)
    if (item === 0) await page.screenshot({ path: info.outputPath('evidence.png'), fullPage: true })
    await activate(page, '다음 수 예측하기')
    await expect(page.getByRole('radio')).toHaveCount(4)
    await page.getByRole('radio').first().focus(); await page.keyboard.press('Space')
    await activate(page, '이 예측으로 대조하기')
    await expect(page.getByTestId('trap-note')).toBeVisible()
    await expect(page.getByTestId('intent-note')).toHaveCount(0)
    await activate(page, '다음 수 예측하기')
    await expect(page.getByRole('radio')).toHaveCount(3)
    await page.getByRole('radio').first().focus(); await page.keyboard.press('Space')
    await activate(page, '이 예측으로 대조하기')
    await expect(page.getByTestId('intent-note')).toBeVisible()
    history.push(await page.getByTestId('item-screen').innerText())
    await activate(page, '설계도 보기')
    await expect(page.getByTestId('blueprint').locator('dd')).toHaveCount(5)
    for (const text of await page.getByTestId('blueprint').locator('dd').allTextContents()) expect(history[item]).toContain(text)
    await noOverflow(page)
    if (item === 0) {
      await page.screenshot({ path: info.outputPath('blueprint.png'), fullPage: true })
      const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      expect(a11y.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) }))).toEqual([])
    }
    if (item < 2) {
      await activate(page, '공식 한 줄 남기기')
      if (item === 0) await page.screenshot({ path: info.outputPath('formula.png'), fullPage: true })
      await activate(page, item === 0 ? '내 기준에 담기' : '아직 모르겠음')
    } else await activate(page, '오늘의 해부 마치기')
  }
  await expect(page.getByTestId('finish')).toContainText('/9 적중')
  await page.goto('/csat/formulas')
  await expect(page.getByTestId('formula-metrics').locator('dd')).toHaveCount(3)
  await page.screenshot({ path: info.outputPath('formulas.png'), fullPage: true })
  await noOverflow(page)
  await expect(page.locator('table,[role=tab]')).toHaveCount(0)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 })
  const started = Date.now()
  await page.goto('/csat')
  // 옛 홈의 「시작」 버튼(testid start) → 지금 홈 카드의 시작 링크(cbd5d134c · 2026-10-10 다시 씀)
  // v3 M1 — 진행 중이면 이어서 카드, 아니면 3문항 해부 시작. 2026-11-14 부터 「처음이라면」(home-start)은 시작 묶음으로 가므로 해부 진입은 「기출 해부」 메뉴(data-menu=dissect)
  const entry = page.locator('[data-testid=continue-resume], [data-testid=continue-comeback], [data-testid=continue-next], [data-menu="dissect"]').first()
  await expect(entry).toBeVisible()
  await entry.click()
  await expect(page.getByTestId('item-screen')).toBeVisible({ timeout: 10000 })
  const elapsed = Date.now() - started
  await info.attach('cached-home-to-passage-ms', { body: String(elapsed), contentType: 'text/plain' })
  expect(elapsed).toBeLessThan(10000)
  await cdp.detach()
  if (width === 1280) {
    // Simulate an older failed extraction in this isolated browser's cache.
    // 지금 홈 카드의 시작 링크는 `/csat/dissect`(쿼리 없음)라 회차를 URL 에서 읽을 수 없다(Codex P1) — 화면에 떠 있는 문항의 회차를 위치 줄에서 읽는다.
    // 캐시 첫 행을 쓰면 2025 · 2026 문제지가 함께 있을 때 키 순서로 다른 회차 PDF 를 놓는다(Codex P2).
    const shown = (await page.getByRole('navigation', { name: '기출 학습 위치' }).locator('span').first().innerText()).match(/·\s*(\S+)\s+\d+번/)?.[1] ?? ''
    const year = /^\d{4}/.test(shown) ? shown.slice(0, 4) : shown
    expect(year, '위치 줄에서 회차를 못 읽었다').not.toBe('')
    await page.evaluate(async () => new Promise<string>((resolve, reject) => {
      const open = indexedDB.open('vocaflow-csat')
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('papers', 'readwrite')
        const cursor = tx.objectStore('papers').openCursor()
        let exam = ''
        cursor.onsuccess = () => {
          const row = cursor.result
          if (!row) return
          exam ||= String(row.value.exam_id ?? '')
          row.update({ ...row.value, items: row.value.items.map((i: { ok: boolean }) => ({ ...i, ok: false })) })
          row.continue()
        }
        tx.oncomplete = () => { db.close(); resolve(/^\d{4}/.test(exam) ? exam.slice(0, 4) : exam) /* 수능 회차 id = 학년도(2026 · 2014A) */ }
        tx.onabort = () => { db.close(); reject(tx.error) }
      }
    }))
    await page.reload()
    await expect(page.getByRole('button', { name: '문제지 다시 놓기' })).toBeVisible()
    await activate(page, '문제지 다시 놓기')
    await expect(page.getByTestId('paper-input')).toHaveCount(1)
    await readyPaper(page, year)
  }
  expect(errors).toEqual([])
})

test('공유 주요 라우트와 어두운 테마 회귀', async ({ page }, info) => {
  test.setTimeout(180000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  for (const route of ['/library/books', '/wordvault/browse', '/dashboard', '/text']) {
    const response = await page.goto(route)
    expect(response?.status()).toBeLessThan(400)
    await expect(page.locator('main').first()).toBeVisible()
    expect(new URL(page.url()).pathname).not.toBe('/login')
  }
  await page.goto('/csat/formulas')
  await expect(page.getByTestId('formula-metrics')).toBeVisible()
  await theme(page, 'dark')
  await page.screenshot({ path: info.outputPath('formulas-dark.png'), fullPage: true })
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  expect(errors).toEqual([])
})

test('Gate 0 채움률과 관리자 접근 경계', async ({ page }, info) => {
  test.setTimeout(120000)
  await page.goto('/admin/csat/evidence')
  // 새 합성 계정은 관리자가 아니다 — 경계(거부)를 잰다. 관리자 채움률은 CSAT_EXPECT_ADMIN_DENIED=0 + 관리자 세션일 때만
  if (process.env.CSAT_EXPECT_ADMIN_DENIED !== '0') {
    // requireAdmin redirects to /, whose signed-in landing redirects to /hub.
    await expect(page).toHaveURL(/\/hub$/)
    await expect(page.getByTestId('dissection-readiness')).toHaveCount(0)
    return
  }
  const panel = page.getByTestId('dissection-readiness')
  await expect(panel).toBeVisible({ timeout: 90000 })
  const report = await panel.evaluate(el => ({ total: Number(el.getAttribute('data-total')), ready: Number(el.getAttribute('data-ready')), fields: Object.fromEntries([...el.querySelectorAll('[data-field]')].map(n => [n.getAttribute('data-field'), Number(n.getAttribute('data-count'))])), excluded: [...el.querySelectorAll('li')].map(n => n.textContent) }))
  fs.writeFileSync(info.outputPath('gate0-data.json'), JSON.stringify(report, null, 2))
  expect(report.total).toBeGreaterThan(0)
  expect(report.ready).toBeGreaterThanOrEqual(3)
})
