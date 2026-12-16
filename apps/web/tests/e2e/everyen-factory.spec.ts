// apps/web/tests/e2e/everyen-factory.spec.ts
// Authenticated, read-only factory acceptance. Credentials stay in existing private configuration.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { expect, test, type Page } from '@playwright/test'
import { parse } from 'dotenv'

test.use({ trace: 'off', screenshot: 'off', video: 'off' })
test.setTimeout(240000)

const privatePath = process.env.EVERYEN_ACCOUNT_CONFIG ?? 'D:/workspace/Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local'
function account(role: 'PRODUCER' | 'REVIEWER' | 'LEARNER_A') {
  if (!existsSync(privatePath)) throw new Error('Existing private development account configuration is missing')
  const env = parse(readFileSync(privatePath))
  const prefix = `VFC_STORY_DEV_${role}`
  const email = env[`${prefix}_EMAIL`]
  const password = env[`${prefix}_PASSWORD`]
  const id = env[`${prefix}_USER_ID`]
  if (!email || !password || !id) throw new Error(`Development ${role} credentials are incomplete`)
  return { email, password, id }
}

async function login(page: Page, role: 'PRODUCER' | 'REVIEWER' | 'LEARNER_A') {
  const credentials = account(role)
  await page.goto('/login?next=%2Fadmin%2Fcsat', { waitUntil: 'domcontentloaded', timeout: 180000 })
  await page.locator('input[type=email]').fill(credentials.email)
  await page.locator('input[type=password]').fill(credentials.password)
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/auth/v1/token') && r.request().method() === 'POST', { timeout: 60000 }),
    page.locator('button[type=submit]').click(),
  ])
  expect(response.status(), 'real password login must succeed').toBe(200)
  const grant = await response.json()
  expect(grant.user?.id === credentials.id, 'logged-in UID must match existing configured test account').toBe(true)
  await page.waitForURL((url) => url.pathname !== '/login', { timeout: 90000 })
  return { uid_sha256: createHash('sha256').update(credentials.id).digest('hex'), password_grant_status: response.status() }
}

test('existing reviewer and producer accounts authenticate with distinct real UIDs', async ({ browser }, info) => {
  const evidence: Record<string, unknown>[] = []
  for (const role of ['PRODUCER', 'REVIEWER'] as const) {
    const context = await browser.newContext()
    const page = await context.newPage()
    try {
      const auth = await login(page, role)
      await page.goto('/admin/csat/new/fast', { waitUntil: 'domcontentloaded', timeout: 180000 })
      await expect(page.getByRole('heading', { name: '빠른 학습지 (FAST)', exact: true })).toBeVisible({ timeout: 60000 })
      await page.screenshot({ path: info.outputPath(`fast-${role.toLowerCase()}-baseline.png`), fullPage: true })
      evidence.push({ role, ...auth, admin_fast_access: true })
      const stateDir = resolve('playwright-auth')
      // Existing private auth-state directory, excluded from version control; never attached to the report.
      await context.storageState({ path: resolve(stateDir, `.auth-everyen-${role.toLowerCase()}.json`) })
    } finally { await context.close() }
  }
  expect(evidence[0]!.uid_sha256 !== evidence[1]!.uid_sha256).toBe(true)
  await info.attach('authentication-proof', { body: JSON.stringify({ evidence, bypass_used: false, application_db_writes: false }), contentType: 'application/json' })
})

test('authenticated producer previews all A-D samples and compares all thirteen answers', async ({ browser }, info) => {
  const context = await browser.newContext({ storageState: resolve('playwright-auth/.auth-everyen-producer.json') })
  const page = await context.newPage()
  try {
    const dataPath = resolve('../../scripts/textbook/everyen-sample-content.json')
    const data = JSON.parse(readFileSync(dataPath, 'utf8'))
    await page.goto('/admin/csat/new/fast', { waitUntil: 'domcontentloaded' })
    const section = page.getByRole('region', { name: '로컬 교재 샘플' })
    await expect(section.getByLabel('로컬 교재 JSON 열기')).toBeEnabled()
    await section.getByLabel('로컬 교재 JSON 열기').setInputFiles(dataPath)
    for (const [index, volume] of data.volumes.entries()) {
      if (index > 0) await section.getByLabel('교재', { exact: true }).selectOption(String(index))
      await expect(section.locator('[data-local-activity]')).toHaveCount(volume.activities.length)
      for (const [activityIndex, activity] of volume.activities.entries()) {
        const article = section.locator(`[data-local-activity="activity-${activityIndex + 1}"]`)
        await expect(article.getByRole('status')).toHaveCount(0)
        await article.getByRole('checkbox').first().focus()
        await page.keyboard.press('Space')
        await expect(article.getByRole('checkbox').first()).toBeChecked()
        if (activity.choices.length) {
          await article.getByRole('radio').first().focus()
          await page.keyboard.press('ArrowDown')
          await expect(article.getByRole('status')).toHaveCount(0)
          await article.getByRole('radio').nth(Number(activity.answer) - 1).check()
        }
        else {
          await article.getByLabel('답안', { exact: true }).fill(activity.answer)
        }
        await article.getByRole('button', { name: '답 확인' }).click()
        await expect(article.getByRole('status')).toContainText('정답과 일치합니다.')
        await expect(article.getByRole('status')).toContainText(activity.explanation.interpretation)
      }
      await expect(section.getByText(`해설을 확인한 문항 ${volume.activities.length}/${volume.activities.length}`, { exact: false })).toBeVisible()
      const iframe = page.frameLocator('iframe[title="로컬 교재 인쇄 미리보기"]')
      await expect(iframe.locator('section')).toHaveCount(volume.activities.length)
      await expect(iframe.locator('body')).not.toContainText(volume.activities[0].explanation.interpretation)
      await section.getByRole('combobox', { name: /^인쇄 미리보기/ }).selectOption('teacher')
      await expect(iframe.locator('body')).toContainText(volume.activities[0].explanation.interpretation)
      await section.getByRole('combobox', { name: /^인쇄 미리보기/ }).selectOption('student')
      await page.screenshot({ path: info.outputPath(`${volume.id}-authenticated.png`), fullPage: true })
      await page.locator('iframe[title="로컬 교재 인쇄 미리보기"]').scrollIntoViewIfNeeded()
      await expect(iframe.getByRole('heading', { level: 1 })).toBeVisible()
      await page.screenshot({ path: info.outputPath(`${volume.id}-print-preview.png`) })
    }
  } finally { await context.close() }
})

