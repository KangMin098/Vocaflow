// apps/web/tests/e2e-live/lcp-catalog-admin.live.spec.ts
// LCP 도서 소싱 관리자 스모크 — 실제 dev 관리자 로그인으로 /admin/curation 의 「카탈로그」 보기와
// 「소싱 요청」 라인이 뜨는지만 본다. 읽기 전용(쓰기·삭제 없음). LCP_ADMIN_SMOKE=1 일 때만 돈다.
// 실행: LCP_ADMIN_SMOKE=1 PLAYWRIGHT_BASE_URL=http://localhost:3000 pnpm exec playwright test -c playwright.live.config.ts lcp-catalog-admin
import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import { parseEnv } from 'node:util'

const CREDS = 'D:/workspace/Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local'

test.skip(process.env.LCP_ADMIN_SMOKE !== '1', 'LCP_ADMIN_SMOKE=1 일 때만')

async function loginAdmin(page: Page) {
  const creds = parseEnv(fs.readFileSync(CREDS, 'utf8'))
  const email = creds.VFC_STORY_DEV_REVIEWER_EMAIL
  const password = creds.VFC_STORY_DEV_REVIEWER_PASSWORD
  if (!email || !password) throw new Error('개발 검수 계정 자격이 없다')
  await page.goto('/login', { waitUntil: 'domcontentloaded' })
  await page.locator('input[type=email]').fill(email)
  await page.locator('input[type=password]').fill(password)
  await page.locator('button[type=submit]').click()
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 60_000 })
}

test('카탈로그 보기와 소싱 요청 라인이 뜬다', async ({ page }) => {
  test.setTimeout(240_000)
  await loginAdmin(page)

  await page.goto('/admin/curation?view=collect&method=seed', { waitUntil: 'domcontentloaded', timeout: 180_000 })
  await expect(page.locator('[data-curation-ready]')).toBeVisible({ timeout: 120_000 })
  const toggle = page.getByRole('group', { name: '보기 전환' }).getByRole('button', { name: '카탈로그' })
  // 첫 컴파일 직후 수화 전 클릭은 무시된다 — 눌림 상태가 될 때까지 다시 누른다
  await expect(async () => {
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 })
  }).toPass({ timeout: 60_000 })
  const catalog = page.getByRole('region', { name: '카탈로그' })
  await expect(catalog).toBeVisible({ timeout: 60_000 })
  await expect(catalog.getByRole('status')).toHaveText(/[1-9][0-9,]*건/, { timeout: 60_000 })
  await expect(catalog.getByRole('listitem').first()).toBeVisible()
  // 깔때기 요약(DB 즉석 집계)과 소스 × 권리 행렬
  await expect(catalog.getByRole('list', { name: '카탈로그 깔때기' }).getByRole('button', { name: /권리 통과/ })).toContainText(/[1-9]/, { timeout: 60_000 })
  await expect(catalog.getByRole('button', { name: /^gdl 통과 [1-9]/ })).toBeVisible()
  await expect(catalog.getByRole('combobox', { name: '소스' }).locator('option[value="gdl"]')).toHaveCount(1)
  for (const source of ['hathitrust', 'backrooms_wiki', 'frym', 'zen_habits']) {
    await expect(catalog.getByRole('combobox', { name: '소스' }).locator(`option[value="${source}"]`)).toHaveCount(1)
  }
  await expect(catalog.getByRole('combobox', { name: '형태' }).locator('option[value="comic"]')).toHaveCount(1)
  await catalog.getByRole('combobox', { name: '소스' }).selectOption('hathitrust')
  await expect(catalog.locator('tbody[role="list"] > tr[role="listitem"]').first()).toContainText('hathitrust', { timeout: 60_000 })
  await expect(catalog.getByText('본문 경로 없음', { exact: true }).first()).toBeVisible()

  await page.getByRole('navigation', { name: '작업 라인' }).getByRole('button', { name: '소싱 요청' }).click()
  await expect(page.locator('[data-curation-line="sourcing"]')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('#sourcing-runs-title')).toBeVisible({ timeout: 60_000 })
})
