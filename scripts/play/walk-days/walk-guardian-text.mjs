// 14차: 보호자 화면 전체 글 덤프(읽기만) — 보호자 문을 지나 아이를 고른 뒤 보호자 창을 다시 열고, 접힌 칸(details)을 모두 펼쳐
// 창의 보이는 글(줄 단위)·스크린샷(긴 창은 조각)을 남긴다. 남은 수·비교·재촉·효과 주장 훑기용. DB 쓰기 없음.
// 실행: MSYS_NO_PATHCONV=1 WALK_OUT=<폴더> OUT=<하위> CHILD_NAME=<검사 아이 이름> BROWSER=chromium node walk-guardian-text.mjs
import fs from 'node:fs'
import { open, passGate, CHILD_NAME } from './walk-lib.mjs'
const out = (process.env.WALK_OUT ?? 'walk-out') + '/' + (process.env.OUT ?? 'guardian-text') + '/'
fs.mkdirSync(out, { recursive: true })
const { browser, page } = await open()
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(4000)
await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 })
await page.waitForTimeout(4000)
await page.locator('[aria-label="보호자와 프로필 보기"]').first().click({ force: true })
await passGate(page)
await page.waitForTimeout(6000)
const dialog = page.locator('body')
await dialog.evaluate(root => { for (const d of root.querySelectorAll('details')) d.open = true })
await page.waitForTimeout(1500)
const lines = await dialog.evaluate(root => {
  const seen = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement
    const t = (n.textContent ?? '').trim()
    if (!t || !el || el.closest('script,style')) continue
    const sr = !!el.closest('.kids-sr,.sr-only')
    seen.push((sr ? '[sr] ' : '') + t)
  }
  for (const el of root.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) { const v = el.getAttribute(a); if (v) seen.push(`[${a}] ${v}`) }
  return seen
})
fs.writeFileSync(out + 'text.txt', lines.join('\n') + '\n')
// 창 안을 조각으로 찍는다
const box = null
const scroller = await dialog.evaluateHandle(root => { const report = root.querySelector('.play-weekly-report'); let el = report?.parentElement; while (el && !(el.scrollHeight > el.clientHeight + 20 && getComputedStyle(el).overflowY !== 'visible')) el = el.parentElement; return el ?? document.scrollingElement })
const total = await scroller.evaluate(el => el.scrollHeight), view = await scroller.evaluate(el => el.clientHeight)
let i = 0
for (let y = 0; y < total && i < 30; y += Math.max(200, view - 80), i++) {
  await scroller.evaluate((el, top) => { el.scrollTop = top }, y)
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}shot-${String(i).padStart(2, '0')}.png` })
}
// 성장 단계 칸만 따로(제목 ~ 아래 설명 줄) — 전후 비교용
const stages = page.locator('.play-weekly-stages').first()
let stagesShot = false
if (await stages.count()) {
  await stages.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  const clip = await stages.evaluate(table => {
    const head = table.previousElementSibling
    let last = table
    for (let el = table.nextElementSibling; el && el.tagName !== 'H4'; el = el.nextElementSibling) last = el
    const top = (head ?? table).getBoundingClientRect(), bottom = last.getBoundingClientRect(), box = table.getBoundingClientRect()
    return { x: Math.max(0, box.left - 12), y: Math.max(0, top.top - 12), width: box.width + 24, height: bottom.bottom - top.top + 24 }
  })
  await page.screenshot({ path: `${out}stages.png`, clip })
  stagesShot = true
}
console.log(JSON.stringify({ lines: lines.length, shots: i, box, total, view, stagesShot }))
await browser.close()
