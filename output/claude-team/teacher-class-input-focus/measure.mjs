// output/claude-team/teacher-class-input-focus/measure.mjs — T-0344 교사 클래스 개설·참여 폼 키보드 포커스 (실제 http://127.0.0.1)
// 실제 TeacherClient 를 마운트(이중: class-actions 고정 응답 · next/navigation). 키보드만으로 이동·입력.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'file:///D:/workspace/vocaflow-teacher-worksheet-pages/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs'

const here = path.resolve('.')
const dist = path.join(here, 'dist')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const server = http.createServer((q, r) => {
  const f = path.join(dist, new URL(q.url, 'http://x').pathname.replace(/^\/$/, '/index.html'))
  if (!fs.existsSync(f)) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': types[path.extname(f)] }).end(fs.readFileSync(f))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
const all = []
const checks = []
const check = (name, ok, detail) => {
  checks.push({ name, ok: !!ok, detail })
  if (!ok) console.log('FAIL', name, JSON.stringify(detail))
}

for (const vw of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width: vw, height: 900 } })
  await page.goto(url)
  await page.waitForSelector('input[aria-label="클래스 이름"]')
  let tabs = 0
  while (tabs < 40 && !(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === '클래스 이름'))) {
    await page.keyboard.press('Tab')
    tabs++
  }
  // 빈 상태: 값이 없으면 개설·참여 버튼은 disabled(포커스 불가)이고, 입력칸 링은 그대로 보인다.
  const empty = await page.evaluate(() => {
    const el = document.activeElement
    const btns = [...document.querySelectorAll('button')].filter((b) => ['개설', '참여하기'].includes(b.textContent.trim()))
    return { ring: getComputedStyle(el).boxShadow, disabled: btns.map((b) => b.disabled) }
  })
  check(`empty state: buttons disabled, input ring visible @${vw}`, empty.disabled.length === 2 && empty.disabled.every(Boolean) && /rgb\(15, 37, 64\) 0px 0px 0px 2px/.test(empty.ring), empty)
  await page.keyboard.press('Tab')
  const skip = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  check(`empty state: Tab skips disabled 개설 to 초대코드 @${vw}`, skip === '초대코드', skip)
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.type('3-2반 영어')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  // 대문자화 · 최대 6자 동작이 그대로인지 — 소문자 7자를 친다.
  await page.keyboard.type('abc1234')
  const code = await page.inputValue('input[aria-label="초대코드"]')
  check(`invite code uppercase + max 6 unchanged @${vw}`, code === 'ABC123', code)
  check(`class name typing unchanged @${vw}`, (await page.inputValue('input[aria-label="클래스 이름"]')) === '3-2반 영어', null)
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Shift+Tab')
  const targets = [
    ['클래스 이름', 'input[aria-label="클래스 이름"]'],
    ['개설', null],
    ['초대코드', 'input[aria-label="초대코드"]'],
    ['참여하기', null],
  ]
  for (const [label, sel] of targets) {
    await page.keyboard.press('Tab')
    const m = await page.evaluate(
      ([label, sel]) => {
        const el = document.activeElement
        const expected = sel ? document.querySelector(sel) : [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === label)
        const cs = getComputedStyle(el)
        const transparent = (c) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
        const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
        const shadow =
          cs.boxShadow !== 'none' &&
          cs.boxShadow.split(/,(?![^(]*\))/).some((s) => {
            const color = /rgba?\([^)]*\)/.exec(s)?.[0] ?? ''
            const n = (s.replace(color, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat)
            return !transparent(color) && ((n[2] ?? 0) > 0 || (n[3] ?? 0) > 0)
          })
        const r = el.getBoundingClientRect()
        const sec = el.closest('section')
        return {
          target: label,
          isExpected: el === expected,
          focusVisible: el.matches(':focus-visible'),
          outlineStyle: cs.outlineStyle,
          outlineWidth: cs.outlineWidth,
          outlineColor: cs.outlineColor,
          boxShadow: cs.boxShadow,
          height: r.height,
          overflow: sec ? sec.scrollWidth > sec.clientWidth + 1 || r.right > sec.getBoundingClientRect().right + 1 : null,
          strictPass: el === expected && (outline || shadow),
        }
      },
      [label, sel],
    )
    all.push({ viewport: vw, ...m })
    check(`${label} strict focus @${vw}`, m.strictPass, m)
    check(`${label} >=44px, no overflow @${vw}`, m.height >= 44 && m.overflow === false, { h: m.height, overflow: m.overflow })
    if (sel) {
      await page.locator('section:has(' + sel + ')').first().screenshot({ path: path.join(here, `focus-${label === '클래스 이름' ? 'name' : 'code'}-${vw}.png`) })
    }
  }
  await page.close()
}
await browser.close()
server.close()
const fail = checks.filter((c) => !c.ok)
fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify({ url: '127.0.0.1 (ephemeral port)', total: checks.length, passed: checks.length - fail.length, failed: fail.length, measurements: all, checks }, null, 1))
console.log(`checks ${checks.length} pass ${checks.length - fail.length} fail ${fail.length}`)
console.log(JSON.stringify(all.map((m) => [m.viewport, m.target, m.outlineColor, m.boxShadow, m.strictPass])))
process.exit(fail.length ? 1 : 0)
