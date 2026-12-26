// 8차: 코스를 마친 뒤 완료 화면(코스 주소를 다시 연 상태)과 홈 — 오늘의 책 자리에 무엇이 오는지.
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const out = (process.env.WALK_OUT ?? 'walk-out') + '/' + (process.env.OUT ?? 'after-course') + '/'
fs.mkdirSync(out, { recursive: true })
const { browser, page } = await open()
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(4000)
const log = {}
const pages = (process.env.PAGES ?? 'complete=/everyen/play/course,home=/everyen/play').split(',').map(pair => pair.split('='))
for (const [key, path] of pages) {
  await page.goto(new URL(path, page.url()).href)
  await page.waitForTimeout(Number(process.env.WAIT ?? 8000))
  await page.screenshot({ path: `${out}${key}.png` })
  log[key] = { url: page.url(), buttons: await buttons(page), text: (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 1500) }
}
fs.writeFileSync(`${out}log.json`, JSON.stringify(log, null, 2))
console.log(JSON.stringify(log, null, 2))
await browser.close()
