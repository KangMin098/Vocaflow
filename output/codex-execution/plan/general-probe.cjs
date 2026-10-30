// output/codex-execution/plan/general-probe.cjs
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const req = createRequire(path.resolve(__dirname, '../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')
const { setup, keyboardTrigger, active } = require('./probe.cjs')
;(async () => {
  const browser = await chromium.launch()
  const results = []
  for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
    for (const mode of ['failed', 'throw']) {
      const { page, errors } = await setup(browser, 'corrected', viewport, 'general-only', [{ delay: 150, result: mode === 'throw' ? 'throw' : { items: [], failed: true, viewerId: 'user-a' } }], true)
      await page.evaluate(() => { window.__retryBefore = document.querySelector('[data-testid="plan-read-retry"]') })
      const keyboard = await keyboardTrigger(page, 'plan-read-retry')
      await page.waitForFunction(() => document.querySelector('[data-testid="plan-read-retry"]').disabled)
      await page.waitForTimeout(500)
      const result = { viewport, mode, keyboard, active: await active(page), same_dom_node: await page.evaluate(() => window.__retryBefore === document.querySelector('[data-testid="plan-read-retry"]')), read_once: await page.evaluate(() => window.__reads.filter((x) => x === 'snapshot').length === 1), writes_zero: await page.evaluate(() => window.__writes.length === 0), errors }
      result.passed = keyboard && result.active === 'plan-read-retry' && result.same_dom_node && result.read_once && result.writes_zero && errors.length === 0
      results.push(result)
      await page.close()
    }
  }
  await browser.close()
  fs.writeFileSync(path.join(__dirname, 'general-browser-results.json'), JSON.stringify({ observed_at: new Date().toISOString(), results }, null, 2))
  console.log(JSON.stringify(results))
  if (results.some((r) => !r.passed)) process.exitCode = 1
})().catch((error) => { console.error(error); process.exitCode = 1 })
