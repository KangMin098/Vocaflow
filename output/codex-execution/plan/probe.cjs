// output/codex-execution/plan/probe.cjs
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const req = createRequire(path.resolve(__dirname, '../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')
const origin = 'https://vf-harness.test/'
const css = fs.readFileSync(path.join(__dirname, 'app.css'), 'utf8')
const results = []
const item = { id: 'p1', materialType: 'book', materialId: 'b1', modules: ['read'], title: 'Original Plan', subtitle: null, href: '/library/b1', slug: null, vLevel: 3, chapters: [], weekdays: [3], chapterCount: 12, coverUrl: null, coverEmoji: null, source: null }
async function setup(browser, variant, viewport, scene, queue, failed = false) {
  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(5000)
  const errors = [], requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', (r) => {
    if (r.request().url() === origin + scene) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body><div id="root"></div></body></html>' })
    requests.push(r.request().url())
    return r.abort()
  })
  await page.goto(origin + scene)
  await page.addStyleTag({ content: css })
  if (fs.existsSync(path.join(__dirname, variant + '.css'))) await page.addStyleTag({ content: fs.readFileSync(path.join(__dirname, variant + '.css'), 'utf8') })
  await page.evaluate(({ item, queue, failed }) => Object.assign(window, { __scene: 'plan', __uid: 'user-a', __init: { items: [item], failed, viewerId: 'user-a' }, __snapQueue: queue, __reads: [], __writes: [], __pushes: [], __userDelay: 0, __saveDelay: 250, __saveInputs: [] }), { item, queue, failed })
  await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, variant + '.js'), 'utf8') })
  await page.getByTestId('plan-heading').waitFor()
  return { page, errors, requests }
}
async function select(page, title) {
  await page.getByRole('tab').nth(1).click()
  await page.locator('button[aria-pressed]').filter({ hasText: title }).first().click()
}
const add = (page) => page.getByRole('button', { name: /^계획에 담기/ }).first()
async function saved(page, n) {
  await page.waitForFunction((n) => window.__saveCalls?.length === n, n)
  await page.waitForFunction((n) => window.__writes.length === n, n)
  await page.waitForTimeout(60)
}
async function keyboardTrigger(page, id) {
  for (let i = 0; i < 160; i++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate((id) => document.activeElement?.getAttribute('data-testid') === id, id)) { await page.keyboard.press('Enter'); return true }
  }
  return false
}
const active = (page) => page.evaluate(() => document.activeElement?.getAttribute('data-testid'))
async function run(browser, variant, viewport, scene, mode, target) {
  const queue = mode === 'success'
    ? [{ delay: 120, result: { items: [item], failed: false, viewerId: 'user-a' } }]
    : [{ delay: 120, result: mode === 'throw' ? 'throw' : { items: [], failed: true, viewerId: 'user-a' } }]
  const { page, errors, requests } = await setup(browser, variant, viewport, scene, queue)
  const checks = {}
  const record = { variant, viewport, scene, mode, target, checks }
  try {
    await page.evaluate((scene) => { window.__saveMap = { a1: scene === 'warning' || scene === 'focus-success' ? 'false' : 'throw' } }, scene)
    await select(page, 'Article One')
    await add(page).click()
    await saved(page, 1)
    if (scene === 'warning') {
      await select(page, 'Article One')
      await select(page, 'Article Two')
      await add(page).click()
      checks.warning_during_next_batch = await page.getByTestId('plan-batch-recheck').count() === 1
      await saved(page, 2)
      checks.warning_after_next_success = await page.getByTestId('plan-batch-unknown').count() === 1 && (await page.getByTestId('plan-batch-unknown').textContent()).includes('Article One')
      checks.unknown_count_one = await page.getByTestId('plan-batch-unknown-count').count() === 1 && await page.getByTestId('plan-batch-unknown-count').textContent() === '1개'
      await select(page, 'Article One')
      await add(page).click()
      checks.retransmit_zero = await page.evaluate(() => window.__saveCalls.length === 2)
      checks.confirmation_still_available = await page.getByTestId('plan-batch-recheck').count() === 1
    } else {
      if (scene === 'dual-focus') checks.two_independent_controls = await page.getByTestId('plan-batch-recheck').count() === 1 && await page.getByTestId('plan-read-retry').count() === 1
      record.writes_before = await page.evaluate(() => window.__writes.slice())
      checks.keyboard_reached = await keyboardTrigger(page, target)
      await page.waitForFunction(() => window.__reads.includes('snapshot'))
      await page.waitForTimeout(500)
      record.active = await active(page)
      checks.focus_destination = record.active === (mode === 'success' ? 'plan-heading' : target)
      checks.read_once = await page.evaluate(() => window.__reads.filter((x) => x === 'snapshot').length === 1)
      record.writes_after = await page.evaluate(() => window.__writes.slice())
      checks.read_never_writes = JSON.stringify(record.writes_before) === JSON.stringify(record.writes_after)
      if (mode === 'success') checks.warning_cleared = await page.getByTestId('plan-batch-result').count() === 0
      else checks.unknown_retained = await page.getByTestId('plan-batch-recheck').count() === 1
      record.focus_style = await page.evaluate(() => {
        const s = getComputedStyle(document.activeElement)
        return { outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor, boxShadow: s.boxShadow, focusVisible: document.activeElement.matches(':focus-visible') }
      })
      checks.visible_focus = record.focus_style.focusVisible && (record.focus_style.outlineStyle !== 'none' || record.focus_style.boxShadow !== 'none')
    }
    record.calls = await page.evaluate(() => window.__saveCalls.slice())
    checks.only_expected_save = JSON.stringify(record.calls) === JSON.stringify(scene === 'warning' ? ['a1', 'a2'] : ['a1'])
    checks.no_page_errors = errors.length === 0
    checks.no_external_api_requests = requests.every((url) => url.startsWith(origin + 'illustrations/') || url.startsWith(origin + '_next/image?url=%2Fillustrations%2F'))
    if (variant === 'corrected') {
      const button = page.getByTestId('plan-batch-recheck')
      if (await button.count()) checks.touch_target_44 = (await button.boundingBox()).height >= 44
      checks.no_horizontal_overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      record.screenshot = `${scene}-${target ?? 'none'}-${mode}-${viewport.width}.png`
      await page.screenshot({ path: path.join(__dirname, record.screenshot), fullPage: true })
    }
  } catch(e) { record.error = e.message }
  record.errors = errors
  record.unexpected_requests = requests.filter((url) => !url.startsWith(origin + 'illustrations/') && !url.startsWith(origin + '_next/image?url=%2Fillustrations%2F'))
  record.passed = !record.error && Object.values(checks).every(Boolean)
  results.push(record)
  console.log(JSON.stringify({ variant, viewport: viewport.width, scene, mode, target, passed: record.passed, failed: Object.entries(checks).filter(([, pass]) => !pass).map(([key]) => key), error: record.error }))
  await page.close()
}
module.exports = { setup, keyboardTrigger, active }
if (require.main === module) (async () => {
  const browser = await chromium.launch()
  for (const variant of ['corrected', 'baseline', 'mutant-warning', 'mutant-focus']) {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      await run(browser, variant, viewport, 'warning', 'success')
      await run(browser, variant, viewport, 'focus-success', 'success', 'plan-batch-recheck')
      for (const mode of ['failed', 'throw']) for (const target of ['plan-batch-recheck', 'plan-read-retry']) await run(browser, variant, viewport, 'dual-focus', mode, target)
    }
  }
  await browser.close()
  const corrected = results.filter((r) => r.variant === 'corrected')
  const mutations = ['baseline', 'mutant-warning', 'mutant-focus'].map((variant) => ({ variant, expected_failures_observed: results.filter((r) => r.variant === variant && !r.passed).length }))
  const summary = { observed_at: new Date().toISOString(), environment: 'Actual PlanClient and StoryAuthGuard; Auth/actions mocked; route-fulfilled Chromium; network denied; real AuthDB NOT_RUN', corrected_passed: corrected.filter((r) => r.passed).length, corrected_total: corrected.length, mutations, results }
  fs.writeFileSync(path.join(__dirname, 'browser-results.json'), JSON.stringify(summary, null, 2))
  const expected = corrected.length === 12 && corrected.every((r) => r.passed) && mutations.every((m) => m.expected_failures_observed > 0)
  console.log(JSON.stringify({ corrected_passed: summary.corrected_passed, corrected_total: summary.corrected_total, mutations, expected }))
  if (!expected) process.exitCode = 1
})().catch((error) => { console.error(error); process.exitCode = 1 })
