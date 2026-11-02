// T-0418 E01 — actual Next reopen journey (real next dev server, real next/link + App Router, hydrated).
// Supabase boundary = synthetic local HTTP mock (mock-supabase.mjs, port 54418); no real Auth/DB.
// error → unavailable view → read restored → activate the real reopen Link immediately (click / Enter) → fresh read + normal preview at same URL.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-scripts-article/apps/web/package.json')('@playwright/test')
const [O] = process.argv.slice(2)
const BASE = 'http://localhost:3418', MOCK = 'http://localhost:54418'
const ID = 'a0000000-0000-4000-8000-000000000418', URL_ = `${BASE}/library/scripts/${ID}`
const ctl = async (q) => (await fetch(`${MOCK}/__ctl?${q}`)).json()
const browser = await chromium.launch()
const results = {}
let ok = true
for (const how of ['click', 'enter']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  const docNavs = []; page.on('framenavigated', (f) => { if (f === page.mainFrame()) docNavs.push(f.url()) })
  const rscReqs = []; page.on('request', (r) => { if (r.headers()['rsc'] === '1' || r.url().includes('_rsc=')) rscReqs.push(r.url()) })
  await ctl('mode=error&reset=1')
  await page.goto(URL_, { waitUntil: 'networkidle' })
  const unavailable = await page.getByTestId('article-unavailable').isVisible()
  const alertText = await page.locator('h1[role="alert"]').innerText()
  const hydrated = await page.evaluate(() => !!(window.next && window.next.router) || !!document.querySelector('script[src*="_next/static"]'))
  const readsAtError = (await ctl('')).articleReads.length
  const retry = page.getByTestId('article-unavailable-retry')
  const href = await retry.getAttribute('href')
  // restore the read, then activate the real Link immediately
  await ctl('mode=ok')
  const navsBefore = docNavs.length, rscBefore = rscReqs.length
  if (how === 'click') await retry.click()
  else { await retry.focus(); const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid')); if (focused !== 'article-unavailable-retry') throw new Error('focus not on retry'); await page.keyboard.press('Enter') }
  let arrived = false
  try { await page.getByRole('heading', { name: 'Synthetic Recovered Article' }).waitFor({ timeout: 60_000 }); arrived = true } catch {}
  const st = await ctl('')
  const after = {
    arrivedPreview: arrived,
    unavailableGone: !(await page.getByTestId('article-unavailable').isVisible().catch(() => false)),
    sameUrl: page.url() === URL_,
    finalUrl: page.url(),
    articleReadsTotal: st.articleReads.length,
    freshReadsAfterActivation: st.articleReads.slice(readsAtError).map((r) => r.mode),
    rscRequestsDuringReopen: rscReqs.length - rscBefore,
    documentNavigationsDuringReopen: docNavs.length - navsBefore,
    pageErrors: errors,
  }
  const pass = unavailable && arrived && after.unavailableGone && after.sameUrl && after.freshReadsAfterActivation.includes('ok') && errors.length === 0
  ok &&= pass
  results[how] = { initial: { unavailable, alertText, retryHref: href, hydratedNextAssets: hydrated, articleReadsAtError: readsAtError }, after, pass }
  await page.screenshot({ path: `${O}/e01-${how}-arrived.png`, fullPage: false })
  await page.close()
}
await browser.close()
writeFileSync(`${O}/e01-reopen-journey.json`, JSON.stringify({
  environment: 'next dev (Next 14.2, this worktree b8fdcb47 code, unchanged) on :3418; NEXT_PUBLIC_SUPABASE_URL → synthetic mock :54418; no .env in worktree, so no real Supabase/Auth reachable; chromium via @playwright/test',
  journey: 'error → unavailable → mock restored → immediate real Link activation (click, Enter) → fresh library_articles read + normal preview heading at same URL',
  results, pass: ok }, null, 2))
console.log(JSON.stringify(results, null, 1)); process.exit(ok ? 0 : 1)
