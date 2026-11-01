// output/claude-team/diagnostic-unknown-words/harness/check-http.mjs
// T-0332 PC 1280/1440 검증 — dist 를 실제 http://127.0.0.1 정적 서버로 내보내고 Playwright chromium 으로
// 실제 DiagnosticClient 의 시작 → 답 → 제출 → 결과를 키보드로 조작한다. 인증 · 전송은 entry 의 대역이다.
// `--baseline` = 기준(171f97d73) 빌드에서 결과 화면에 단어 목록 · 검색 링크가 없음을 기록만 한다.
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
const LONG = 'antidisestablishmentarianismcharacteristically'
const href = (w) => `/wordvault/browse?${new URLSearchParams({ q: w })}`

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
    window.__io = { fetch: 0, xhr: 0, beacon: 0, nav: 0 }
    const f = window.fetch; window.fetch = (...a) => { window.__io.fetch++; return f(...a) }
    const o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (...a) { window.__io.xhr++; return o.apply(this, a) }
    navigator.sendBeacon = () => { window.__io.beacon++; return true }
    document.addEventListener('click', (e) => { if (e.target.closest('a')) { e.preventDefault(); window.__io.nav++ } }, true)
  })
  await page.goto(url)
  await page.waitForSelector('text=어휘 진단')

  const io = () => page.evaluate(() => ({ ...window.__io, insert: window.__db.insert, rpc: window.__db.rpc.length, pushes: window.__pushes.length }))
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const transparent = (c) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const m = cs.boxShadow === 'none' ? null : cs.boxShadow.match(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+([\d.]+)px)?/)
    const shadow = !!m && !transparent(m[1]) && (parseFloat(m[4]) > 0 || parseFloat(m[5] ?? '0') > 0)
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: (el.textContent || '').trim(), href: el.getAttribute('href'), expanded: el.getAttribute('aria-expanded'), visible: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, h: r.height, w: r.width }
  })
  const strictFocus = async (name, match) => {
    const f = await focusInfo()
    ok(name, match(f) && f.visible && f.h >= 44 && f.w >= 44, f)
    return f
  }
  /** Tab 으로 조건에 맞는 요소까지 — 마우스 없이 */
  const tabTo = async (match, limit = 80) => {
    for (let i = 0; i < limit; i++) {
      await page.keyboard.press('Tab')
      if (match(await focusInfo())) return true
    }
    return false
  }
  const toggleSel = '[data-testid="diag-unknown-toggle"]'
  const vaultHrefs = () => page.$$eval('a[href^="/wordvault/browse"]', (as) => as.map((a) => a.getAttribute('href')))

  /** 진단 하나를 키보드로 끝까지 — answers[i] true = 알아요 */
  async function run(goal, answers) {
    await page.waitForSelector(`text=${goal}`)
    const row = page.locator('section[aria-label="목표별 진단"] > div > div').filter({ hasText: goal })
    await row.getByRole('button', { name: '시작', exact: true }).focus()
    await page.keyboard.press('Enter')
    for (const knew of answers) {
      await page.waitForSelector('text=이 단어의 뜻을 알고 있나요?')
      await page.getByRole('button', { name: knew ? '알아요' : '모릅니다' }).focus()
      await page.keyboard.press('Enter')
    }
    await page.waitForSelector('text=진단 완료 · 내 수준은')
  }

  // 1 첫 진단 — 모름 4(공백 1 · 같은 표면 2 포함) · 앎 1
  await run('수능 준비', [false, true, false, false, false])
  if (baseline) {
    const body = await page.evaluate(() => document.body.innerText)
    results.viewports[width] = {
      results_screen: body.includes('진단 완료'),
      improve_point_present: body.includes('진단에서 모른 단어를 단어장에 담아 반복 학습하세요.'),
      unknown_section_count: await page.$$eval('[data-testid="diag-unknown"]', (n) => n.length),
      wordvault_links: await vaultHrefs(),
      diagnostic_words_on_result_screen: ['resilient', LONG].filter((w) => body.includes(w)),
      errors,
    }
    await page.screenshot({ path: path.join(out, `baseline-${width}-results.png`), fullPage: true })
    await page.close()
    continue
  }

  ok('existing level/confidence kept', (await page.textContent('body')).includes('L4') && (await page.textContent('body')).includes('정답률 72%'))
  ok('existing improve point kept', (await page.textContent('body')).includes('진단에서 모른 단어를 단어장에 담아 반복 학습하세요.'))
  ok('own-response label, not score', /내 응답/.test(await page.textContent('[data-testid="diag-unknown"]')))
  let t = await page.$eval(toggleSel, (b) => ({ expanded: b.getAttribute('aria-expanded'), text: b.textContent.trim(), controls: b.getAttribute('aria-controls') }))
  ok('collapsed by default · count = unique non-blank unknown surfaces (2)', t.expanded === 'false' && t.text.includes('2개'), t)
  ok('no links before explicit expand', (await vaultHrefs()).length === 0)
  await page.screenshot({ path: path.join(out, `pc-${width}-collapsed.png`), fullPage: true })

  const before = await io()
  ok('keyboard reaches toggle', await tabTo((f) => f.expanded !== null))
  await strictFocus('toggle strict focus', (f) => f.tag === 'BUTTON' && f.expanded === 'false')
  await page.keyboard.press('Enter')
  t = await page.$eval(toggleSel, (b) => ({ expanded: b.getAttribute('aria-expanded'), controls: b.getAttribute('aria-controls') }))
  ok('Enter expands · aria-controls points at list', t.expanded === 'true' && (await page.$(`#${t.controls}`)) !== null, t)
  ok('reading order · dedupe · blank skipped · helper hrefs', JSON.stringify(await vaultHrefs()) === JSON.stringify([href('resilient'), href(LONG)]), await vaultHrefs())
  ok('honest link label', (await page.$$eval('a[href^="/wordvault/browse"]', (as) => as.map((a) => a.textContent))).every((x) => x.includes('내 단어장에서 찾기')))
  await page.keyboard.press('Tab')
  await strictFocus('first link strict focus', (f) => f.tag === 'A' && f.href === href('resilient'))
  await page.keyboard.press('Tab')
  await strictFocus('long-word link strict focus', (f) => f.tag === 'A' && f.href === href(LONG))
  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth - window.innerWidth,
    links: [...document.querySelectorAll('a[href^="/wordvault/browse"]')].map((a) => a.scrollWidth - a.clientWidth),
  }))
  ok('long word: no horizontal overflow', overflow.doc <= 0 && overflow.links.every((d) => d <= 0), overflow)
  await page.screenshot({ path: path.join(out, `pc-${width}-expanded-focus.png`), fullPage: true })
  await page.keyboard.press('Enter')
  const afterSelect = await io()
  ok('expand + select: no fetch/xhr/beacon/insert/rpc/router', ['fetch', 'xhr', 'beacon', 'insert', 'rpc', 'pushes'].every((k) => afterSelect[k] === before[k]) && afterSelect.nav === before.nav + 1, { before, afterSelect })

  // 2 같은 결과 다시 그리기(레벨 안내 열고 닫기) — 펼침 유지
  await page.getByRole('button', { name: '이 레벨이 뭔가요?' }).click()
  await page.keyboard.press('Escape')
  ok('same-source rerender keeps expanded', (await page.$eval(toggleSel, (b) => b.getAttribute('aria-expanded'))) === 'true' && (await vaultHrefs()).length === 2)

  // 3 새 진단(모두 앎) — 이전 단어가 한 번도 다시 붙지 않는다
  await page.evaluate(() => {
    window.__stale = []
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue
        for (const a of [n, ...n.querySelectorAll('a')]) if (a.matches?.('a[href^="/wordvault/browse"]')) window.__stale.push(a.getAttribute('href'))
        // 문항 카드(다시 푸는 같은 진단)는 대상이 아니다 — 결과의 단어 목록 영역 안에 옛 낱말이 붙는지만 본다
        if (n.closest('[data-testid="diag-unknown"]') && /resilient|antidisestablishment/.test(n.textContent)) window.__stale.push('text:' + n.textContent.slice(0, 40))
      }
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole('button', { name: '다른 진단 받기' }).focus()
  await page.keyboard.press('Enter')
  await run('토익·직장 영어', [true, true])
  const sec = await page.textContent('[data-testid="diag-unknown"]')
  ok('known-only: truthful no-unknown message, no toggle/link', sec.includes('「모릅니다」로 답한 단어가 없어요') && (await page.$(toggleSel)) === null && (await vaultHrefs()).length === 0, sec)
  ok('no old words shown after replacement', (await page.evaluate(() => window.__stale)).length === 0, await page.evaluate(() => window.__stale))
  await page.screenshot({ path: path.join(out, `pc-${width}-known-only.png`), fullPage: true })

  // 4 다시 첫 진단을 다른 답으로 — 펼침은 새 결과에서 접힌 채로 시작
  await page.getByRole('button', { name: '다른 진단 받기' }).focus()
  await page.keyboard.press('Enter')
  await run('수능 준비', [true, false, true, true, true])
  t = await page.$eval(toggleSel, (b) => ({ expanded: b.getAttribute('aria-expanded'), text: b.textContent.trim() }))
  ok('replacement result starts collapsed with new count (1)', t.expanded === 'false' && t.text.includes('1개'), t)
  ok('replacement: still no old words/links appeared', (await page.evaluate(() => window.__stale)).length === 0, await page.evaluate(() => window.__stale))
  await page.focus(toggleSel)
  await page.keyboard.press('Space')
  ok('Space expands → only new unknown', JSON.stringify(await vaultHrefs()) === JSON.stringify([href('void')]), await vaultHrefs())
  await page.screenshot({ path: path.join(out, `pc-${width}-replacement.png`), fullPage: true })

  // 5 계정 전환 — 결과 · 단어 목록이 사라진다
  await page.evaluate(() => window.__auth('user-b'))
  await page.waitForSelector('[data-testid="diag-auth-changed"]')
  const body = await page.evaluate(() => document.body.innerText)
  ok('account change hides list and words', (await page.$('[data-testid="diag-unknown"]')) === null && !body.includes('void') && (await vaultHrefs()).length === 0)
  const fin = await io()
  ok('writes only through transport doubles (3 inserts · 3 analyze rpc)', fin.insert === 3 && fin.rpc === 3 && fin.fetch === 0 && fin.xhr === 0, fin)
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
