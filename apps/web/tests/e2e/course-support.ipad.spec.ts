// apps/web/tests/e2e/course-support.ipad.spec.ts
// Opt-in development account only. Retains real UI attempts/enrollment; no DB fixtures,
// deletes, storage seeding, answer-key requests, or browser execution during authoring.
import { readFileSync } from 'node:fs'
import { devices, expect as baseExpect, test, type Locator, type Page } from '@playwright/test'
import { loginFresh } from './utils/fresh-account'

const phone = process.env.COURSE_SUPPORT_PHONE === '1'
const fresh = process.env.COURSE_SUPPORT_FRESH === '1'
test.use({ ...(phone ? devices['Pixel 7'] : {}), trace: 'off', video: 'off', screenshot: 'off' })
test.setTimeout(900_000)
const expect = baseExpect.configure({ timeout: 60_000 })

const CASES = {
  chromium: { course: 'reading-2-study-method-v1', vocabulary: 1, structure: 1, practices: ['practice-vocabulary'], vocabularyPractice: 0, structurePractice: 1, transfer: 3 },
  'ipad-webkit-landscape': { course: 'reading-4-ecological-succession-v1', vocabulary: 1, structure: 1, practices: ['practice-structure'], vocabularyPractice: 1, structurePractice: 0, transfer: 1 },
  'ipad-webkit-portrait': { course: 'reading-5-controlled-failure-v1', vocabulary: 1, structure: 0, practices: ['practice-vocabulary', 'practice-structure'], vocabularyPractice: 1, structurePractice: 0, transfer: 5 },
} as const
const visible = (locator: Locator) => locator.isVisible().catch(() => false)
const courseRegion = (page: Page) => page.locator('section[aria-labelledby="course-today-title"]')
interface ProgressFacts { completed: number; total: number; units: number; totalUnits: number; skipped: number }

async function todayFacts(page: Page, courseId: string): Promise<ProgressFacts> {
  const summary = page.getByTestId('course-today-progress')
  await expect(summary).toBeVisible()
  await expect(summary).toHaveAttribute('data-course-id', courseId)
  const text = (await summary.innerText()).replace(/\s+/g, ' ')
  const values = text.match(/마친 걸음 (\d+)\/(\d+) · 마친 유닛 (\d+)\/(\d+) · 건너뜀 (\d+)/)
  expect(values, 'Today must expose actual navigation counts, not an unavailable/empty fallback').not.toBeNull()
  const [completed, total, units, totalUnits, skipped] = values!.slice(1).map(Number)
  expect(total).toBeGreaterThan(0); expect(totalUnits).toBeGreaterThan(0)
  await expect(summary).toHaveAttribute('data-completed-steps', String(completed))
  await expect(summary).toHaveAttribute('data-total-steps', String(total))
  await expect(summary).toHaveAttribute('data-completed-units', String(units))
  return { completed, total, units, totalUnits, skipped }
}

