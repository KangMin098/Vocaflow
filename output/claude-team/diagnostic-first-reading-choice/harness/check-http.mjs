// output/claude-team/diagnostic-first-reading-choice/harness/check-http.mjs
// T-0338 PC 1280/1440 — 실제 DiagnosticClient 를 http://127.0.0.1 에서 키보드로 돌린다(인증 · 전송 · next/link 는 대역).
// `--baseline` = 기준(1e18fb170) 빌드에서 영역 결과의 CTA 구성만 기록한다.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const baseline = process.argv.includes('--baseline')
const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.resolve(here, '..')
const web = path.resolve(here, '../../../../apps/web')
const { chromium } = createRequire(path.join(web, 'package.json'))('@playwright/test')
const dist = path.join(here, 'dist')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }
const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html')
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`
const url = `${origin}/index.html`

const results = { mode: baseline ? 'baseline' : 'change', url, observed_at: new Date().toISOString(), viewports: {} }
const browser = await chromium.launch()
let failed = 0

for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const checks = []
  const ok = (name, pass, detail) => { checks.push({ name, pass: !!pass, detail }); if (!pass) failed++ }
  const external = []
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(origin)) return route.continue()
    external.push(route.request().url()); return route.abort()
  })
  await page.addInitScript(() => {
    window.__io = { fetch: 0, xhr: 0, beacon: 0, nav: [] }
    const f = window.fetch; window.fetch = (...a) => { window.__io.fetch++; return f(...a) }
    const o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (...a) { window.__io.xhr++; return o.apply(this, a) }
    navigator.sendBeacon = () => { window.__io.beacon++; return true }
    document.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); window.__io.nav.push(a.getAttribute('href')) } }, true)
  })
  await page.goto(url)
  await page.waitForSelector('text=어휘 진단')

  const io = () => page.evaluate(() => ({ fetch: window.__io.fetch, xhr: window.__io.xhr, beacon: window.__io.beacon, nav: [...window.__io.nav], insert: window.__db.insert, rpc: window.__db.rpc.length, pushes: [...window.__pushes] }))
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const transparent = (c) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const m = cs.boxShadow === 'none' ? null : cs.boxShadow.match(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+([\d.]+)px)?/)
    const shadow = !!m && !transparent(m[1]) && (parseFloat(m[4]) > 0 || parseFloat(m[5] ?? '0') > 0)
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: (el.textContent || '').trim(), href: el.getAttribute('href'), testid: el.getAttribute('data-testid'), visible: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, h: r.height, w: r.width }
  })
  const tabTo = async (match, limit = 80) => {
    for (let i = 0; i < limit; i++) {
      await page.keyboard.press('Tab')
      if (match(await focusInfo())) return true
    }
    return false
  }
  const link = '[data-testid="diag-first-reading"]'
  const scriptsLinks = () => page.$$eval('a[href*="/library/scripts"]', (as) => as.map((a) => ({ href: a.getAttribute('href'), prefetch: a.getAttribute('data-prefetch') })))

  async function startGoal(goal) {
    await page.waitForSelector(`text=${goal}`)
    const row = page.locator('section[aria-label="목표별 진단"] > div > div').filter({ hasText: goal })
    await row.getByRole('button', { name: '시작', exact: true }).focus()
    await page.keyboard.press('Enter')
  }
  async function answer(answers) {
    for (const knew of answers) {
      await page.waitForSelector('text=이 단어의 뜻을 알고 있나요?')
      ok('no reading link during question', (await scriptsLinks()).length === 0)
      await page.getByRole('button', { name: knew ? '알아요' : '모릅니다' }).focus()
      await page.keyboard.press('Enter')
    }
    await page.waitForSelector('text=진단 완료 · 내 수준은')
  }

  // 1 영역(track) 진단 성공 결과
  await startGoal('수능 준비')
  await answer([false, true, false, false, false])
  if (baseline) {
    const body = await page.evaluate(() => document.body.innerText)
    results.viewports[width] = {
      track_result: true,
      library_scripts_links: await scriptsLinks(),
      another_diagnostic_cta: body.includes('다른 진단 받기'),
      level_fit_note: body.includes('어휘 진단과는 별개예요'),
      unknown_words_section: (await page.$$('[data-testid="diag-unknown"]')).length,
      errors,
    }
    await page.screenshot({ path: path.join(out, `baseline-${width}-track-result.png`), fullPage: true })
    await page.close()
    continue
  }
  const before = await io()
  ok('track result: exactly one native link to /library/scripts, prefetch=false', JSON.stringify(await scriptsLinks()) === JSON.stringify([{ href: '/library/scripts', prefetch: 'false' }]), await scriptsLinks())
  ok('honest note: separate from vocab diagnosis, not level-fit', (await page.textContent('[data-testid="diag-first-reading-note"]')).includes('읽기 수준 추천이 아니라'))
  ok('another-diagnostic CTA kept', (await page.$$('button:has-text("다른 진단 받기")')).length === 1)
  ok('T-0332 unknown-word section kept', (await page.$$('[data-testid="diag-unknown-toggle"]')).length === 1)
  ok('tab order: another diagnostic → reading link', await tabTo((f) => f.text === '다른 진단 받기'))
  await page.keyboard.press('Tab')
  const f = await focusInfo()
  ok('reading link strict focus ≥44px', f.testid === 'diag-first-reading' && f.href === '/library/scripts' && f.visible && f.h >= 44 && f.w >= 44, f)
  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth - window.innerWidth,
    note: (() => { const n = document.querySelector('[data-testid="diag-first-reading-note"]'); return n.scrollWidth - n.clientWidth })(),
    link: (() => { const n = document.querySelector('[data-testid="diag-first-reading"]'); return n.scrollWidth - n.clientWidth })(),
  }))
  ok('no horizontal overflow (copy · link)', overflow.doc <= 0 && overflow.note <= 0 && overflow.link <= 0, overflow)
  await page.screenshot({ path: path.join(out, `pc-${width}-track-link-focus.png`), fullPage: true })
  await page.keyboard.press('Enter')
  const after = await io()
  ok('Enter on link: native nav to exact href only — no fetch/xhr/beacon/insert/rpc/router push', JSON.stringify(after.nav) === JSON.stringify([...before.nav, '/library/scripts']) && ['fetch', 'xhr', 'beacon', 'insert', 'rpc'].every((k) => after[k] === before[k]) && after.pushes.length === before.pushes.length, { before, after })
  ok('one diagnostic = one insert + one analyze rpc (render/link add none)', after.insert === 1 && after.rpc === 1, after)

  // 2 다른 진단 받기 → 기본 진단: 추천 · 첫 카드 경로 그대로, 읽기 링크 없음
  await page.focus('button:has-text("다른 진단 받기")')
  await page.keyboard.press('Enter')
  await page.waitForSelector('text=진단 시작')
  ok('another diagnostic: back to start, result/link cleared', (await scriptsLinks()).length === 0 && (await page.$$('[data-testid="diag-unknown"]')).length === 0)
  await page.getByRole('button', { name: '진단 시작' }).first().focus()
  await page.keyboard.press('Enter')
  await answer([true, false])
  const body = await page.evaluate(() => document.body.innerText)
  ok('base result: no reading link, existing no-recommendation CTA kept', (await scriptsLinks()).length === 0 && body.includes('오늘 할 일 보러 가기'), await scriptsLinks())
  await page.screenshot({ path: path.join(out, `pc-${width}-base-result.png`), fullPage: true })

  // 3 영역 결과에서 계정 바뀜 → 링크 사라짐
  await page.evaluate(() => window.__auth('user-b'))
  await page.waitForSelector('[data-testid="diag-auth-changed"]')
  ok('changed account: no reading link', (await scriptsLinks()).length === 0)
  ok('no external requests', external.length === 0, external)
  ok('no page errors', errors.length === 0, errors)
  results.viewports[width] = { checks, pass: checks.filter((c) => c.pass).length, fail: checks.filter((c) => !c.pass).length }
  await page.close()
}
await browser.close()
server.close()
results.failed = failed
fs.writeFileSync(path.join(out, baseline ? 'baseline-http-results.json' : 'pc-http-results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(baseline ? results : { failed, viewports: Object.fromEntries(Object.entries(results.viewports).map(([k, v]) => [k, { pass: v.pass, fail: v.fail, failing: v.checks.filter((c) => !c.pass).map((c) => c.name) }])) }, null, 2))
process.exit(failed ? 1 : 0)
