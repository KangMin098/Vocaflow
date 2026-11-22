// apps/web/tests/e2e/44-csat-sources-fold.spec.ts
import AxeBuilder from '@axe-core/playwright'
import { test, expect, type Page } from '@playwright/test'

const ROUTE = '/admin/csat/sources'
const SHOTS = 'test-results-csat-learner/sources-redesign'
async function open(page: Page, suffix = '') {
  const response = await page.goto(ROUTE + suffix)
  expect(response?.status()).toBe(200)
  // 07ede105b(교재 공장 여덟 걸음) 뒤로 이 화면의 제목은 걸음 머리띠(StageFrame)의 「글감 모으기」·「글감 고르기」다.
  // 화면이 섰다는 표지는 제목 문구 대신 원문 관리 탭 목록으로 본다.
  // c8032b3b8(첫 화면 복잡도 해소) 뒤로 탭·표는 「자세히 보기」 안에 접혀 있다 — 기본 주소면 펴서 연다.
  const more = page.locator('details').filter({ has: page.locator('summary', { hasText: '자세히 보기' }) })
  if (!(await more.evaluate((el) => (el as HTMLDetailsElement).open))) await more.locator('summary').first().click()
  await expect(page.getByRole('tablist', { name: '원문 관리 보기' })).toBeVisible()
}
// 236a10f3a 뒤로 원천별 표는 지금 DB 로 다시 센다 — 커밋된 스냅샷(source-inventory-snapshot.json)의 원천 수와 다르다.
// 행 수는 화면이 스스로 말하는 「N개 원천」 줄과 맞춘다.
async function shownCount(page: Page) {
  const line = page.locator('#panel-sources [role=status]').filter({ hasText: /개 원천/ })
  const [, n] = ((await line.textContent()) ?? '').match(/(\d+)개 원천/) ?? []
  expect(Number(n)).toBeGreaterThan(0)
  return Number(n)
}
// 각 행에는 원천 이름 단추와 「검토」 단추가 함께 있다 — 상세를 여는 것은 「검토」다.
const reviewButtons = (page: Page) =>
  page.locator('#panel-sources tbody').getByRole('button', { name: /검토$/ })
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  )
}
for (const width of [1280, 1440, 1920]) {
  test(`${width}: actionable source rows above fold and responsive detail`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page)
    const rows = page.locator('#panel-sources tbody tr')
    await expect(rows).toHaveCount(await shownCount(page))
    const box = await rows.first().boundingBox()
    expect(box!.y + box!.height).toBeLessThanOrEqual(900)
    console.log(`[sources ${width}] first row bottom ${Math.round(box!.y + box!.height)}px`)
    await noOverflow(page)
    await page.screenshot({ path: `${SHOTS}/after-${width}.png` })
    await rows.first().getByRole('button', { name: /검토$/ }).click()
    await expect(page.locator('#source-detail-title')).toBeFocused()
    await expect(page.getByRole('link', { name: '원문 검수하기' })).toHaveAttribute(
      'href',
      /stage=review&status=all&src=/
    )
    await noOverflow(page)
    await page.screenshot({ path: `${SHOTS}/detail-${width}.png` })
  })
}
test('search/filter/sort, empty recovery, URL reload and browser history', async ({ page }) => {
  await open(page)
  await page.getByRole('searchbox', { name: '원천 검색' }).fill('PLOS')
  await expect(page.locator('#panel-sources tbody tr')).toHaveCount(1)
  await reviewButtons(page).click()
  await expect(page).toHaveURL(/source=plos/)
  await page.reload()
  await expect(page.getByRole('searchbox')).toHaveValue('PLOS')
  await expect(page.locator('#source-detail')).toBeVisible()
  const href = new URL(
    (await page.getByRole('link', { name: '원문 검수하기' }).getAttribute('href')) ?? '',
    'http://localhost'
  )
  expect(href.searchParams.get('src')).toBe('plos')
  await page.getByRole('button', { name: '원천 상세 닫기' }).click()
  await page.goBack()
  await expect(page.locator('#source-detail')).toBeVisible()
  await page.getByRole('searchbox').fill('no-matching-source')
  await expect(page.getByText('조건에 맞는 원천이 없습니다')).toBeVisible()
  await page.getByRole('button', { name: '전체 원천 보기' }).click()
  const all = await shownCount(page)
  await expect(page.locator('#panel-sources tbody tr')).toHaveCount(all)
  await page.getByLabel('확인할 항목', { exact: true }).selectOption('failed')
  await expect(page.locator('#panel-sources [role=status]').filter({ hasText: /개 원천/ })).toContainText('수집·처리 실패')
  const failed = Number(((await page.locator('#panel-sources [role=status]').filter({ hasText: /개 원천/ }).textContent()) ?? '').match(/(\d+)개 원천/)?.[1])
  expect(failed).toBeLessThanOrEqual(all)
  await expect(page.locator('#panel-sources tbody tr')).toHaveCount(failed)
  await page.getByRole('button', { name: '필터 초기화' }).click()
  await page.getByLabel('정렬', { exact: true }).selectOption('total')
  // 편수 많은 순 — 각 행 머리의 「<id> · N편」 을 읽어 내림차순인지 본다(지금 DB 값이라 원천 이름을 못 박지 않는다)
  const totals = (await page.locator('#panel-sources tbody th small').allTextContents()).map((t) =>
    Number((t.match(/([\d,]+)편/)?.[1] ?? '0').replace(/,/g, ''))
  )
  expect(totals.length).toBeGreaterThan(1)
  expect(totals).toEqual([...totals].sort((a, b) => b - a))
})
test('keyboard tabs and detail close restore focus; references stay reachable', async ({
  page,
}) => {
  await open(page)
  const first = reviewButtons(page).first()
  await first.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#source-detail-title')).toBeFocused()
  await page.getByRole('button', { name: '원천 상세 닫기' }).click()
  await expect(first).toBeFocused()
  await page.getByRole('tab', { name: '원천 관리' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: '적격 판정' })).toBeFocused()
  await expect(page.getByRole('tabpanel', { name: '적격 판정' })).toBeVisible()
  await page.locator('#panel-eligibility summary').first().click()
  await expect(page.locator('#panel-eligibility details').first()).toHaveAttribute('open', '')
  await page.getByRole('tab', { name: '처리 안내' }).click()
  await expect(page.getByRole('heading', { name: '집계 갱신', exact: true })).toBeVisible()
  await expect(
    // 236a10f3a 뒤로 원천 재고 갱신은 스캔 명령 대신 지금 DB 함수(「지금 다시 세기」)다 — 스냅샷일 때는 스캔 명령
    page.locator('#panel-operations code').filter({ hasText: /source-inventory-scan|csat_source_inventory_live/ })
  ).toBeVisible()
})
test('390px and dark mode: all views and accessible controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await noOverflow(page)
  await page.screenshot({ path: `${SHOTS}/after-390-dark.png`, fullPage: true })
  await reviewButtons(page).first().click()
  await noOverflow(page)
  await page.screenshot({ path: `${SHOTS}/detail-390-dark.png` })
  const detailViolations = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()
  expect(detailViolations.violations).toEqual([])
  for (const name of ['적격 판정', '처리 안내']) {
    await page.getByRole('tab', { name }).click()
    const panel = page.getByRole('tabpanel', { name })
    for (const summary of await panel.locator(':scope > details > summary').all())
      await summary.click()
    await noOverflow(page)
    await page.screenshot({
      path: `${SHOTS}/${name === '적격 판정' ? 'eligibility' : 'operations'}-390-dark.png`,
    })
  }
})
test('1440 light: main accessibility and help scoped to selected tab', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
  const results = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()
  expect(results.violations).toEqual([])
  await page.getByRole('tab', { name: '적격 판정' }).click()
  await page.screenshot({ path: `${SHOTS}/eligibility-1440.png` })
  await page.getByRole('tab', { name: '처리 안내' }).click()
  await page.screenshot({ path: `${SHOTS}/operations-1440.png` })
  await page.getByRole('button', { name: /화면 도움말/ }).click()
  await expect(
    page.getByText('이 탭은 명령을 실행하지 않습니다.', { exact: false }).first()
  ).toBeVisible()
})
