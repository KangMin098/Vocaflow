// apps/web/tests/e2e/csat-bundle-entry.spec.ts
//
// 묶음 들어가는 문(지시문 8 §3) — 실서버. 목록(이어서 할 묶음 하나가 크게 · 나머지는 유형 줄 · 한 줄은 가려짐) ·
// 메뉴 「유형 연습 → 묶음으로 배우기」 · 서가에서 연 묶음 문항 머리의 한 줄을 찍는다.
// 필요한 것: 개발 서버(CSAT_BUNDLE_SAMPLES=1) · PLAYWRIGHT_BASE_URL · 새 합성 학습자 계정.
import path from 'node:path'
import { test, expect } from '@playwright/test'
import { freshAccount, type FreshAccount } from './utils/fresh-account'

const OUT = path.resolve(__dirname, '../../../../docs/csat-learner/samples/entry')
const WIDTH = Number(process.env.WIDTH ?? 1440)
const SUFFIX = WIDTH === 1440 ? '' : `-${WIDTH}`

let account: FreshAccount['storageState'] | null = null
test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000)
  account = (await freshAccount(browser, 'bundle-entry')).storageState
})
test.use({ storageState: async ({}, use) => use(account ?? undefined) })

test('묶음 목록 · 메뉴 · 문항 머리 줄', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: WIDTH, height: 900 })

  await page.goto('/csat/bundle', { timeout: 120_000 })
  const list = page.getByTestId('bundle-list')
  await expect(list).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('bundle-list-now')).toBeVisible()
  // 목록에는 가져갈 한 줄의 본질 마디가 없다(배우기 전에 방법을 알려 주지 않는다)
  await expect(list).not.toContainText('빈칸은 지문에 이미 있는 말을 다시 말한 자리')
  await expect(list).not.toContainText('이미 일어난 일은 배경')
  // 메뉴 — 「유형 연습」 아래 갈래
  await expect(page.locator('[data-testid="csat-subtabs"] a[href="/csat/bundle"]')).toBeVisible()
  await page.waitForTimeout(800)
  await page.screenshot({ path: path.join(OUT, `list${SUFFIX}.png`), fullPage: true })

  // 서가에서 묶음 문항을 단독으로 — 머리 한 줄과 링크
  await page.goto('/csat/item/2026-34', { timeout: 120_000 })
  const line = page.getByTestId('item-in-bundle')
  await expect(line).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('item-in-bundle-link')).toHaveAttribute('href', '/csat/bundle/blank-01')
  await page.waitForTimeout(800)
  await page.screenshot({ path: path.join(OUT, `item-head${SUFFIX}.png`), fullPage: false })
})
