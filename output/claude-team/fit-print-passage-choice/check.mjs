// output/claude-team/fit-print-passage-choice/check.mjs — T-0337 PC 화면·인쇄 매체 확인 (실제 http://127.0.0.1)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '../../../node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs'

const here = path.resolve('output/claude-team/fit-print-passage-choice')
const dist = path.join(here, 'dist')
const shots = path.join(here, 'shots')
fs.mkdirSync(shots, { recursive: true })
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const server = http.createServer((req, res) => {
  const f = path.join(dist, new URL(req.url, 'http://x').pathname.replace(/^\/$/, '/index.html'))
  if (!fs.existsSync(f)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }).end(fs.readFileSync(f))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}/`
const results = []
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail })
  if (!ok) console.log('FAIL', name, JSON.stringify(detail))
}
// 판면의 권점·난외 번호가 낱말 사이에 끼므로 영문 글자만 남겨 비교한다(원문 글자 순서 그대로인지).
const norm = (s) => s.replace(/[^A-Za-z]+/g, '')
const SAMPLE_HEAD = 'Scientists'
const SAMPLE = fs.readFileSync(path.resolve('apps/web/src/lib/textfit/sample.ts'), 'utf8').split('`')[1]
const TEXT_B =
  'Photosynthesis transforms sunlight into chemical energy within chloroplasts, sustaining ecosystems everywhere. ' +
  'Botanists investigate how environmental conditions influence this remarkable biochemical mechanism across seasons.'
const TEXT_C =
  'Archaeologists excavated ceramic fragments revealing sophisticated craftsmanship among prehistoric settlements. ' +
  'Radiocarbon measurements established chronological sequences that challenged previous interpretations entirely.'

const browser = await chromium.launch()

async function open(vw, query) {
  const page = await browser.newPage({ viewport: { width: vw, height: 900 } })
  await page.goto(base + query)
  await page.waitForSelector('.fit-tool')
  return page
}
const sheetText = (page) => page.evaluate(() => document.querySelector('body > .vf-sheet')?.textContent ?? '')
const sheetSections = (page) => page.evaluate(() => document.querySelectorAll('body > .vf-sheet section').length)
const box = (page) => page.locator('input[type="checkbox"]')
const focusInfo = (page) =>
  page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const transparent = (c) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const shadow =
      cs.boxShadow !== 'none' &&
      cs.boxShadow.split(/,(?![^(]*\))/).some((s) => {
        const color = /rgba?\([^)]*\)/.exec(s)?.[0] ?? ''
        const nums = (s.replace(color, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat)
        return !transparent(color) && ((nums[2] ?? 0) > 0 || (nums[3] ?? 0) > 0)
      })
    const lab = el.closest('label')?.getBoundingClientRect()
    return { tag: el.tagName, type: el.getAttribute('type'), text: (el.closest('label') ?? el).textContent.trim().slice(0, 30), outline, shadow, ow: cs.outlineWidth, oc: cs.outlineColor, h: el.getBoundingClientRect().height, labelH: lab?.height ?? null }
  })
async function openSheet(page) {
  await page.getByRole('button', { name: '학급에 나눠 줄 한 장으로' }).click()
  await page.waitForSelector('#fit-class-sheet')
}
/** 키보드만으로 체크 상자에 간다: 「한 장 접기」 에서 Tab 을 눌러 체크 상자에 닿을 때까지. */
async function tabToCheckbox(page) {
  await page.getByRole('button', { name: '한 장 접기' }).focus()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(() => document.activeElement?.getAttribute('type') === 'checkbox')) return true
  }
  return false
}
async function printDom(page) {
  await page.emulateMedia({ media: 'print' })
  const r = await page.evaluate(() => ({
    sheet: getComputedStyle(document.querySelector('body > .vf-sheet')).display,
    root: getComputedStyle(document.getElementById('root')).display,
    over: [...document.querySelectorAll('body > .vf-sheet section')].some((s) => s.scrollWidth > s.clientWidth + 1),
  }))
  await page.emulateMedia({ media: 'screen' })
  return r
}

// ── 1) 기준본 재현(9bbd954c3): 문구는 「지문은 인쇄되지 않아요」 인데 인쇄 DOM 에 지문이 있다.
{
  const page = await open(1280, '?v=base')
  await openSheet(page)
  const copy = await page.locator('section[aria-label="수업에 쓰기"] p').last().textContent()
  const txt = norm(await sheetText(page))
  check('baseline-9bbd954c3 copy says passage not printed', /지문은 인쇄되지 않아요/.test(copy), copy)
  check('baseline-9bbd954c3 print DOM nevertheless contains passage', txt.includes(norm(SAMPLE)), txt.slice(0, 80))
  await page.close()
}

