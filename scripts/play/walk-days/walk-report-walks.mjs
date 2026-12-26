// 10차 보호자 리포트 「읽어 준 책 · 그림 산책」 확인: 같은 브라우저에서 그림 산책을 한 권 끝까지 넘긴 뒤(기기 기록만 · DB 쓰기 없음)
// 보호자 문을 지나 리포트의 읽은 양 부분을 찍는다. 개발 서버가 PLAY_DEV_WALK_FIRST 로 책을 앞에 세운 상태를 전제로 한다.
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/' + (process.env.OUT ?? 'report-walks') + '/'
fs.mkdirSync(SP, { recursive: true })
const { browser, page } = await open()
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(Number(process.env.WAIT ?? 15000))
await page.reload({ timeout: 180_000 })
await page.waitForTimeout(Number(process.env.WAIT ?? 15000))
const walk = (await buttons(page)).find(name => /^그림 산책 .+ 보기$/.test(name))
console.log('walk', walk ?? '(없음)')
if (walk && !process.env.SKIP_WALK) {
  await page.locator(`[aria-label="${walk}"]:visible`).first().click()
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(800)
    const bs = await buttons(page)
    if (bs.includes('다음 쪽')) { await page.locator('[aria-label="다음 쪽"]:visible').first().click(); continue }
    if (bs.includes('그림 산책 마치기')) { await page.locator('[aria-label="그림 산책 마치기"]:visible').first().click(); break }
  }
  await page.waitForTimeout(2000)
  console.log('seen', await page.evaluate(() => localStorage.getItem('everyen-play-walk-seen')))
}
await page.locator('[aria-label="보호자와 프로필 보기"]').first().click({ force: true })
await passGate(page)
await page.waitForTimeout(6000)
const weekly = page.locator('.play-weekly-report')
if (!(await weekly.count())) { console.log('리포트 없음'); await page.screenshot({ path: SP + 'no-report.png' }); await browser.close(); process.exit(1) }
const text = (await weekly.first().innerText()).replace(/\n+/g, ' | ')
const at = text.indexOf('읽은 양')
console.log(at < 0 ? '(읽은 양 칸 없음)' : text.slice(at, at + 900))
fs.writeFileSync(SP + 'report.txt', text)
const amount = page.locator('.play-weekly-report h4', { hasText: '읽은 양' })
if (await amount.count()) await amount.first().scrollIntoViewIfNeeded()
await page.waitForTimeout(800)
await weekly.first().screenshot({ path: SP + 'report-weekly.png' }).catch(() => {})
await page.screenshot({ path: SP + 'report-view.png' })
const note = page.locator('.play-weekly-report [data-walk-only]')
if (await note.count()) { await note.first().scrollIntoViewIfNeeded(); await page.waitForTimeout(600); await page.screenshot({ path: SP + 'report-note.png' }) }
await browser.close()
