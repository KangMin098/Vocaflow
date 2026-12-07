// apps/web/tests/e2e/course-support.ipad.spec.ts
// Opt-in development account only. Retains real UI attempts/enrollment; no DB fixtures,
// deletes, storage seeding, answer-key requests, or browser execution during authoring.
import { readFileSync } from 'node:fs'
import { expect as baseExpect, test, type Locator, type Page } from '@playwright/test'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.setTimeout(900_000)
const expect = baseExpect.configure({ timeout: 60_000 })

const CASES = {
  chromium: { course: 'reading-2-study-method-v1', vocabulary: 1, structure: 1, practices: ['practice-vocabulary'], vocabularyPractice: 0, structurePractice: 1, transfer: 3 },
  'ipad-webkit-landscape': { course: 'reading-4-ecological-succession-v1', vocabulary: 1, structure: 1, practices: ['practice-structure'], vocabularyPractice: 1, structurePractice: 0, transfer: 1 },
  'ipad-webkit-portrait': { course: 'reading-5-controlled-failure-v1', vocabulary: 1, structure: 0, practices: ['practice-vocabulary', 'practice-structure'], vocabularyPractice: 1, structurePractice: 0, transfer: 5 },
} as const
const visible = (locator: Locator) => locator.isVisible().catch(() => false)
const courseRegion = (page: Page) => page.locator('section[aria-labelledby="course-today-title"]')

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

test('Unit support resumes by server receipt and keeps assisted transfer feedback', async ({ page: firstPage, context }, testInfo) => {
  const accountFile = process.env.KIDS_QA_ACCOUNT_FILE
  test.skip(!accountFile, 'Requires the explicitly supplied private development account JSON')
  const scenario = CASES[testInfo.project.name as keyof typeof CASES]
  test.skip(!scenario, 'No course-support scenario assigned to this project')
  const account = JSON.parse(readFileSync(accountFile!, 'utf8').replace(/^\uFEFF/, '')) as { email?: string; password?: string }
  test.skip(!account.email || !account.password, 'Development account JSON must contain email and password')
  test.setTimeout(900_000)
  let page = firstPage
  page.setDefaultTimeout(30_000)
  page.setDefaultNavigationTimeout(90_000)
  await page.goto('/login?next=%2Fhub')
  await page.locator('input[type=email]').fill(account.email!)
  await page.locator('input[type=password]').fill(account.password!)
  await page.locator('button[type=submit]').click()
  await page.waitForURL('**/hub')
  await page.goto('/hub')
  const course = courseRegion(page)
  await test.step('Select the assigned development course', async () => {
    await course.getByRole('combobox', { name: '과정 선택', exact: true }).selectOption(scenario.course)
    await course.getByRole('button', { name: '선택 저장', exact: true }).click()
    await expect(course).toHaveAttribute('data-course-id', scenario.course)
  })
  await test.step('Finish remaining original course steps', async () => { await finishOriginalSteps(page) })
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
})
