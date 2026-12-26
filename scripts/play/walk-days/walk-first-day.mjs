// 첫날 홈(7차): 진행 0인 검사 아이로 홈을 열어 오늘의 책 자리·이끎 책장 표지를 적는다.
// CHILD_NAME 환경으로 아이를 고른다(기본 검사2차-나7세). 서버는 PLAY_DEV_GUIDE_CHILD_IDS 에 그 아이 id 를 넣어 띄운다.
import fs from 'node:fs'
import { open, passGate, buttons } from './walk-lib.mjs'
const name = process.env.CHILD_NAME ?? '검사2차-나7세'
const out = process.env.WALK_OUT ?? 'walk-out'
fs.mkdirSync(out, { recursive: true })
const { browser, page } = await open()
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: name }).click()
await page.waitForTimeout(6000)
await page.screenshot({ path: `${out}/first-day-home.png` })
await page.screenshot({ path: `${out}/first-day-home-full.png`, fullPage: true })
const imgs = await page.locator('img:visible').evaluateAll(els => els.map(e => ({ alt: e.getAttribute('alt') ?? '', src: (e.getAttribute('src') ?? '').slice(0, 120) })))
const log = { url: page.url(), buttons: await buttons(page), text: (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 3000), imgs }
fs.writeFileSync(`${out}/first-day-log.json`, JSON.stringify(log, null, 2))
console.log(JSON.stringify(log, null, 2))
await browser.close()
