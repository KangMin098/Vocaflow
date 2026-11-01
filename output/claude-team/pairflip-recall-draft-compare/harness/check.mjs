// output/claude-team/pairflip-recall-draft-compare/harness/check.mjs
// node check.mjs — 실제 Gate → ResultScreen → PairsList 를 대역(기록 · 인증 · 라우터)으로 마운트해 PC 1280 · 1440 에서 잰다.
// 네트워크는 전부 막고 시도를 센다. 저장소 쓰기는 Storage.prototype 감시로 센다.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '..')
const req = createRequire(resolve(here, '../../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')

const DRAFT = '아끼다 <b>x</b>'
const results = { observed_at: new Date().toISOString(), widths: {} }
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const net = []
  await page.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : (net.push(r.request().url()), r.abort())))
  await page.addInitScript(() => {
    window.__storage = 0
    for (const k of ['setItem', 'removeItem', 'clear']) {
      const o = Storage.prototype[k]
      Storage.prototype[k] = function (...a) { window.__storage++; return o.apply(this, a) }
    }
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(pathToFileURL(resolve(here, 'index.html')).href)
  await page.waitForSelector('[data-testid="pf-recall-pair"]')
  const r = {}
  const saves = () => page.evaluate(() => window.__saves.length)
  r.saves_after_mount = await saves()
  const rows = page.locator('[data-testid="pf-recall-pair"]')
  r.recall_rows = await rows.count()
  r.draft_fields_total = await page.locator('[data-testid="pf-recall-draft"]').count()
  r.labels = await page.evaluate(() => [...document.querySelectorAll('[data-testid="pf-recall-draft"]')].map((i) => document.querySelector(`label[for="${CSS.escape(i.id)}"]`)?.textContent ?? null))
  // 키보드만: 첫 회상 행 칸에 Tab 으로 → 적기 → Tab → Enter(열기) → Space(가리기) → Enter(다시 열기)
  const row = rows.nth(0)
  const input = row.locator('[data-testid="pf-recall-draft"]')
  const btn = row.getByRole('button')
  await page.keyboard.press('Tab')
  for (let i = 0; i < 40 && !(await input.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  r.input_reached_by_tab = await input.evaluate((el) => el === document.activeElement)
  r.input_focus_ring = await input.evaluate((el) => getComputedStyle(el).boxShadow)
  await page.keyboard.type(DRAFT)
  await page.keyboard.press('Tab')
  r.tab_from_input_reaches_reveal = await btn.evaluate((el) => el === document.activeElement)
  r.button_focus_ring = await btn.evaluate((el) => getComputedStyle(el).boxShadow)
  await page.keyboard.press('Enter')
  r.after_enter = {
    expanded: await btn.getAttribute('aria-expanded'),
    mine: await row.locator('[data-testid="pf-recall-mine"]').textContent(),
    compareHtmlHasB: (await row.locator('[data-testid="pf-recall-compare"]').innerHTML()).includes('<b>'),
    registered: await row.locator('dd').nth(1).textContent(),
  }
  await page.screenshot({ path: resolve(out, `pc${width}-revealed.png`), fullPage: true })
  await page.keyboard.press('Space')
  r.after_space = { expanded: await btn.getAttribute('aria-expanded'), draft: await input.inputValue(), compare: await row.locator('[data-testid="pf-recall-compare"]').count() }
  await page.keyboard.press('Enter')
  r.after_reopen_draft = await input.inputValue()
  // 빈 칸으로 열기(둘째 회상 행 · 긴 한국어/영어)
  const row2 = rows.nth(1)
  await row2.getByRole('button').focus()
  await page.keyboard.press('Space')
  r.empty_reveal = { expanded: await row2.getByRole('button').getAttribute('aria-expanded'), mine: await row2.locator('[data-testid="pf-recall-mine"]').textContent() }
  r.sizes = await page.evaluate(() => [...document.querySelectorAll('[data-testid="pf-recall-pair"] button, [data-testid="pf-recall-draft"]')].map((e) => Math.round(e.getBoundingClientRect().height)))
  r.overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    rows: [...document.querySelectorAll('[data-testid="pf-recall-pair"] *')].filter((e) => e.tagName !== 'INPUT' && !e.classList.contains('truncate') && e.scrollWidth > e.clientWidth + 1).map((e) => e.outerHTML.slice(0, 80)),
  }))
  await page.screenshot({ path: resolve(out, `pc${width}-both-open.png`), fullPage: true })
  r.saves_after_interaction = await saves()
  const snap = async () => ({
    word: await rows.nth(0).locator('p').first().textContent(),
    draft: await rows.nth(0).locator('[data-testid="pf-recall-draft"]').inputValue(),
    expanded: await rows.nth(0).getByRole('button').getAttribute('aria-expanded'),
    compare: await rows.nth(0).locator('[data-testid="pf-recall-compare"]').count(),
  })
  // 같은 결과 객체 다시 그리기 → 유지
  await page.evaluate(() => window.__h.sameObjectRerender())
  r.same_rerender = await snap()
  // 옛 행의 실제 React 콜백을 붙잡아 둔다 → 같은 pairId 의 단어 · 뜻 교체(새 결과 객체)
  await page.evaluate(() => {
    const b = document.querySelector('[data-testid="pf-recall-pair"] button')
    const i = document.querySelector('[data-testid="pf-recall-draft"]')
    const pk = (el) => el[Object.keys(el).find((k) => k.startsWith('__reactProps$'))]
    window.__stale = { click: pk(b).onClick, change: pk(i).onChange }
  })
  await page.evaluate(() => window.__h.sameIdChange())
  r.same_id_changed = await snap()
  await page.evaluate(() => { window.__stale.click(); window.__stale.change({ target: { value: 'OLD' } }) })
  r.after_stale_callbacks = await snap()
  // 다시 적고 → 새 결과로 교체 → 초기화
  await rows.nth(0).locator('[data-testid="pf-recall-draft"]').fill('보물')
  await page.evaluate(() => window.__h.newResult())
  r.new_result = await snap()
  r.saves_after_replacements = await saves()
  await page.screenshot({ path: resolve(out, `pc${width}-after-new-result.png`), fullPage: true })
  // 게이트 언마운트(다른 계정)
  await page.evaluate(() => window.__h.switchAccount('u-2'))
  r.after_account_switch = { recall_rows: await rows.count(), saves: await saves() }
  r.network_attempts = net
  r.storage_writes = await page.evaluate(() => window.__storage)
  r.page_errors = errors
  results.widths[width] = r
  await page.close()
}
await browser.close()