for (const vw of [1280, 1440]) {
  // ── 2) 예시: 기본 제외 → 키보드 체크 포함 → 해제 제외 · 모드 3종
  {
    const page = await open(vw, '?v=new')
    await openSheet(page)
    check(`sample default unchecked @${vw}`, (await box(page).count()) === 1 && !(await box(page).isChecked()) && (await box(page).isEnabled()), null)
    check(`sample default print excludes passage @${vw}`, !(await sheetText(page)).includes(SAMPLE_HEAD) && (await sheetSections(page)) === 2, await sheetSections(page))
    const copy0 = await page.locator('section[aria-label="수업에 쓰기"] p').last().textContent()
    check(`sample default copy @${vw}`, /지문은 인쇄되지 않아요/.test(copy0), copy0)
    const reached = await tabToCheckbox(page)
    const f = await focusInfo(page)
    check(`checkbox reached by Tab + visible focus + 44px label @${vw}`, reached && f.type === 'checkbox' && (f.outline || f.shadow) && f.labelH >= 44, f)
    await page.keyboard.press('Space')
    check(`Space checks @${vw}`, await box(page).isChecked(), null)
    const txt = norm(await sheetText(page))
    check(`checked print includes exact sample passage @${vw}`, txt.includes(norm(SAMPLE)) && (await sheetSections(page)) === 2, txt.slice(0, 60))
    const hdr = await page.getByText(/· A4$/).textContent()
    const copy1 = await page.locator('section[aria-label="수업에 쓰기"] p').last().textContent()
    check(`checked copy/count consistent @${vw}`, /^지문 1장 \+ 낱말 \d+개 · A4$/.test(hdr.trim()) && /첫 장으로 인쇄돼요/.test(copy1), { hdr, copy1 })
    for (const [label, words] of [['어휘 목록', 1], ['빈칸 확인', 1], ['둘 다', 2]]) {
      await page.getByRole('radio', { name: label }).click()
      const n = await sheetSections(page)
      const t = await sheetText(page)
      check(`mode ${label} checked: passage + ${words} word section(s) (ClassSheet print is not a section) @${vw}`, t.includes(SAMPLE_HEAD) && n === words, n)
    }
    const pd = await printDom(page)
    check(`print media only sheet, no overflow @${vw}`, pd.sheet === 'block' && pd.root === 'none' && !pd.over, pd)
    await page.emulateMedia({ media: 'print' })
    await page.screenshot({ path: path.join(shots, `print-checked-${vw}.png`), fullPage: true })
    await page.emulateMedia({ media: 'screen' })
    await page.locator('#fit-class-sheet').screenshot({ path: path.join(shots, `screen-checked-${vw}.png`) })
    await box(page).focus()
    await page.keyboard.press('Space')
    check(`uncheck removes passage @${vw}`, !(await box(page).isChecked()) && !(await sheetText(page)).includes(SAMPLE_HEAD) && (await sheetSections(page)) === 2, null)
    await page.getByRole('button', { name: /인쇄 · PDF 저장/ }).focus()
    const fp = await focusInfo(page)
    check(`print button focus @${vw}`, fp.tag === 'BUTTON' && (fp.outline || fp.shadow) && fp.h >= 44, fp)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(80)
    check(`window.print double once @${vw}`, (await page.evaluate(() => window.__prints)) === 1, null)
    await page.locator('#fit-class-sheet').screenshot({ path: path.join(shots, `screen-default-${vw}.png`) })

    // ── 3) A→B→A: 예시 체크 → 사용자 입력 B(첫 화면부터 제외) → 예시로 돌아와도 선택이 살아나지 않는다.
    await box(page).check()
    await page.getByRole('button', { name: '지문 바꾸기' }).click()
    await page.locator('#fit-input').fill(TEXT_B)
    const first = { checked: await box(page).isChecked(), enabled: await box(page).isEnabled(), sampleInPrint: (await sheetText(page)).includes(SAMPLE_HEAD) }
    check(`B first paint: no prior opt-in, disabled, no old passage @${vw}`, !first.checked && !first.enabled && !first.sampleInPrint, first)
    await page.waitForFunction(() => document.querySelector('input[type="checkbox"]') && !document.querySelector('input[type="checkbox"]').disabled, null, { timeout: 5000 })
    check(`B accepted: available but unchecked, excluded @${vw}`, !(await box(page).isChecked()) && !(await sheetText(page)).includes('Photosynthesis'), null)
    await box(page).check()
    const tb = norm(await sheetText(page))
    check(`B checked prints exact B, not sample @${vw}`, tb.includes(norm(TEXT_B)) && !tb.includes(SAMPLE_HEAD), tb.slice(0, 60))

    // ── 4) 지연된 결과: B 체크 상태에서 C 입력 → 분석 보류 중엔 고를 수 없고 B 도 C 도 인쇄되지 않는다.
    await page.evaluate(() => (window.__hold = true))
    await page.getByRole('button', { name: '지문 바꾸기' }).click().catch(() => {})
    await page.locator('#fit-input').fill(TEXT_C)
    await page.waitForTimeout(900)
    const stale = { checked: await box(page).isChecked(), enabled: await box(page).isEnabled(), t: await sheetText(page) }
    check(`C pending: disabled, nothing from B or C printed @${vw}`, !stale.checked && !stale.enabled && !stale.t.includes('Photosynthesis') && !stale.t.includes('Archaeologists'), { ...stale, t: stale.t.slice(0, 40) })
    await page.evaluate(() => {
      window.__hold = false
      for (const r of window.__release.splice(0)) r()
    })
    await page.waitForFunction(() => !document.querySelector('input[type="checkbox"]').disabled, null, { timeout: 5000 })
    check(`C accepted: unchecked, excluded @${vw}`, !(await box(page).isChecked()) && !(await sheetText(page)).includes('Archaeologists'), null)

    // ── 5) 예시로 돌아오기(A): 처음 예시에서 골랐던 선택이 살아나지 않는다.
    await page.getByRole('button', { name: '예시 지문' }).click()
    await page.waitForTimeout(100)
    check(`back to sample: no resurrection @${vw}`, !(await box(page).isChecked()) && (await box(page).isEnabled()) && !(await sheetText(page)).includes(SAMPLE_HEAD), null)

    // ── 5b) Root 경계(R2): 입력 분석 보류 중 → 이미 확정된 예시 선택 → 체크 상자가 열리고 해제 상태.
    await box(page).check()
    await page.evaluate(() => {
      window.__hold = true
      window.__ignoreAbort = true
    })
    await page.getByRole('button', { name: '지문 바꾸기' }).click().catch(() => {})
    await page.locator('#fit-input').fill(TEXT_B)
    await page.waitForTimeout(900)
    const pendCopy = await page.locator('section[aria-label="수업에 쓰기"] p').last().textContent()
    check(`pending copy is not-ready (not "no source") @${vw}`, /확정되면 고를 수 있어요/.test(pendCopy) && !/원문이 없는/.test(pendCopy) && !(await box(page).isEnabled()), pendCopy)
    await page.getByRole('button', { name: '예시 지문' }).click()
    await page.waitForTimeout(150)
    check(`pending -> sample: checkbox available + unchecked @${vw}`, (await box(page).isEnabled()) && !(await box(page).isChecked()) && !(await sheetText(page)).includes(SAMPLE_HEAD), null)
    await box(page).check()
    // 늦은 옛 응답(취소됐지만 도착) — 결과·선택을 덮지 못한다.
    await page.evaluate(() => {
      window.__hold = false
      for (const r of window.__release.splice(0)) r()
    })
    await page.waitForTimeout(400)
    const late = { checked: await box(page).isChecked(), enabled: await box(page).isEnabled(), t: norm(await sheetText(page)) }
    check(`late old response cannot override sample choice @${vw}`, late.checked && late.enabled && late.t.includes(norm(SAMPLE)) && !late.t.includes('Photosynthesis'), { ...late, t: late.t.slice(0, 40) })
    await box(page).uncheck()
    await page.getByRole('button', { name: '지문 바꾸기' }).click().catch(() => {})
    await page.locator('#fit-input').fill(TEXT_B)
    await page.getByRole('button', { name: '예시 지문' }).click()
    await page.waitForTimeout(150)
    check(`sample choice not resurrected after A->B->A @${vw}`, !(await box(page).isChecked()), null)
    await page.evaluate(() => (window.__ignoreAbort = false))
    const fetches = await page.evaluate(() => window.__fetches)
    check(`no new network paths (only /api/fit + analytics) @${vw}`, fetches.every((u) => /\/api\/fit$|\/api\/analytics\/event$/.test(u)), fetches)
    await page.close()
  }

  // ── 6) 공유 결과: 원문 없음 → 체크 상자 꺼짐, 인쇄 제외, 문구 일치.
  {
    const page = await open(vw, '?v=new&start=shared')
    await openSheet(page)
    const copy = await page.locator('section[aria-label="수업에 쓰기"] p').last().textContent()
    check(`shared: checkbox disabled + unchecked @${vw}`, (await box(page).count()) === 1 && !(await box(page).isEnabled()) && !(await box(page).isChecked()), null)
    check(`shared: copy explains no source @${vw}`, /원문이 없는 결과라 지문은 인쇄되지 않아요/.test(copy), copy)
    check(`shared: print has word pages only @${vw}`, (await sheetSections(page)) === 2 && !(await sheetText(page)).includes(SAMPLE_HEAD), await sheetSections(page))
    await page.locator('#fit-class-sheet').screenshot({ path: path.join(shots, `screen-shared-${vw}.png`) })
    await page.close()
  }
}

await browser.close()
server.close()
const fail = results.filter((r) => !r.ok)
fs.writeFileSync(path.join(here, 'ui-results.json'), JSON.stringify({ total: results.length, passed: results.length - fail.length, failed: fail.length, results }, null, 1))
console.log(`checks ${results.length} pass ${results.length - fail.length} fail ${fail.length}`)
process.exit(fail.length ? 1 : 0)
