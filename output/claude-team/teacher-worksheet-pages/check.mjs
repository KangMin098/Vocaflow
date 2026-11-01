// output/claude-team/teacher-worksheet-pages/check.mjs — T-0333 PC UI·인쇄 매체 확인 (실제 http://127.0.0.1)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '../../../node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs'

const dist = path.resolve('output/claude-team/teacher-worksheet-pages/dist')
const shots = path.resolve('output/claude-team/teacher-worksheet-pages/shots')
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

const browser = await chromium.launch()
const readSheet = (page) =>
  page.evaluate(() => {
    const s = document.querySelector('body > .vf-sheet')
    if (!s) return null
    return [...s.querySelectorAll('section')].map((sec) => ({
      title: sec.querySelector('h1')?.textContent,
      meta: sec.querySelector('header p')?.textContent,
      rows: [...sec.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent)),
      foot: sec.querySelector('footer')?.textContent,
      h: sec.getBoundingClientRect().height,
      w: sec.getBoundingClientRect().width,
      sw: sec.scrollWidth,
      cw: sec.clientWidth,
      fontPx: getComputedStyle(sec.querySelector('table')).fontSize,
    }))
  })
const focusOk = (page) =>
  page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const transparent = (c) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    // box-shadow: 색이 투명하지 않고 blur/spread 중 하나라도 > 0.
    const shadow =
      cs.boxShadow !== 'none' &&
      cs.boxShadow.split(/,(?![^(]*\))/).some((s) => {
        const color = /rgba?\([^)]*\)/.exec(s)?.[0] ?? ''
        const nums = (s.replace(color, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat)
        return !transparent(color) && ((nums[2] ?? 0) > 0 || (nums[3] ?? 0) > 0)
      })
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: el.textContent?.trim().slice(0, 20), role: el.getAttribute('role'), outline, shadow, oc: cs.outlineColor, ow: cs.outlineWidth, os: cs.outlineStyle, h: r.height, w: r.width }
  })

// 1) 기준본 재현 — 171f97d73 의 ClassWorksheet 는 49개 중 24개만, 「낱말 24개」.
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(base + '?v=base&n=49')
  await page.waitForSelector('section[aria-label="유인물 인쇄"]')
  const sheet = await readSheet(page)
  const hdr = await page.locator('section[aria-label="유인물 인쇄"] span').first().textContent()
  check('baseline-171f97d73 caps 49->24 per kind', sheet.length === 2 && sheet.every((p) => p.rows.length === 24), { pages: sheet.map((p) => p.rows.length), hdr })
  check('baseline header says 24', /낱말 24개/.test(hdr), hdr)
  await page.close()
}

// 2) 기본 호출자(paginate 없음) 마크업이 기준본과 바이트 동일.
for (const mode of ['list', 'quiz', 'both'])
  for (const n of [0, 1, 24, 25, 49])
    for (const prelude of ['', '1']) {
      const html = {}
      for (const v of ['eq-base', 'eq-new']) {
        const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
        await page.goto(`${base}?v=${v}&n=${n}&mode=${mode}&prelude=${prelude}`)
        await page.waitForTimeout(150)
        html[v] = await page.evaluate(() => document.querySelector('body > .vf-sheet')?.outerHTML ?? '')
        await page.close()
      }
      check(
        `default markup identical ${mode} n=${n} prelude=${!!prelude}`,
        html['eq-base'] === html['eq-new'] && (n === 0 ? html['eq-new'] === '' : html['eq-new'].length > 0),
        { len: [html['eq-base'].length, html['eq-new'].length] },
      )
    }

