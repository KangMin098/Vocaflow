// scripts/play/walk-days/probe-paper-home.mjs
// 17차: 새 그래픽 홈에서 위쪽 옛 띠(첫 칸·책장 띠)가 어떻게 놓이는지 잰다 — 보기만(쓰기 없음: 홈 사용 시간 외 서버 액션 없음).
// 실행: MSYS_NO_PATHCONV=1 WALK_OUT=<폴더> CHILD=<id> CHILD_NAME=<이름> BROWSER=chromium node probe-paper-home.mjs
import fs from 'node:fs'
import { open, passGate, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/paper-home/'
fs.mkdirSync(SP, { recursive: true })
const { browser, page } = await open()
const adult = page.getByRole('button', { name: '보호자와 프로필 보기' }).or(page.locator('[aria-label="보호자 문"]')).first()
await adult.click({ timeout: 5000 }).catch(() => adult.evaluate(b => b.click()))
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(8000)
const box = sel => page.evaluate(s => [...document.querySelectorAll(s)].map(e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), shown: getComputedStyle(e).display } }), sel)
const out = {
  first: await box('.kids-today-book-first'), guide: await box('.play-guide-home'), more: await box('.play-guide-home .guide-more'),
  pc: await box('.pc-root[data-papercut-screen="home"]'), scrollH: await page.evaluate(() => document.documentElement.scrollHeight),
}
await page.screenshot({ path: SP + 'home-top.png' })
await page.screenshot({ path: SP + 'home-full.png', fullPage: true })
fs.writeFileSync(SP + 'log.json', JSON.stringify(out, null, 1))
console.log(JSON.stringify(out))
await browser.close()
