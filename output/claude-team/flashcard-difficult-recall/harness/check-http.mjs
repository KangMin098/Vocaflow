// output/claude-team/flashcard-difficult-recall/harness/check-http.mjs
// T-0326 PC 1280/1440 검증 — dist 를 실제 http://127.0.0.1 정적 서버로 내보내고 Playwright chromium 으로 키보드 조작한다.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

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

const results = { url, observed_at: new Date().toISOString(), viewports: {} }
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
    window.__io = { fetch: 0, xhr: 0, storage: 0, beacon: 0 }
    const f = window.fetch; window.fetch = (...a) => { window.__io.fetch++; return f(...a) }
    const o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (...a) { window.__io.xhr++; return o.apply(this, a) }
    const s = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { window.__io.storage++; return s.apply(this, a) }
    navigator.sendBeacon = () => { window.__io.beacon++; return true }
    document.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault() }, true)
  })
  await page.goto(url)
  await page.waitForSelector('text=어려웠던 단어')

  const section = () => page.evaluate(() => {
    const h = [...document.querySelectorAll('h3')].find((n) => n.textContent.includes('어려웠던 단어'))
    return h.parentElement.outerHTML
  })
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const transparent = (c) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const shadow = cs.boxShadow !== 'none' && /(\d+(\.\d+)?)px\s+(\d+(\.\d+)?)px\s+(\d+(\.\d+)?)px(\s+(\d+(\.\d+)?)px)?/.test(cs.boxShadow) &&
      (() => { const m = cs.boxShadow.match(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+([\d.]+)px)?/); return m && !transparent(m[1]) && (parseFloat(m[4]) > 0 || parseFloat(m[5] ?? '0') > 0) })()
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: (el.textContent || '').trim(), id: el.id, aria: el.getAttribute('aria-label'), value: el.value, visible: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, h: r.height, w: r.width }
  })
  const strictFocus = async (name, match) => {
    const f = await focusInfo()
    ok(name, match(f) && f.visible && f.h >= 44, f)
    return f
  }

  // 1 기본 목록 — 기존 뜻·조회 링크 그대로, 회상 버튼은 뜻 있는 단어만
  const hrefs = await page.$$eval('a[href^="/wordvault/browse"]', (as) => as.map((a) => a.getAttribute('href')))
  ok('lookup hrefs unchanged', JSON.stringify(hrefs) === JSON.stringify(['resilient', 'void', 'context'].map((q) => `/wordvault/browse?q=${q}&from=${encodeURIComponent('/text/T?mode=read#s3')}`)), hrefs)
  let html = await section()
  ok('default list shows meanings', html.includes('회복력 있는') && html.includes('맥락'))
  ok('recall buttons only for words with meaning', (await page.$$('button:has-text("다시 떠올리기")')).length === 2)
  ok('empty meaning: honest unavailable', html.includes('등록된 뜻이 없어 연습할 수 없어요'))
  ok('no button nested in link', await page.$$eval('a button', (b) => b.length === 0))
  await page.screenshot({ path: path.join(out, `pc-${width}-list.png`), fullPage: true })

  // 2 키보드로 w1 회상 시작 → 초안 입력에 초점, 섹션의 모든 뜻 숨김
  await page.focus('a[href^="/wordvault/browse?q=resilient"]')
  await page.keyboard.press('Tab')
  await strictFocus('Tab reaches w1 recall button (visible focus, 44px)', (f) => f.aria === 'resilient 뜻 다시 떠올리기 (채점 없음)')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-testid="difficult-recall-panel"]')
  await strictFocus('start focuses optional draft input', (f) => f.id === 'difficult-recall-draft')
  html = await section()
  ok('active: all section meanings hidden (incl. attributes)', !html.includes('회복력 있는') && !html.includes('맥락'), html.length)
  ok('active: unscored label visible', html.includes('채점하지 않는 추가 연습') && html.includes('점수·복습 일정에 반영되지 않아요'))
  ok('active: optional draft label visible', await page.isVisible('label[for="difficult-recall-draft"]:has-text("선택")'))

  // 3 초안(이스케이프 확인) → Tab → Space 로 확인 비교
  await page.keyboard.type('<b>x</b> 회복' + 'z'.repeat(80))
  const val = await page.inputValue('#difficult-recall-draft')
  ok('draft capped at 60 chars', val.length === 60, val.length)
  await page.keyboard.press('Tab')
  await strictFocus('Tab reaches reveal button', (f) => f.text === '뜻 확인하고 비교')
  await page.keyboard.press('Space')
  await page.waitForSelector('[data-testid="difficult-recall-compare"]')
  const cmp = await page.$eval('[data-testid="difficult-recall-compare"]', (n) => ({ text: n.textContent, bold: n.querySelectorAll('b').length }))
  ok('reveal: escaped own draft vs registered meaning', cmp.bold === 0 && cmp.text.includes('<b>x</b> 회복') && cmp.text.includes('등록된 뜻회복력 있는') && cmp.text.includes('내가 떠올린 뜻'), cmp)
  ok('reveal: other words meanings still hidden', !(await section()).includes('맥락'))
  await page.screenshot({ path: path.join(out, `pc-${width}-revealed.png`), fullPage: true })
  await page.keyboard.press('Enter')
  ok('hide keeps same-word draft', !(await page.$('[data-testid="difficult-recall-compare"]')) && (await page.inputValue('#difficult-recall-draft')) === val)
  await page.keyboard.press('Enter')
  ok('re-reveal works', !!(await page.$('[data-testid="difficult-recall-compare"]')))

  // 4 다음 단어 → 빈 초안·가림 상태, 뜻 없는 w2 는 건너뜀, 마지막엔 목록 복귀
  await page.keyboard.press('Tab')
  await strictFocus('Tab reaches next button', (f) => f.text === '다음 단어')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-testid="difficult-recall-panel"]')?.textContent.includes('context'))
  await strictFocus('next focuses empty draft', (f) => f.id === 'difficult-recall-draft' && f.value === '')
  html = await section()
  ok('next word hidden & skips missing meaning', !html.includes('맥락') && !html.includes('void') && html.includes('2/2') && !html.includes('difficult-recall-compare'))
  ok('last word: no next, list-return button', !(await page.$('button:has-text("다음 단어")')) && !!(await page.$('button:has-text("목록으로 돌아가기")')))
  ok('compare without draft says not entered', await (async () => { await page.click('button:has-text("뜻 확인하고 비교")'); return (await page.textContent('[data-testid="difficult-recall-compare"]')).includes('입력하지 않음') })())
  await page.focus('button:has-text("목록으로 돌아가기")')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-testid="difficult-recall-panel"]', { state: 'detached' })
  await strictFocus('close returns focus to actual trigger (w1)', (f) => f.aria === 'resilient 뜻 다시 떠올리기 (채점 없음)')
  ok('list restored with meanings', (await section()).includes('회복력 있는'))

  // 4b 반례(Root 리뷰) — A 에서 잡아 둔 닫기를 다음 단어 B 로 넘어간 뒤 부르면 B 를 닫지 못하고 초점도 끌어가지 않는다
  await page.click('button[aria-label="resilient 뜻 다시 떠올리기 (채점 없음)"]')
  await page.evaluate(() => {
    const props = (el) => el[Object.keys(el).find((k) => k.startsWith('__reactProps$'))]
    window.__closeA = props([...document.querySelectorAll('button')].find((b) => b.textContent === '연습 닫기')).onClick
  })
  await page.click('button:has-text("다음 단어")')
  await page.waitForFunction(() => document.querySelector('[data-testid="difficult-recall-panel"]')?.textContent.includes('context'))
  await page.focus('#difficult-recall-draft')
  await page.evaluate(() => window.__closeA())
  await page.waitForTimeout(50)
  ok('stale close from word A cannot close word B', !!(await page.$('[data-testid="difficult-recall-panel"]')) && (await page.textContent('[data-testid="difficult-recall-panel"]')).includes('context'))
  ok('stale close leaks no focus intent', (await focusInfo()).id === 'difficult-recall-draft')
  await page.focus('button:has-text("목록으로 돌아가기")')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-testid="difficult-recall-panel"]', { state: 'detached' })
  await strictFocus('valid close after counterexample returns focus to trigger', (f) => f.aria === 'resilient 뜻 다시 떠올리기 (채점 없음)')

  // 5 결과 교체 · 낡은 콜백 · 변경 없는 재렌더
  await page.click('button[aria-label="context 뜻 다시 떠올리기 (채점 없음)"]')
  await page.fill('#difficult-recall-draft', 'keep me')
  await page.evaluate(() => document.getElementById('h-rerender').click())
  ok('unchanged rerender preserves state', (await page.inputValue('#difficult-recall-draft')) === 'keep me')
  await page.evaluate(() => {
    const props = (el) => el[Object.keys(el).find((k) => k.startsWith('__reactProps$'))]
    window.__stale = {
      reveal: props([...document.querySelectorAll('button')].find((b) => b.textContent === '뜻 확인하고 비교')).onClick,
      close: props([...document.querySelectorAll('button')].find((b) => b.textContent === '목록으로 돌아가기')).onClick,
      edit: props(document.getElementById('difficult-recall-draft')).onChange,
    }
  })
  const firstPaint = await page.evaluate(() => new Promise((resolve) => {
    const seen = []
    const mo = new MutationObserver(() => { seen.push(!!document.querySelector('[data-testid="difficult-recall-panel"]')) })
    mo.observe(document.body, { subtree: true, childList: true, characterData: true })
    document.getElementById('h-other').click()
    requestAnimationFrame(() => { mo.disconnect(); resolve({ seen, panel: !!document.querySelector('[data-testid="difficult-recall-panel"]') }) })
  }))
  ok('replacement resets before first display (no stale panel frame)', !firstPaint.panel && firstPaint.seen.every((v) => v === false), firstPaint)
  html = await section()
  ok('replacement shows new result list', html.includes('ephemeral') && html.includes('문맥') && !html.includes('resilient'))
  await page.evaluate(() => { window.__stale.reveal(); window.__stale.edit({ target: { value: 'stale' } }); window.__stale.close() })
  await page.waitForTimeout(50)
  ok('stale callbacks cannot mutate new result', !(await page.$('[data-testid="difficult-recall-panel"]')) && (await section()).includes('ephemeral'))
  await page.click('button[aria-label="context 뜻 다시 떠올리기 (채점 없음)"]')
  await page.evaluate(() => { window.__stale.reveal(); window.__stale.edit({ target: { value: 'stale' } }) })
  await page.waitForTimeout(50)
  ok('stale callbacks inert on new active word', (await page.inputValue('#difficult-recall-draft')) === '' && !(await page.$('[data-testid="difficult-recall-compare"]')))
  await page.evaluate(() => document.getElementById('h-same').click())
  await page.waitForTimeout(50)
  ok('new stats object (same words) resets to list', !(await page.$('[data-testid="difficult-recall-panel"]')))

  // 6 부작용·레이아웃
  const io = await page.evaluate(() => ({ ...window.__io, score: window.__scoreCalls.length, restarts: window.__restarts ?? 0 }))
  ok('score hook saves stay at baseline 1; no restart', io.score === 1 && io.restarts === 0, io)
  ok('0 fetch/xhr/storage/beacon', io.fetch === 0 && io.xhr === 0 && io.storage === 0 && io.beacon === 0, io)
  ok('0 external requests / page errors', external.length === 0 && errors.length === 0, { external, errors })
  await page.click('button[aria-label="ephemeral 뜻 다시 떠올리기 (채점 없음)"]')
  const sizes = await page.$$eval('[data-testid="difficult-recall-panel"] button, #difficult-recall-draft, button[aria-label]', (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)))
  ok('controls >= 44px', sizes.every((h) => h >= 44), sizes)
  ok('no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.focus('#difficult-recall-draft')
  await page.screenshot({ path: path.join(out, `pc-${width}-active-focus.png`), fullPage: true })
  results.viewports[width] = { checks, pass: checks.every((c) => c.pass) }
  await page.close()
}
await browser.close()
server.close()
results.pass = failed === 0
fs.writeFileSync(path.join(out, 'pc-http-results.json'), JSON.stringify(results, null, 2))
for (const [w, v] of Object.entries(results.viewports)) for (const c of v.checks) if (!c.pass) console.log('FAIL', w, c.name, JSON.stringify(c.detail))
console.log(`checks: ${Object.values(results.viewports).reduce((n, v) => n + v.checks.filter((c) => c.pass).length, 0)}/${Object.values(results.viewports).reduce((n, v) => n + v.checks.length, 0)} pass=${results.pass}`)
process.exit(failed ? 1 : 0)
