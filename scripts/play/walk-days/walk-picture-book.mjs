// 10차 그림 산책 걷기: 홈의 「그림 산책 <책> 보기」→ 쪽마다 스크린샷·가리킬 낱말·재생된 소리 → 마치기. 기록(DB)은 쓰지 않는다(그림 산책은 기기 기록만).
// 개발 서버가 PLAY_DEV_WALK_FIRST 로 확인할 책을 앞에 세운 상태에서 쓴다(dev 가지가 열린 검사 아이만). BOOK_TITLE 로 책을 고른다.
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/' + (process.env.OUT ?? 'picture-walk') + '/'
fs.mkdirSync(SP, { recursive: true })
const TITLE = process.env.BOOK_TITLE ?? 'The Little Red String'
const { browser, context, page } = await open()
await context.addInitScript(() => {
  const s = { played: [] }
  Object.assign(window, { __walkAudio: s })
  const nativePlay = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () { s.played.push(decodeURIComponent(this.src.split('/').slice(-2).join('/'))); return nativePlay.call(this) }
})
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(Number(process.env.WAIT ?? 15000))
await page.reload({ timeout: 180_000 })
await page.waitForTimeout(Number(process.env.WAIT ?? 15000))
const home = await buttons(page)
await page.screenshot({ path: SP + 'home.png' })
const label = `그림 산책 ${TITLE} 보기`
const log = { home, book: home.includes(label) ? label : null, pages: [] }
if (!log.book) { console.log('그림 산책 단추 없음', JSON.stringify(home).slice(0, 700)); fs.writeFileSync(SP + 'log.json', JSON.stringify(log, null, 1)); await browser.close(); process.exit(1) }
await page.locator(`[aria-label="${label}"]:visible`).first().click()
let seen = 0
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(2500)
  const dialog = page.locator('.picture-walk')
  const n = await dialog.getAttribute('data-page')
  const point = await page.locator('.picture-walk-point').innerText().catch(() => null)
  const hand = await page.locator('.picture-walk-hand').count()
  const played = await page.evaluate(() => [...window.__walkAudio.played])
  await page.screenshot({ path: SP + `page-${String(n).padStart(2, '0')}.png` })
  const bs = await buttons(page)
  log.pages.push({ page: Number(n), point: point?.trim() || null, hand, sounds: played.slice(seen), buttons: bs.filter(b => !b.startsWith('보호자')) })
  seen = played.length
  console.log(`  page ${n} point=${point?.trim() || '(없음)'} hand=${hand} sounds=${played.length - (seen - (played.length - seen))}`)
  if (bs.includes('다음 쪽')) { await page.locator('[aria-label="다음 쪽"]:visible').first().click(); continue }
  if (bs.includes('그림 산책 마치기')) { await page.locator('[aria-label="그림 산책 마치기"]:visible').first().click(); await page.waitForTimeout(2000); await page.screenshot({ path: SP + 'done.png' }); log.done = await buttons(page); break }
  log.stuck = bs; break
}
fs.writeFileSync(SP + 'log.json', JSON.stringify(log, null, 1))
console.log(JSON.stringify(log.pages.map(p => ({ page: p.page, point: p.point, hand: p.hand, sounds: p.sounds.length }))))
await browser.close()