// 3) 신규 — 크기·모드별 전부, 순서, 번호, 빈칸, 메타·장 수, 인쇄 매체 기하.
const PRINTABLE_H = ((297 - 28) / 25.4) * 96
for (const vw of [1280, 1440])
  for (const n of [0, 1, 24, 25, 48, 49]) {
    const page = await browser.newPage({ viewport: { width: vw, height: 900 } })
    await page.goto(`${base}?v=new&n=${n}`)
    await page.waitForTimeout(200)
    if (n === 0) {
      check(`n=0 @${vw} renders nothing`, (await page.locator('section[aria-label="유인물 인쇄"]').count()) === 0 && !(await readSheet(page)), null)
      await page.close()
      continue
    }
    const per = Math.ceil(n / 24)
    const words = Array.from({ length: n }, (_, i) => `word${String(i + 1).padStart(2, '0')}`)
    for (const [label, kinds] of [
      ['둘 다', ['어휘 목록', '어휘 확인']],
      ['어휘 목록', ['어휘 목록']],
      ['빈칸 확인', ['어휘 확인']],
    ]) {
      // 키보드로 고른다: 해당 라디오에 Tab 초점(focus-visible) 후 Enter.
      const btn = page.getByRole('radio', { name: label })
      await btn.focus()
      await page.keyboard.press('Enter')
      const f = await focusOk(page)
      check(`focus visible ${label} @${vw} n=${n}`, f.role === 'radio' && f.text === label && (f.outline || f.shadow) && f.h >= 44, f)
      const hdr = (await page.locator('section[aria-label="유인물 인쇄"] span[aria-live]').textContent()).trim()
      check(`count header ${label} @${vw} n=${n}`, hdr === `A4 ${per * kinds.length}장 · 낱말 ${n}개`, hdr)
      const hint = await btn.getAttribute('title')
      if (label === '둘 다') check(`both hint @${vw} n=${n}`, hint === `목록 ${per}장 + 빈칸 ${per}장`, hint)
      await page.emulateMedia({ media: 'print' })
      const sheet = await readSheet(page)
      const vis = await page.evaluate(() => ({
        sheet: getComputedStyle(document.querySelector('body > .vf-sheet')).display,
        root: getComputedStyle(document.getElementById('root')).display,
      }))
      check(`print media shows only sheet ${label} @${vw} n=${n}`, vis.sheet === 'block' && vis.root === 'none', vis)
      check(
        `page count ${label} @${vw} n=${n}`,
        sheet.length === per * kinds.length && sheet.every((p, i) => p.title === kinds[Math.floor(i / per)]),
        sheet.map((p) => p.title),
      )
      for (let k = 0; k < kinds.length; k++) {
        const pages = sheet.slice(k * per, (k + 1) * per)
        const rows = pages.flatMap((p) => p.rows)
        check(
          `all words in order ${kinds[k]} @${vw} n=${n}`,
          JSON.stringify(rows.map((r) => r[1])) === JSON.stringify(words) && rows.every((r, i) => r[0] === String(i + 1)),
          rows.length,
        )
        const quiz = kinds[k] === '어휘 확인'
        check(`meaning cells ${kinds[k]} @${vw} n=${n}`, rows.every((r, i) => r[2] === (quiz || i % 7 === 3 ? '' : `뜻 ${i + 1}`)), null)
        pages.forEach((p, i) => {
          const s = i * 24 + 1
          const e = Math.min(n, (i + 1) * 24)
          check(`meta ${kinds[k]} p${i + 1} @${vw} n=${n}`, p.meta === `7과 본문 · 1반 · 낱말 ${n}개 · ${s}–${e}번 / ${n}개 · ${i + 1}/${per}장`, p.meta)
          check(
            `geometry ${kinds[k]} p${i + 1} @${vw} n=${n}`,
            p.rows.length <= 24 && p.rows.length > 0 && p.h <= PRINTABLE_H && p.sw <= p.cw + 1 && p.fontPx === '12px' && /AAA111/.test(p.foot),
            { h: Math.round(p.h), max: Math.round(PRINTABLE_H), w: p.w, font: p.fontPx },
          )
        })
      }
      if (n === 49 && label === '둘 다') await page.screenshot({ path: path.join(shots, `print-both-49-${vw}.png`), fullPage: true })
      await page.emulateMedia({ media: 'screen' })
    }
    if (n === 49) await page.screenshot({ path: path.join(shots, `screen-49-${vw}.png`), fullPage: true })
    await page.close()
  }

// 4) 학급 전환 → 모든 장의 QR 주소가 고른 학급. 인쇄 버튼은 키보드로 window.print 이중 1회.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(`${base}?v=new&n=49`)
  await page.waitForSelector('select')
  await page.keyboard.press('Tab')
  const fs1 = await focusOk(page)
  check('select keyboard (Tab) focus visible', fs1.tag === 'SELECT' && (fs1.outline || fs1.shadow) && fs1.h >= 44, fs1)
  await page.locator('select').selectOption('c2')
  const sheet = await readSheet(page)
  check(
    'class switch QR on every page',
    sheet.length === 6 && sheet.every((p) => /BBB222/.test(p.foot) && !/AAA111/.test(p.foot) && /2반/.test(p.meta)),
    sheet.map((p) => p.foot),
  )
  const pb = page.getByRole('button', { name: /인쇄/ })
  await pb.focus()
  const fp = await focusOk(page)
  check('print button focus visible', fp.tag === 'BUTTON' && (fp.outline || fp.shadow) && fp.h >= 44, fp)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(100)
  check('window.print double called once', (await page.evaluate(() => window.__prints)) === 1, null)
  // 헤드리스 Chromium 인쇄 렌더(PDF 버퍼) 장 수 — 실제 인쇄기·사용자 PDF 저장은 아니다.
  await page.emulateMedia({ media: 'print' })
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true })
  const pdfPages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
  check('headless print render 49 both = 6 A4 pages (no trailing blank)', pdfPages === 6, pdfPages)
  await page.close()
}
await browser.close()
server.close()
const fail = results.filter((r) => !r.ok)
fs.writeFileSync(
  path.resolve('output/claude-team/teacher-worksheet-pages/ui-results.json'),
  JSON.stringify({ total: results.length, passed: results.length - fail.length, failed: fail.length, results }, null, 1),
)
console.log(`checks ${results.length} pass ${results.length - fail.length} fail ${fail.length}`)
process.exit(fail.length ? 1 : 0)