/** Only reads real rendered projections; no attempt or enrollment is manufactured here. */
async function compareProgress(page: Page, courseId: string, phase: string, expected?: ProgressFacts, assistedCauses?: readonly string[]) {
  await page.goto('/hub')
  const facts = await todayFacts(page, courseId)
  if (expected) expect(facts, 'Read-only browsing and assisted support must not change course completion').toEqual(expected)
  for (const [route, variant] of [['/curriculum', 'map'], ['/dashboard', 'growth']] as const) {
    await page.goto(route)
    const surface = page.getByTestId('course-progress-surface')
    await expect(surface).toHaveAttribute('data-course-id', courseId)
    await expect(surface).toHaveAttribute('data-completed-steps', String(facts.completed))
    await expect(surface).toHaveAttribute('data-total-steps', String(facts.total))
    await expect(surface).toHaveAttribute('data-completed-units', String(facts.units))
    await expect(surface.getByTestId('course-progress')).toHaveAttribute('data-variant', variant)
    const totals = surface.getByTestId('course-progress-totals')
    await expect(totals.locator('div').filter({ has: page.locator('dt', { hasText: '완료한 유닛' }) }).locator('dd')).toHaveText(new RegExp(`^${facts.units}\\s*/\\s*${facts.totalUnits}$`))
    await expect(totals.locator('div').filter({ has: page.locator('dt', { hasText: '완료한 걸음' }) }).locator('dd')).toHaveText(new RegExp(`^${facts.completed}\\s*/\\s*${facts.total}$`))
    await expect(totals.locator('div').filter({ has: page.locator('dt', { hasText: '건너뛴 걸음' }) }).locator('dd')).toHaveText(String(facts.skipped))
    const nodes = surface.getByTestId('course-unit-node')
    await expect(nodes).toHaveCount(facts.totalUnits)
    let completed = 0, skipped = 0, stepCount = 0
    for (let index = 0; index < facts.totalUnits; index += 1) {
      await nodes.nth(index).click()
      await expect(nodes.nth(index)).toHaveAttribute('aria-pressed', 'true')
      const detail = surface.getByTestId('course-unit-detail')
      await expect(detail).toBeVisible()
      const steps = detail.getByRole('list', { name: '유닛의 걸음' }).locator('li[data-step-state]')
      completed += await detail.locator('li[data-step-state="completed"]').count()
      skipped += await detail.locator('li[data-step-state="skipped"]').count()
      stepCount += await steps.count()
      if (assistedCauses) {
        const check = detail.getByTestId('course-check-evidence')
        await expect(check).toContainText('1문항 중 0문항 정답')
        await expect(check).toContainText('1개 응답 저장')
        await check.getByText('문항별 기록 보기', { exact: true }).click()
        await expect(check.getByText('다시 확인할 응답', { exact: true })).toBeVisible()
        const assisted = check.getByTestId('course-assisted-evidence')
        await expect(assisted).toContainText('도움 뒤 새 글의 이번 문항을 맞혔어요.')
        await expect(assisted).toContainText('도움받은 수행은 독립 점검과 구분해요.')
        await expect(assisted).toContainText(`확인한 어려움 · ${assistedCauses.join(' · ')}`)
      }
    }
    expect({ completed, skipped, total: stepCount }, `${phase}: ${route} unit path must agree with its totals`).toEqual({ completed: facts.completed, skipped: facts.skipped, total: facts.total })
    if (assistedCauses && variant === 'growth') {
      const causes = surface.getByRole('region', { name: '원인 확인 기록' })
      for (const cause of assistedCauses) await expect(causes).toContainText(`${cause} · 1개 유닛에서 확인`)
      await expect(causes).not.toContainText('여러 유닛에서 반복')
    }
    await expect(surface).toContainText('전체 숙달이나 점수 상승을 뜻하지 않아요.')
    await assertNoOverflow(page)
  }
  const returnLink = page.getByTestId('course-progress-surface').getByRole('link', { name: /오늘에서 (이어하기|과정 고르기)/ })
  await returnLink.click()
  await expect(page).toHaveURL(/\/hub$/)
  expect(await todayFacts(page, courseId)).toEqual(facts)
  return facts
}

async function assertNoOverflow(page: Page) {
  const size = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
  expect(size.content).toBeLessThanOrEqual(size.viewport + 1)
}

async function finishOriginalSteps(page: Page) {
  const course = courseRegion(page)
  const start = course.getByRole('button', { name: /^(과정 걸음 시작|걸음 이어하기)$/ })
  const finished = course.getByText('이 과정의 걸음을 모두 지나왔어요. 다른 과정이나 자유 학습을 고를 수 있어요.', { exact: true })
  for (let step = 0; step < 12; step += 1) {
    await expect(start.or(finished).first()).toBeVisible()
    if (await visible(finished)) return
    await start.click()
    for (let item = 0; item < 30; item += 1) {
      const player = course.getByTestId('dcp-item-start')
      await expect(player).toBeVisible()
      const radios = player.getByRole('radio')
      const insert = player.getByRole('button', { name: /번째 위치에 삽입/ })
      // Deliberately wrong original checkpoint: the prepared choice checks use the
      // last option; insertion checks use position zero. Other steps are synthetic too.
      if (await radios.count()) await radios.last().click()
      else if (await insert.count()) await insert.first().click()
      await player.getByRole('button', { name: '제출', exact: true }).click()
      const finishFeedback = course.getByRole('button', { name: '마치기', exact: true })
      await expect(finishFeedback).toBeVisible({ timeout: 60_000 })
      await expect(course.getByTestId('dcp-outcome-unknown')).toHaveCount(0)
      await finishFeedback.click()
      const endStep = course.getByRole('button', { name: '걸음 마치기', exact: true })
      const next = course.getByRole('button', { name: '다음 문항으로', exact: true })
      await expect(endStep.or(next)).toBeVisible()
      if (await visible(endStep)) {
        await endStep.click()
        await expect(course.getByRole('button', { name: '여기까지 저장하고 쉬기', exact: true })).toHaveCount(0)
        await page.reload()
        break
      }
      await next.click()
      if (item === 29) throw new Error('Original course exceeded the bounded item budget')
    }
  }
  await expect(finished, 'Original course exceeded the bounded step budget').toBeVisible()
}