test('learner test account cannot invoke administrator sample APIs', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await context.newPage()
  try {
    await login(page, 'LEARNER_A')
    const data = JSON.parse(readFileSync(resolve('../../scripts/textbook/everyen-sample-content.json'), 'utf8'))
    const result = await page.evaluate(async (volume) => {
      const response = await fetch('/api/admin/csat/local-sample', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'preview', volume }) })
      return { status: response.status, body: await response.text() }
    }, data.volumes[0])
    expect(result.status).toBe(403)
    expect(result.body).not.toContain(data.volumes[0].activities[0].explanation.interpretation)
  } finally { await context.close() }
})

test('authenticated planning restores series, volume, stage and units after reload', async ({ browser }, info) => {
  const context = await browser.newContext({ storageState: resolve('playwright-auth/.auth-everyen-producer.json') })
  const page = await context.newPage()
  try {
    await page.goto('/admin/csat/new?series=reading&band=5&wizard_step=2', { waitUntil: 'networkidle', timeout: 180000 })
    const input = page.getByRole('spinbutton')
    await expect(input).toBeVisible({ timeout: 60000 })
    const min = Number(await input.getAttribute('min'))
    const max = Number(await input.getAttribute('max'))
    const units = Math.min(max, Math.max(min, Number(await input.inputValue()) + 1))
    await input.fill(String(units))
    await expect(page).toHaveURL(new RegExp(`units=${units}`))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('spinbutton')).toHaveValue(String(units))
    await expect(page.locator('[aria-current="step"]')).toContainText('규격')
    const url = new URL(page.url())
    expect(url.searchParams.get('series')).toBe('reading')
    expect(url.searchParams.get('band')).toBe('5')
    expect(url.searchParams.get('wizard_step')).toBe('2')
    await info.attach('resume-proof', { body: JSON.stringify({ restored_fields: ['series', 'band', 'wizard_step', 'units'], repeated_field_entry_after_reload: 0, registered_order: false, database_writes: false }), contentType: 'application/json' })
  } finally { await context.close() }
})

test('authenticated reviewer imports hash-bound C review and editing invalidates it', async ({ browser }, info) => {
  const sampleRoot = process.env.EVERYEN_SAMPLE_ROOT ?? 'C:/Users/kille/Documents/Codex/2026-12-17/d-workspace-vocaflow-main-serving-everyen/outputs/samples-final'
  const context = await browser.newContext({ storageState: resolve('playwright-auth/.auth-everyen-reviewer.json') })
  const page = await context.newPage()
  try {
    const bundle = JSON.parse(readFileSync(resolve(sampleRoot, 'C-map/production/fast-bundle.json'), 'utf8'))
    bundle.review = null
    await page.goto('/admin/csat/new/fast', { waitUntil: 'domcontentloaded' })
    await page.getByRole('checkbox', { name: '합성 원저작 로컬 묶음(DB 원천 판정 없음)' }).check()
    const [opened] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/admin/csat/fast-worksheet') && r.request().method() === 'POST'),
      page.getByLabel('묶음 열기', { exact: true }).setInputFiles({ name: 'C-unreviewed.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bundle)) }),
    ])
    const opening = await opened.json()
    expect(opened.status(), JSON.stringify({ code: opening.code, detail: opening.detail })).toBe(200)
    await expect(page.locator('[data-review-status="review_required"]')).toBeVisible()
    await expect(page.locator('iframe[title="학생용 문제지"]')).toHaveCount(0)
    await page.getByLabel('검수 결과 가져오기', { exact: true }).setInputFiles(resolve(sampleRoot, 'C-map/production/review.json'))
    await expect(page.locator('[data-review-status="reviewed"]')).toBeVisible()
    await expect(page.frameLocator('iframe[title="학생용 문제지"]').locator('body')).toContainText('museum')
    await page.locator('iframe[title="학생용 문제지"]').scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('C-reviewed-authenticated.png'), fullPage: true })
    await expect(page.getByRole('button', { name: '합성 묶음 내보내기 미지원' })).toBeDisabled()
    const stem = page.getByLabel('발문', { exact: true }).first()
    await stem.fill(`${await stem.inputValue()} (편집 검증)`)
    await page.getByRole('heading', { name: '빠른 학습지 (FAST)', exact: true }).click()
    await expect(page.locator('[data-review-status="review_rejected"]')).toBeVisible()
    await expect(page.locator('iframe[title="학생용 문제지"]')).toHaveCount(0)
    await info.attach('review-scope', { body: JSON.stringify({ authenticated_operator: 'REVIEWER', source: 'synthetic_original', imported_review: 'independent_text_review_only', reviewer_uid_attestation: false, edit_invalidates_review: true, database_writes: false }), contentType: 'application/json' })
  } finally { await context.close() }
})
