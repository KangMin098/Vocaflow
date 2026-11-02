// output/claude-team/dictation-one-missed-retry/harness/prove-setup.mjs
// E01 — 실제 Results 의 묶음 1번(itemIdx 1) 행 클릭이 만든 봉투를 실제 resolveMissedRetrySource(통제 client)에 넣는다.
// 출처: file://(pathToFileURL) · PC 1280. 결과 setup-proof.json.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../../..')
const { chromium } = createRequire(resolve(root, 'node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/package.json'))('playwright')
const BUNDLED = 'She opened the door. Then she waited, quietly.'
const EXPECT_NAV = '/dictate/setup?retry=missed&from=%2Ftext%2Ft-9%3Fmode%3Dread%26unit%3D2%23s3'
const origin = pathToFileURL(resolve(here, 'dist', 'index.html')).href
const b = await chromium.launch()
const page = await b.newPage({ viewport: { width: 1280, height: 900 } })
await page.goto(origin + '?sessionId=session-a&from=' + encodeURIComponent('/text/t-9?mode=read&unit=2#s3'))
await page.waitForSelector('[data-testid="attempt-retry-one"]')
await page.locator('[data-testid="attempt-retry-one"]').first().click()
const raw = await page.evaluate(() => sessionStorage.getItem('vocaflow:dictation:retry-missed'))
const nav = await page.evaluate(() => window.__nav)
const r = await page.evaluate(() => window.__resolveSetup('actor-a'))
const other = await page.evaluate(() => window.__resolveSetup('actor-b').then((x) => x.src))
await b.close()
const texts = (r.src?.sentences ?? []).map((s) => s.text)
const checks = {
  envelope_owner_bound: JSON.parse(raw).ownerId === 'actor-a' && JSON.parse(raw).v === 2,
  nav_once_nested_from: nav.length === 1 && nav[0] === EXPECT_NAV,
  resolved_exactly_item1_intact: texts.length === 1 && texts[0] === BUNDLED,
  excludes_other_items: !texts.some((t) => t.includes('The sun rose') || t.includes('Birds sang')),
  keepAll_equivalent: JSON.stringify(r.src?.sentences) === JSON.stringify(r.keepAllRef?.sentences),
  other_account_gets_null: other === null,
}
const pass = Object.values(checks).every(Boolean)
writeFileSync(resolve(here, '..', 'setup-proof.json'), JSON.stringify({ origin: 'file://', page: origin.replace(/^.*\/output\//, 'output/'), envelope: JSON.parse(raw), nav, resolved: r.src, controlledClientCalls: r.calls, checks, pass }, null, 2))
console.log(pass ? 'PASS' : 'FAIL', JSON.stringify(checks))
process.exit(pass ? 0 : 1)