async function openSupport(page: Page, courseId: string) {
  const course = courseRegion(page)
  await expect(course).toHaveAttribute('data-course-id', courseId)
  const support = course.getByTestId('course-unit-check')
  await expect(support).toHaveCount(1)
  await expect(support.getByTestId('support-start'), 'The retained original checkpoint must be wrong; an already-correct receipt is not replaced').toBeVisible({ timeout: 60_000 })
  await support.getByTestId('support-start').click()
  await expect(support).toContainText('도움받은 수행')
  return support
}

async function inspectMini(support: Locator) {
  const first = support.getByTestId('support-mini-part-0')
  const second = support.getByTestId('support-mini-part-1')
  await first.click()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  const mini = support.getByRole('region', { name: '문법 미니 학습' })
  const initial = await mini.getByRole('status').innerText()
  await second.click()
  await expect(first).toHaveAttribute('aria-pressed', 'false')
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await expect(mini.getByRole('status')).not.toHaveText(initial)
  await expect(mini).toContainText('채점하지 않아요')
}

for (const phoneCase of phone ? Object.keys(CASES) : [null]) test(`A5 representative unit keeps support receipts and Today map Growth counts aligned${phoneCase ? ` phone-${phoneCase}` : ''}`, async ({ page: firstPage, context }, testInfo) => {
  const accountFile = process.env.KIDS_QA_ACCOUNT_FILE
  test.skip(!fresh && !accountFile, 'Requires the explicitly supplied private development account JSON or opt-in fresh signup')
  const scenario = CASES[(phoneCase ?? testInfo.project.name) as keyof typeof CASES]
  test.skip(!scenario, 'No course-support scenario assigned to this project')
  const account = fresh ? null : JSON.parse(readFileSync(accountFile!, 'utf8').replace(/^\uFEFF/, '')) as { email?: string; password?: string }
  test.skip(!fresh && (!account?.email || !account.password), 'Development account JSON must contain email and password')
  test.setTimeout(900_000)
  let page = firstPage
  page.setDefaultTimeout(30_000)
  page.setDefaultNavigationTimeout(90_000)
  if (fresh) await loginFresh(page, 'course-a5')
  else {
    await page.goto('/login?next=%2Fhub')
    await page.locator('input[type=email]').fill(account!.email!)
    await page.locator('input[type=password]').fill(account!.password!)
    await page.locator('button[type=submit]').click()
    await page.waitForURL('**/hub')
  }
  await page.goto('/hub')
  const course = courseRegion(page)
  await test.step('Select the assigned development course', async () => {
    await course.getByRole('combobox', { name: '과정 선택', exact: true }).selectOption(scenario.course)
    await course.getByRole('button', { name: '선택 저장', exact: true }).click()
    await expect(course).toHaveAttribute('data-course-id', scenario.course)
  })
  const before = await test.step('Compare retained Today map and Growth navigation before continuing', async () => compareProgress(page, scenario.course, 'before'))
  await test.step('Finish remaining original course steps', async () => { await finishOriginalSteps(page) })
  const finished = await todayFacts(page, scenario.course)
  expect(finished.completed, 'Skipped steps are holes and cannot satisfy representative unit completion').toBe(finished.total)
  expect(finished.units).toBe(finished.totalUnits)
  expect(finished.skipped).toBe(0)
  let support = await openSupport(page, scenario.course)
  let stage = await support.getByTestId('support-stage').getAttribute('data-stage')
  const initialStage = stage
  const expectedStages: string[] = ['vocabulary', 'structure', ...scenario.practices, 'transfer', 'complete']
  let previousIndex = expectedStages.indexOf(stage ?? '')
  expect(previousIndex, 'Retained probes do not match this project matrix; do not overwrite prior attempts').toBeGreaterThanOrEqual(0)
  if (stage === 'complete') testInfo.annotations.push({ type: 'PERSISTED_ONLY', description: 'Existing complete receipt verified; no fresh support flow claimed' })
  else if (stage !== 'vocabulary') testInfo.annotations.push({ type: 'RESUMED', description: `Existing ${stage} receipt path resumed; earlier probes not repeated` })
  let reopened = false

  for (let turn = 0; turn < 8 && stage !== 'complete'; turn += 1) {
    if (stage === 'structure' && !reopened) {
      // Close the actual tab: no sessionStorage transfer, state copying or hidden API.
      await page.close()
      page = await context.newPage()
      page.setDefaultTimeout(30_000)
      page.setDefaultNavigationTimeout(90_000)
      await page.goto('/hub')
      support = await openSupport(page, scenario.course)
      await expect(support.getByTestId('support-stage')).toHaveAttribute('data-stage', 'structure')
      reopened = true
    }
    await assertNoOverflow(page)
    if (stage === 'structure') await support.screenshot({ path: testInfo.outputPath('assisted-structure.png') })
    if (stage === 'transfer') {
      const player = support.getByTestId('dcp-item-start')
      await expect(player).toBeVisible()
      await player.getByRole('radio').nth(scenario.transfer - 1).click()
      await player.getByRole('button', { name: '제출', exact: true }).click()
      const finish = support.getByRole('button', { name: '마치기', exact: true })
      await expect(finish).toBeVisible({ timeout: 60_000 })
      await expect(support.getByTestId('support-stage')).toHaveAttribute('data-stage', 'transfer')
      await expect(support.getByTestId('support-complete')).toHaveCount(0)
      await finish.click()
      await support.getByTestId('support-next').click()
    } else {
      if (stage === 'practice-structure') {
        await inspectMini(support)
        await support.screenshot({ path: testInfo.outputPath('assisted-practice-structure.png') })
      }
      if (stage === 'practice-vocabulary') await expect(support.getByRole('region', { name: '문법 미니 학습' })).toHaveCount(0)
      const choice = stage === 'vocabulary' ? scenario.vocabulary : stage === 'structure' ? scenario.structure : stage === 'practice-vocabulary' ? scenario.vocabularyPractice : scenario.structurePractice
      await support.getByTestId(`support-choice-${choice}`).click()
      await support.getByTestId('support-submit').click()
      await expect(support.getByTestId('support-next')).toBeVisible({ timeout: 60_000 })
      await expect(support.getByTestId('support-stage')).toHaveAttribute('data-stage', stage!)
      await support.getByTestId('support-next').click()
    }
    const nextStage = expectedStages[previousIndex + 1]
    await expect(support.getByTestId('support-stage')).toHaveAttribute('data-stage', nextStage)
    previousIndex += 1
    stage = nextStage
  }
  await expect(support.getByTestId('support-complete')).toBeVisible()
  if (initialStage !== 'complete') await expect(support.getByTestId('support-complete')).toContainText('새 글의 이번 문항은 맞혔어요.')
  if (initialStage === 'vocabulary' || initialStage === 'structure') expect(reopened, 'Fresh probe flow must survive closing its actual tab').toBe(true)
  // Explicit screenshots are restricted to the authenticated course region.
  await support.screenshot({ path: testInfo.outputPath('assisted-course-complete.png') })
  await page.reload()
  support = await openSupport(page, scenario.course)
  await expect(support.getByTestId('support-stage')).toHaveAttribute('data-stage', 'complete')
  await expect(support.getByTestId('support-complete')).toBeVisible()
  await expect(support).toContainText('독립 숙달이나 점수 상승으로 세지 않아요')
  await assertNoOverflow(page)
  await test.step('Reopen a real tab and verify persisted support completion', async () => {
    await page.close()
    page = await context.newPage()
    page.setDefaultTimeout(30_000); page.setDefaultNavigationTimeout(90_000)
    await page.goto('/hub')
    support = await openSupport(page, scenario.course)
    await expect(support.getByTestId('support-stage')).toHaveAttribute('data-stage', 'complete')
    await expect(support.getByTestId('support-complete')).toBeVisible()
  })
  const causes = scenario.practices.map(practice => practice === 'practice-vocabulary' ? '낱말' : '구조')
  const after = await test.step('Compare completed course and actual assisted evidence across Today map and Growth', async () => compareProgress(page, scenario.course, 'after', finished, causes))
  await testInfo.attach('a5-connection-observations', { contentType: 'application/json', body: JSON.stringify({
    scope: 'SYNTHETIC_DEVELOPMENT_ACCOUNT_UI', project: testInfo.project.name, course: scenario.course, viewport: page.viewportSize(), phoneEmulation: phone,
    before, after, initialSupportStage: initialStage,
    originalCourse: before.completed === before.total ? 'PERSISTED_ONLY' : 'REMAINING_STEPS_COMPLETED',
    support: initialStage === 'complete' ? 'PERSISTED_ONLY' : initialStage === 'vocabulary' ? 'FRESH_SUPPORT' : 'RESUMED_SUPPORT',
    newTabResume: 'VERIFIED', progressSurfaces: ['/hub', '/curriculum', '/dashboard'],
    excluded: ['physical-device', ...(phone ? [] : ['phone']), 'guardian-live-link', 'general-under-14-signup', 'learning-effect', 'full-vocabulary-listening-course-chain'],
  }, null, 2) })
})
