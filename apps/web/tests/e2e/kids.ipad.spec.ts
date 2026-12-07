// apps/web/tests/e2e/kids.ipad.spec.ts
import { expect, test } from '@playwright/test'

test('Kids home stays within iPad and desktop viewports', async ({ page }) => {
  await page.goto('/kids')
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport)

  const start = page.getByRole('button', { name: /코스를 준비|보호자 안내/ }).first()
  await start.focus()
  await expect(start).toBeFocused()
})
