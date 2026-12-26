// apps/web/tests/e2e-live/lcp-story-position-diagnostic.live.spec.ts
// Three arms, three interleaved rounds; real UI position saves, no automatic retries or resets.
import {test, expect, type Page} from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import {parseEnv} from 'node:util'

const repo = path.resolve(__dirname, '../../../..')
const evidence = path.join(repo, 'work/lcp-story-redesign-20261116/complete-20261118/position-diagnostic-20261118')
const arms = [
  {arm: 'speckled_pc', width: 1440, key: 'lsr_e8a3beb9dd692187ea6bea7d313477b2'},
  {arm: 'copper_mobile', width: 390, key: 'lsr_393f877007cc9510304db3e97fcd8df7'},
  {arm: 'speckled_mobile', width: 390, key: 'lsr_e8a3beb9dd692187ea6bea7d313477b2'},
] as const
type Active = {case_id: string; phase: string; unit: number | null}
type Event = Active & {at: string; event: string; elapsed_ms?: number; result?: string; screenshot?: string | null; detail?: string}
function active(value: Active) {
  fs.mkdirSync(evidence, {recursive: true})
  fs.writeFileSync(path.join(evidence, 'active-case.json'), JSON.stringify(value))
}
function log(value: Omit<Event, 'at'>) {
  fs.appendFileSync(path.join(evidence, 'browser-steps.jsonl'), JSON.stringify({at: new Date().toISOString(), ...value}) + '\n')
}
async function capture(page: Page, name: string) {
  if (new URL(page.url()).pathname.startsWith('/login') || await page.locator('input[type=password]:visible').count()) return null
  fs.mkdirSync(path.join(evidence, 'screenshots'), {recursive: true})
  const file = path.join(evidence, 'screenshots', `${name}.png`)
  await page.screenshot({path: file, fullPage: true})
  return file
}
async function body(page: Page, key: string, unit: number) {
  await expect(page).toHaveURL(new RegExp(`/library/stories/${key}\\?unit=${unit}(?:&|$)`))
  await expect(page.locator('[data-story-reader=unit][data-story-private=shown] [data-story-body]')).toBeVisible({timeout: 60_000})
  await expect(page.locator(`[data-story-complete][data-unit="${unit}"]`)).toBeVisible()
}
async function move(page: Page, key: string, state: Active) {
  active(state)
  const start = performance.now()
  log({...state, event: 'position_click'})
  const request = page.waitForRequest(r => r.isNavigationRequest() && r.resourceType() === 'document' && new URL(r.url()).pathname === `/library/stories/${key}` && new URL(r.url()).searchParams.get('unit') === String(state.unit), {timeout: 30_000})
  const error = page.getByRole('status').filter({hasText: '위치를 저장하지 못했어요'})
  const rejected = error.waitFor({state: 'visible', timeout: 30_000}).then(async () => {
    log({...state, event: 'position_ui_rejected', result: 'FAIL', elapsed_ms: performance.now() - start, detail: await error.innerText()})
    throw new Error('Position save rejected by actual UI; no retry or unsaved navigation used')
  })
  // Promise.race attaches rejection handlers to both observers; context close cancels the unused wait.
  const settled = Promise.race([request, rejected])
  await Promise.all([page.locator(`[data-story-go][data-unit="${state.unit}"]:visible`).first().click(), settled])
  log({...state, event: 'position_navigation_started', elapsed_ms: performance.now() - start})
  state.phase = 'body_load'; active(state)
  await body(page, key, state.unit!)
  log({...state, event: 'position_and_body_pass', result: 'PASS', elapsed_ms: performance.now() - start})
}

test.beforeAll(() => {
  const cfg = parseEnv(fs.readFileSync('D:/workspace/projects/vocaflow/main/apps/web/.env.local', 'utf8'))
  expect(new URL(cfg.NEXT_PUBLIC_SUPABASE_URL!).hostname).toBe('jajenrevcbmrpaliomxv.supabase.co')
  const manifest = JSON.parse(fs.readFileSync(path.join(repo, 'work/lcp-story-redesign-20261116/complete-20261118/published-24.json'), 'utf8')) as {releases: {release_key: string; unit_count: number; kind: string}[]}
  for (const arm of arms) expect(manifest.releases.find(r => r.release_key === arm.key)).toMatchObject({kind: 'story_edition', unit_count: 17})
})

for (let round = 1; round <= 3; round++) {
  // Rotate the first arm so time/order is not permanently paired with a condition.
  const order = [...arms.slice(round - 1), ...arms.slice(0, round - 1)]
  for (const arm of order) test(`round-${round} ${arm.arm} ${arm.width}px`, async ({browser}) => {
    const id = `round-${round}-${arm.arm}`
    const context = await browser.newContext({viewport: {width: arm.width, height: 1000}})
    const page = await context.newPage()
    let state: Active = {case_id: id, phase: 'login', unit: null}
    active(state)
    log({...state, event: 'case_start'})
    page.on('requestfailed', request => {
      const pathname = new URL(request.url()).pathname
      // Only categorical error codes and local Story request failures; no URLs/headers/bodies.
      if (!pathname.startsWith('/library/stories/')) return
      const raw = request.failure()?.errorText ?? ''
      log({...state, event: 'browser_request_failed', detail: raw.match(/(?:net::)?ERR_[A-Z_]+/)?.[0] ?? 'request_failed'})
    })
    try {
      // One normal test account for every arm; no account/role changes or progress reset/seeding.
      const creds = parseEnv(fs.readFileSync(path.join(repo, 'apps/web/.env.story-live-24-20261118-mobile.local'), 'utf8'))
      if (!creds.STORY_LIVE_EMAIL || !creds.STORY_LIVE_PASSWORD) throw new Error('Development test credentials unavailable')
      await page.goto('/login', {waitUntil: 'domcontentloaded'})
      await page.locator('input[type=email]').fill(creds.STORY_LIVE_EMAIL)
      await page.locator('input[type=password]').fill(creds.STORY_LIVE_PASSWORD)
      await page.locator('button[type=submit]').click()
      await page.waitForURL(url => !url.pathname.startsWith('/login'), {timeout: 60_000})
      state = {case_id: id, phase: 'initial_body', unit: 0}; active(state)
      await page.goto(`/library/stories/${arm.key}?unit=0`, {waitUntil: 'domcontentloaded'})
      await body(page, arm.key, 0)
      await capture(page, `${id}-start`)
      for (let unit = 0; unit < 17; unit++) {
        state = {case_id: id, phase: 'position_save', unit}
        await move(page, arm.key, state)
      }
      state = {case_id: id, phase: 'shelf_resume', unit: 16}; active(state)
      await page.goto('/library/stories', {waitUntil: 'domcontentloaded'})
      await expect(page.locator('[data-story-catalog=ready]')).toBeVisible({timeout: 90_000})
      const resume = page.locator(`[data-story-open=reader][href*="${arm.key}"]`)
      await expect(resume).toHaveAttribute('href', `/library/stories/${arm.key}?unit=16`)
      await resume.click(); await body(page, arm.key, 16)
      log({...state, event: 'case_end', result: 'PASS', screenshot: await capture(page, `${id}-pass`)})
    } catch (error) {
      log({...state, event: 'case_end', result: 'FAIL', screenshot: await capture(page, `${id}-failure`)})
      throw error
    } finally {
      await context.close()
      active({case_id: id, phase: 'closed', unit: null})
    }
  })
}
