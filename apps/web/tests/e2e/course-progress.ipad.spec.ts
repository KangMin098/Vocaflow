// apps/web/tests/e2e/course-progress.ipad.spec.ts
import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'

test.use({ trace: 'off', video: 'off' })

test('Course map and Growth use the same current-course receipts', async ({ page }, info) => {
  const file = process.env.KIDS_QA_ACCOUNT_FILE
  test.skip(!file, 'Requires a private development test account')
  test.setTimeout(300_000)
  const account = JSON.parse(readFileSync(file!, 'utf8').replace(/^\uFEFF/, '')) as { email: string; password: string }
  await page.goto('/login?next=%2Fdashboard')
  await page.locator('input[type=email]').fill(account.email)
  await page.locator('input[type=password]').fill(account.password)
  await page.locator('button[type=submit]').click()
  await page.waitForURL('**/dashboard', { timeout: 90_000 })
  await page.goto('/hub', { timeout: 90_000 })
  const today = page.getByTestId('course-today-progress')
  await expect(today).toBeVisible()
  const facts = await today.evaluate(element => ({ id: element.getAttribute('data-course-id'), completed: element.getAttribute('data-completed-steps'), total: element.getAttribute('data-total-steps'), units: element.getAttribute('data-completed-units') }))
  expect(Number(facts.total)).toBeGreaterThan(0)
  for (const route of ['/dashboard', '/curriculum']) {
    await page.goto(route, { timeout: 90_000 })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const surface = page.getByTestId('course-progress-surface')
    await expect(surface).toHaveAttribute('data-course-id', facts.id!)
    await expect(surface).toHaveAttribute('data-completed-steps', facts.completed!)
    await expect(surface).toHaveAttribute('data-total-steps', facts.total!)
    await expect(surface).toHaveAttribute('data-completed-units', facts.units!)
    const unit = surface.getByTestId('course-unit-node').first()
    await unit.click()
    await expect(unit).toHaveAttribute('aria-pressed', 'true')
    await expect(surface.getByTestId('course-unit-detail')).toBeVisible()
    await expect(surface.getByTestId('course-check-evidence')).toBeVisible()
    await page.keyboard.press('Tab')
    await unit.focus()
    await expect(unit).toBeFocused()
    const focus = await unit.evaluate(element => getComputedStyle(element).outlineStyle)
    expect(focus).not.toBe('none')
    const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
    expect(size.content).toBeLessThanOrEqual(size.width + 1)
    await page.screenshot({ path: info.outputPath(`${route.slice(1)}.png`), fullPage: true })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.screenshot({ path: info.outputPath(`${route.slice(1)}-dark.png`), fullPage: true })
    await page.emulateMedia({ colorScheme: 'light' })
  }
})
