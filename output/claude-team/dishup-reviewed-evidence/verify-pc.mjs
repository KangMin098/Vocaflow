// output/claude-team/dishup-reviewed-evidence/verify-pc.mjs
// PC 1280/1440 controlled fixture check: real MeaningEvidence fed by real-helper receipts, plus the composed DcpPlayer path.
// Every request outside the fixture origin is aborted and counted; storage writes and beacons are counted. No login, DB or live grade.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const req = createRequire(resolve(here, '../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')
const receipts = JSON.parse(readFileSync(resolve(here, 'receipts.json'), 'utf8'))
const ORIGIN = 'http://fixture.local'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }

const browser = await chromium.launch()
const results = []
let failures = 0
const check = (row, name, ok, detail) => { row.checks.push({ name, ok, detail }); if (!ok) failures++ }

for (const width of [1280, 1440]) {
  for (let i = 0; i < receipts.length; i++) {
    for (const mode of ['direct', 'composed']) {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      const foreign = []
      await page.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin !== ORIGIN) { foreign.push(url.href); return route.abort() }
        const file = resolve(here, 'dist', url.pathname === '/' ? 'index.html' : url.pathname.slice(1))
        return route.fulfill({ status: 200, contentType: TYPES[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
      })
      await page.addInitScript(() => {
        const c = { fetch: 0, xhr: 0, beacon: 0, storage: 0 }
        window.__io = c
        const f = window.fetch; window.fetch = (...a) => { c.fetch++; return f(...a) }
        const o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (...a) { c.xhr++; return o.apply(this, a) }
        navigator.sendBeacon = () => { c.beacon++; return true }
        const s = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { c.storage++; return s.apply(this, a) }
      })
      const r = receipts[i]
      const row = { width, item: r.item.id, type: r.item.type, mode, checks: [] }
      await page.goto(`${ORIGIN}/?i=${i}&mode=${mode}`)
      if (mode === 'composed') {
        await page.locator('button', { hasText: r.item.payload.choices[0] }).first().focus()
        await page.keyboard.press('Enter')
        const submit = page.getByRole('button', { name: /제출|확인/ }).first()
        await submit.focus(); await page.keyboard.press('Enter')
        await page.waitForTimeout(300)
        const calls = await page.evaluate(() => window.__calls)
        check(row, 'grade double called once', calls.grade === 1 && !calls.defaultGrade, calls)
        const shown = await page.getByTestId('meaning-reviewed-evidence').count()
        row.composedReviewedEvidenceSections = shown
        // Observed gap, not a pass condition: DcpPlayer mounts MeaningEvidence only for MEANING_EVIDENCE_TYPES.
        row.checks.push({ name: 'composed comparison rendered (observation)', ok: shown > 0, detail: { shown }, observation: true })
      } else {
        const quotes = r.reviewedEvidence.quotes
        const sentence = page.getByTestId('meaning-evidence-list').getByRole('button').first()
        const learner = (await sentence.textContent()).trim()
        await sentence.focus(); await page.keyboard.press('Enter')
        check(row, 'learner sentence pressed by keyboard', (await sentence.getAttribute('aria-pressed')) === 'true', learner)
        const toggle = page.getByTestId('meaning-reviewed-toggle')
        check(row, 'comparison collapsed by default', (await toggle.getAttribute('aria-expanded')) === 'false' && (await page.getByTestId('meaning-reviewed-quote').count()) === 0, null)
        await toggle.focus(); await page.keyboard.press('Enter')
        check(row, 'toggle expands via keyboard', (await toggle.getAttribute('aria-expanded')) === 'true', null)
        check(row, 'learner sentence shown', (await page.getByTestId('meaning-reviewed-learner').textContent()) === learner, learner)
        check(row, 'support 1 exact quote', (await page.getByTestId('meaning-reviewed-quote').textContent()) === quotes[0], quotes[0])
        const second = page.getByRole('group', { name: '근거 예시 선택' }).getByRole('button').nth(1)
        await second.focus(); await page.keyboard.press('Space')
        check(row, 'support 2 exact quote via Space', (await page.getByTestId('meaning-reviewed-quote').textContent()) === quotes[1] && (await second.getAttribute('aria-pressed')) === 'true', quotes[1])
        const focusRing = await page.evaluate(() => { const el = document.activeElement; const s = getComputedStyle(el); return { h: el.getBoundingClientRect().height, shadow: s.boxShadow } })
        check(row, 'focused control >=44px with visible ring', focusRing.h >= 44 && focusRing.shadow !== 'none', focusRing)
        const small = await page.evaluate(() => [...document.querySelectorAll('button')].map(b => b.getBoundingClientRect().height).filter(h => h > 0 && h < 44).length)
        check(row, 'all buttons >=44px', small === 0, { small })
        await page.screenshot({ path: resolve(here, `pc-${width}-${r.item.type}.png`), fullPage: true })
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      check(row, 'no horizontal overflow', overflow <= 0, { overflow })
      const io = await page.evaluate(() => ({ ...window.__io, ...window.__calls }))
      const extraGrade = mode === 'composed' ? io.grade - 1 : io.grade
      check(row, 'comparison-caused extra calls 0', io.fetch === 0 && io.xhr === 0 && io.beacon === 0 && io.storage === 0 && extraGrade === 0 && io.cause === 0 && !io.defaultGrade && !io.defaultCause && foreign.length === 0, { ...io, foreign })
      results.push(row)
      await page.close()
    }
  }
}
await browser.close()
writeFileSync(resolve(here, 'pc-results.json'), JSON.stringify({ observed_at: new Date().toISOString(), failures, results }, null, 2))
console.log(JSON.stringify(results.map(r => ({ w: r.width, t: r.type, m: r.mode, fail: r.checks.filter(c => !c.ok && !c.observation).map(c => c.name), obs: r.composedReviewedEvidenceSections })), null, 0))
console.log('FAILURES', failures)
process.exit(failures ? 1 : 0)
