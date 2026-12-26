// apps/web/tests/e2e-live/lcp-story-24.live.spec.ts
// Real dev Auth/UI/RPC acceptance. No content judgment, mocks, progress seeding or data deletion.
import {test, expect, type BrowserContext, type Page} from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import {parseEnv} from 'node:util'
import {createClient} from '@supabase/supabase-js'

const repo = path.resolve(__dirname, '../../../..')
const evidence = path.join(repo, 'work/lcp-story-redesign-20261116/complete-20261118/live-e2e-24')
const shots = path.join(evidence, 'screenshots')
type Release = {release_key: string; title: string; work_key: string; edition_key?: string; kind: string; unit_count: number; hook_text: string; series_key?: string; series_position?: number}
const manifest = JSON.parse(fs.readFileSync(path.join(repo, 'work/lcp-story-redesign-20261116/complete-20261118/published-24.json'), 'utf8')) as {releases: Release[]; inventory: {release_key: string; hook_spoiler_free_independent_check: boolean}[]}
const releases = manifest.releases
const cfg = parseEnv(fs.readFileSync('D:/workspace/projects/vocaflow/main/apps/web/.env.local', 'utf8'))
const anon = createClient(cfg.NEXT_PUBLIC_SUPABASE_URL!, cfg.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {auth: {persistSession: false, autoRefreshToken: false}})
const normalize = (value: string) => value.replace(/\s+/g, ' ').trim()
const hrefFor = (key: string, index: number) => `/library/stories/${key}?unit=${index}`
const works = [...new Set(releases.map(r => r.work_key))]
type RecordRow = {width: number; release_key?: string; step: string; result: 'PASS' | 'FAIL'; screenshot: string | null; observations?: unknown}
function append(record: RecordRow) {
  fs.mkdirSync(evidence, {recursive: true})
  fs.appendFileSync(path.join(evidence, 'steps.jsonl'), JSON.stringify(record) + '\n')
  const records = fs.readFileSync(path.join(evidence, 'steps.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line) as RecordRow)
  fs.writeFileSync(path.join(evidence, 'steps.json'), JSON.stringify({classification: 'development_test_accounts_not_real_learners', records}, null, 2) + '\n')
}
async function capture(page: Page, name: string): Promise<string | null> {
  // Never capture a login form, including an unexpected authentication redirect.
  if (new URL(page.url()).pathname.startsWith('/login') || await page.locator('input[type=password]:visible').count()) return null
  fs.mkdirSync(shots, {recursive: true})
  const file = path.join(shots, `${name}.png`)
  await page.screenshot({path: file, fullPage: true})
  return path.relative(repo, file)
}
async function check(page: Page, width: number, step: string, release: Release | null, run: () => Promise<unknown>) {
  await test.step(step, async () => {
    const name = `${width}-${release?.release_key ?? 'catalog'}-${step}`
    try {
      const observations = await run()
      append({width, release_key: release?.release_key, step, result: 'PASS', screenshot: await capture(page, name), observations})
    } catch (error) {
      append({width, release_key: release?.release_key, step, result: 'FAIL', screenshot: await capture(page, `${name}-failure`), observations: {failure: 'See redacted Playwright assertion report'}})
      throw error
    }
  })
}
async function login(page: Page, file: string, admin = false) {
  const creds = parseEnv(fs.readFileSync(file, 'utf8'))
  const email = admin ? creds.VFC_STORY_DEV_REVIEWER_EMAIL : creds.STORY_LIVE_EMAIL
  const password = admin ? creds.VFC_STORY_DEV_REVIEWER_PASSWORD : creds.STORY_LIVE_PASSWORD
  if (!email || !password) throw new Error('Required development test credentials are missing')
  await page.goto('/login', {waitUntil: 'domcontentloaded'})
  await page.locator('input[type=email]').fill(email)
  await page.locator('input[type=password]').fill(password)
  await page.locator('button[type=submit]').click()
  await page.waitForURL(url => !url.pathname.startsWith('/login'), {timeout: 60_000})
}
async function catalog(page: Page) {
  await page.goto('/library/stories', {waitUntil: 'domcontentloaded'})
  await expect(page.locator('[data-story-catalog=ready]')).toBeVisible({timeout: 90_000})
}
async function reader(page: Page, key: string, index: number) {
  await expect(page).toHaveURL(new RegExp(`/library/stories/${key}\\?unit=${index}(?:&|$)`))
  await expect(page.locator('[data-story-reader=unit][data-story-private=shown] [data-story-body]')).toBeVisible({timeout: 60_000})
  await expect(page.locator(`[data-story-complete][data-unit="${index}"]`)).toBeVisible()
}
async function go(page: Page, key: string, index: number) {
  const document = page.waitForRequest(request => request.isNavigationRequest() && request.resourceType() === 'document' && new URL(request.url()).pathname === `/library/stories/${key}` && new URL(request.url()).searchParams.get('unit') === String(index))
  await page.locator(`[data-story-go][data-unit="${index}"]:visible`).first().click()
  await document
  await reader(page, key, index)
}
async function mark(page: Page, index: number) {
  const marked = page.locator(`[data-story-complete=marked][data-unit="${index}"]`)
  if (!await marked.count()) {
    await page.locator(`[data-story-complete=ready][data-unit="${index}"]`).click()
    await expect(marked).toBeVisible({timeout: 60_000})
  }
}
async function overflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
}
const previewCache = new Map<string, string>()
async function preview(key: string): Promise<string> {
  if (!previewCache.has(key)) {
    const result = await anon.rpc('story_preview_unit', {p_release_key: key, p_unit_index: 0})
    expect(result.error).toBeNull()
    expect(typeof result.data?.body?.unit_text).toBe('string')
    previewCache.set(key, result.data.body.unit_text)
  }
  return previewCache.get(key)!
}
async function supports(page: Page) {
  await expect(page.locator('[data-story-reading-supports=unavailable]')).toHaveCount(0)
  const counts = {gloss: 0, context: 0}
  for (const [kind, selector, note] of [['gloss', 'details[data-story-glosses]', '[data-story-gloss]'], ['context', 'details[data-story-context-notes]', '[data-story-context-note]']] as const) {
    const details = page.locator(selector)
    if (!await details.count()) continue
    await expect(details).not.toHaveAttribute('open', '')
    await details.locator('summary').click()
    await expect(details.locator(note).first()).toBeVisible()
    counts[kind] += await details.locator(note).count()
    expect(await details.innerText()).not.toContain('??')
    await overflow(page)
    await details.locator('summary').click()
    await expect(details.locator(note).first()).not.toBeVisible()
  }
  return counts
}
test.beforeAll(async () => {
  expect(new URL(cfg.NEXT_PUBLIC_SUPABASE_URL!).hostname).toBe('jajenrevcbmrpaliomxv.supabase.co')
  expect(releases).toHaveLength(24)
  expect(works).toHaveLength(12)
  expect(new Set(releases.map(r => r.release_key)).size).toBe(24)
  const result = await anon.rpc('story_discovery')
  expect(result.error).toBeNull()
  expect(result.data).toHaveLength(24)
  for (const release of releases) {
    expect(result.data.find((r: Release) => r.release_key === release.release_key)).toMatchObject(release)
    expect(release.unit_count).toBeGreaterThan(1)
    expect(release.series_key).toBe('sherlock-holmes')
    expect(manifest.inventory.find(row => row.release_key === release.release_key)?.hook_spoiler_free_independent_check).toBe(true)
  }
  expect([...new Set(releases.map(r => r.series_position))].sort((a, b) => a! - b!)).toEqual(Array.from({length: 12}, (_, index) => index))
})

for (const width of [1440, 390]) test.describe(`${width}px real 24-edition journeys`, () => {
  let signed: BrowserContext, anonymous: BrowserContext, page: Page, publicPage: Page
  test.beforeAll(async ({browser}) => {
    signed = await browser.newContext({viewport: {width, height: 1000}})
    anonymous = await browser.newContext({viewport: {width, height: 1000}})
    page = await signed.newPage(); publicPage = await anonymous.newPage()
    await login(page, path.join(repo, `apps/web/.env.story-live-24-20261118${width === 390 ? '-mobile' : ''}.local`))
  })
  test.afterAll(async () => {await signed?.close(); await anonymous?.close()})
  test('B1 complete catalog and B3 published hooks', async () => {
    await check(publicPage, width, 'B1-24-editions-12-works-series', null, async () => {
      await catalog(publicPage)
      await expect(publicPage.getByRole('heading', {name: 'Sherlock Holmes', exact: true})).toBeVisible()
      await expect(publicPage.locator('[data-story-work]')).toHaveCount(12)
      for (const work of works) {
        const editions = releases.filter(r => r.work_key === work)
        expect(editions).toHaveLength(2)
        expect(new Set(editions.map(r => r.kind))).toEqual(new Set(['easy_reader', 'story_edition']))
        const card = publicPage.locator('[data-story-work]').filter({has: publicPage.locator(`[data-story-open=reader][href*="${editions[0].release_key}"]`)})
        await expect(card.locator('[data-story-edition-group]')).toHaveCount(2)
        for (const r of editions) await expect(card.locator(`[data-story-open=reader][href*="${r.release_key}"]`)).toBeVisible()
      }
      await overflow(publicPage)
      return {works: 12, editions: 24}
    })
    await check(publicPage, width, 'B3-visible-approved-hook-identity', null, async () => {
      for (const work of works) {
        const editions = releases.filter(r => r.work_key === work)
        const card = publicPage.locator('[data-story-work]').filter({has: publicPage.locator(`[data-story-open=reader][href*="${editions[0].release_key}"]`)})
        const hook = await card.locator('[data-story-hook]').innerText()
        expect(editions.map(r => normalize(r.hook_text))).toContain(normalize(hook))
        expect(hook).not.toContain('??')
      }
      return {method: 'exact whitespace-normalized identity with approved published hook; no independent content judgment'}
    })
  })
  for (const release of releases) test(`${release.work_key} ${release.kind} ${release.release_key}`, async () => {
    await check(publicPage, width, 'B2-anonymous-first-unit-and-login-gate', release, async () => {
      await publicPage.goto(hrefFor(release.release_key, 0), {waitUntil: 'domcontentloaded'})
      const body = publicPage.locator('[data-story-reader=preview] [data-story-body]')
      await expect(body).toBeVisible({timeout: 60_000})
      expect(normalize(await body.innerText())).toBe(normalize(await preview(release.release_key)))
      await body.locator('p').last().scrollIntoViewIfNeeded()
      await expect(publicPage.getByRole('link', {name: '로그인하고 2회차 읽기'})).toBeVisible()
      await supports(publicPage); await overflow(publicPage)
      await capture(publicPage, `${width}-${release.release_key}-B2-first-unit`)
      await publicPage.goto(hrefFor(release.release_key, 1), {waitUntil: 'domcontentloaded'})
      await expect(publicPage.locator('[data-story-reader=signed_out]')).toBeVisible()
      await expect(publicPage.locator('[data-story-body]')).toHaveCount(0)
    })
    await check(page, width, 'B4-persist-position-and-reenter-from-shelf', release, async () => {
      await catalog(page)
      await page.locator(`[data-story-open=reader][href*="${release.release_key}"]`).click()
      await expect(page.locator('[data-story-reader=unit][data-story-private=shown] [data-story-body]')).toBeVisible()
      if (new URL(page.url()).searchParams.get('unit') !== '0') await go(page, release.release_key, 0)
      await reader(page, release.release_key, 0); await mark(page, 0)
      await go(page, release.release_key, 1)
      await catalog(page)
      const resume = page.locator(`[data-story-open=reader][href*="${release.release_key}"]`)
      await expect(resume).toHaveAttribute('href', hrefFor(release.release_key, 1))
      await expect(resume).toHaveText(/이어 읽기|다시 보기/)
      await resume.click(); await reader(page, release.release_key, 1)
    })
    const help = {gloss: 0, context: 0}
    await check(page, width, 'B5-all-units-marked-and-real-next-destination', release, async () => {
      // Revisit every unit on every run; existing completions stay intact and are never seeded/reset.
      await go(page, release.release_key, 0)
      for (let index = 0; index < release.unit_count; index++) {
        if (index) await go(page, release.release_key, index)
        await reader(page, release.release_key, index)
        await page.locator('[data-story-body] p').last().scrollIntoViewIfNeeded()
        const seen = await supports(page); help.gloss += seen.gloss; help.context += seen.context
        await mark(page, index); await overflow(page)
        append({width, release_key: release.release_key, step: `B5-unit-${index}-marked`, result: 'PASS', screenshot: null, observations: {document_navigation_required: true, optional_activity_submissions: 0}})
      }
      await expect(page.locator('[data-story-done]')).toBeVisible()
      await capture(page, `${width}-${release.release_key}-B5-completed`)
      const next = page.getByRole('region', {name: '다음 이야기', exact: true})
      const lastPosition = Math.max(...releases.map(r => r.series_position ?? -1))
      const lastWork = releases.filter(r => r.series_position === lastPosition).map(r => r.work_key)
      const terminalModern = lastWork.includes(release.work_key) && release.kind === 'story_edition'
      if (terminalModern) {
        await expect(next).toHaveCount(0)
        const shelf = page.locator('[data-story-next-story][href="/library/stories"]')
        await expect(shelf).toBeVisible(); await shelf.click()
        await expect(page.locator('[data-story-catalog=ready]')).toBeVisible()
        await expect(page.locator('[data-story-work]')).toHaveCount(12)
        return {next_contract: 'terminal-modern-no-next; actual shelf return', help, optional_activity_submissions: 0}
      }
      await expect(next).toBeVisible()
      const link = next.getByRole('link').first(), href = await link.getAttribute('href')
      expect(href).toMatch(/^\/library\/stories\/lsr_[a-f0-9]{32}\?unit=0$/)
      const target = releases.find(r => href === hrefFor(r.release_key, 0)); expect(target).toBeDefined()
      expect(target!.release_key).not.toBe(release.release_key)
      if (lastWork.includes(release.work_key)) {expect(target!.work_key).toBe(release.work_key); expect(target!.kind).toBe('story_edition')}
      else {
        expect(target!.work_key).not.toBe(release.work_key)
        const nextPosition = Math.min(...releases.filter(r => (r.series_position ?? -1) > (release.series_position ?? -1)).map(r => r.series_position!))
        expect(target!.series_position).toBe(nextPosition)
        expect(target!.kind).toBe('easy_reader')
      }
      await link.click(); await reader(page, target!.release_key, 0)
      expect(normalize(await page.locator('[data-story-body]').innerText())).toBe(normalize(await preview(target!.release_key)))
      return {next_release_key: target!.release_key, next_work_key: target!.work_key, next_kind: target!.kind, href, help, optional_activity_submissions: 0}
    })
    await check(page, width, 'B6-edition-switch-and-reading-supports-B7-overflow', release, async () => {
      await page.goto(hrefFor(release.release_key, 0), {waitUntil: 'domcontentloaded'}); await reader(page, release.release_key, 0)
      const sibling = releases.find(r => r.work_key === release.work_key && r.release_key !== release.release_key)!
      const link = page.locator(`[data-story-sibling][href*="${sibling.release_key}"]`)
      await expect(link).toBeVisible()
      const href = await link.getAttribute('href'); expect(href).toMatch(new RegExp(`/library/stories/${sibling.release_key}\\?unit=\\d+$`))
      await link.click()
      await expect(page).toHaveURL(new RegExp(`/library/stories/${sibling.release_key}\\?unit=\\d+$`))
      const index = Number(new URL(page.url()).searchParams.get('unit'))
      await reader(page, sibling.release_key, index)
      await overflow(page)
      expect(help.gloss + help.context).toBeGreaterThan(0)
      return {sibling: sibling.release_key, unit: index, help, every_unit_overflow_checked: true, optional_activity_submissions: 0}
    })
  })
})

test.describe('B8 administrator published records', () => {
  let context: BrowserContext, page: Page
  test.beforeAll(async ({browser}) => {
    context = await browser.newContext({viewport: {width: 1440, height: 1000}}); page = await context.newPage()
    await login(page, 'D:/workspace/Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local', true)
    await page.goto('/admin/curation', {waitUntil: 'domcontentloaded'})
    await expect(page.locator('[data-curation-ready=true]')).toBeVisible({timeout: 60_000})
    await page.getByRole('button', {name: '이야기 판본', exact: true}).click()
    await expect(page.getByRole('list', {name: '판본 자리', exact: true})).toBeVisible()
  })
  test.afterAll(async () => {await context?.close()})
  for (const release of releases) test(`${release.release_key} measurements qualifying reviews release`, async () => {
    await check(page, 1440, 'B8-edition-measurement-reviews-release', release, async () => {
      const edition = release.edition_key ?? (release.kind === 'easy_reader' ? 'easy-b1' : 'story-b2')
      await page.getByRole('list', {name: '판본 자리', exact: true}).getByRole('button').filter({hasText: release.work_key}).filter({hasText: edition}).filter({hasText: '발행 중'}).last().click()
      await expect(page.getByRole('region', {name: '발행본', exact: true})).toContainText(release.release_key)
      const table = page.getByRole('region', {name: '수준 계측', exact: true}).getByRole('table', {name: '회차별 길이'})
      await expect(table).toBeVisible(); await expect(table.locator('tbody tr')).toHaveCount(release.unit_count)
      const reviews = page.getByRole('region', {name: '검수', exact: true})
      await expect(reviews).toContainText('발행 자격 있음')
      await expect(reviews).not.toContainText('발행 자격 없음')
      return {measurement_rows: release.unit_count, qualifying_reviews_visible: true, release_key: release.release_key}
    })
  })
  test('B8 Sherlock Holmes twelve works and twenty-four editions', async () => {
    await check(page, 1440, 'B8-series-12-works-24-editions', null, async () => {
      const details = page.locator('details').filter({has: page.locator('summary').filter({hasText: '시리즈 편성'})})
      if (await details.getAttribute('open') === null) await details.locator('summary').click()
      await details.getByRole('button', {name: 'Sherlock Holmes · 24판본', exact: true}).click()
      await expect(page.getByLabel('시리즈 키', {exact: true})).toHaveValue('sherlock-holmes')
      for (const release of releases) await expect(details).toContainText(`${release.series_position} · ${release.work_key}`)
      await expect(details.locator('p').filter({hasText: /^\d+ · doyle-/})).toHaveCount(24)
      return {series_key: 'sherlock-holmes', works: 12, editions: 24}
    })
  })
})