const checks = []
for (const [w, r] of Object.entries(results.widths)) {
  const c = (name, ok) => checks.push({ width: Number(w), name, ok: Boolean(ok) })
  c('2 recall rows / 2 draft fields only (attempts>=3)', r.recall_rows === 2 && r.draft_fields_total === 2)
  c('visible labels', r.labels.every((l) => l && l.startsWith('떠올린 뜻')))
  c('Tab reaches field then reveal', r.input_reached_by_tab && r.tab_from_input_reaches_reveal)
  c('focus ring visible', r.input_focus_ring !== 'none' && r.button_focus_ring !== 'none')
  c('Enter reveals own draft (escaped) + registered meaning', r.after_enter.expanded === 'true' && r.after_enter.mine === DRAFT && !r.after_enter.compareHtmlHasB && r.after_enter.registered === '소중히 여기다')
  c('Space hides, draft kept; reopen keeps draft', r.after_space.expanded === 'false' && r.after_space.compare === 0 && r.after_space.draft === DRAFT && r.after_reopen_draft === DRAFT)
  c('empty draft reveal', r.empty_reveal.expanded === 'true' && r.empty_reveal.mine === '적지 않음')
  c('>=44px', r.sizes.length === 4 && r.sizes.every((h) => h >= 44))
  c('no overflow', !r.overflow.doc && r.overflow.rows.length === 0)
  c('no extra saves from typing/reveal', r.saves_after_mount === 1 && r.saves_after_interaction === 1)
  c('same-result rerender keeps draft+reveal', r.same_rerender.draft === DRAFT && r.same_rerender.expanded === 'true')
  c('same pairId text change resets', r.same_id_changed.word === 'treasure' && r.same_id_changed.draft === '' && r.same_id_changed.expanded === 'false' && r.same_id_changed.compare === 0)
  c('stale callbacks inert', r.after_stale_callbacks.draft === '' && r.after_stale_callbacks.expanded === 'false' && r.after_stale_callbacks.compare === 0)
  c('new result resets', r.new_result.word === 'cherish' && r.new_result.draft === '' && r.new_result.expanded === 'false')
  c('saves = one per distinct result object (baseline effect only)', r.saves_after_replacements === 3)
  c('gate unmount on account change, no save', r.after_account_switch.recall_rows === 0 && r.after_account_switch.saves === 3)
  c('no network / storage / page errors', r.network_attempts.length === 0 && r.storage_writes === 0 && r.page_errors.length === 0)
}
results.checks = checks
results.pass = checks.every((c) => c.ok)
writeFileSync(resolve(out, 'pc-results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(checks.filter((c) => !c.ok)), 'pass=', results.pass, 'checks=', checks.length)
