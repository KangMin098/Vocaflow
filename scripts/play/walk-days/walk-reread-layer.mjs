// scripts/play/walk-days/walk-reread-layer.mjs
// 16차 확인 걷기: 다로 완료 화면의 오늘의 책(읽어 주기 층 질문 책)을 다시 읽고, 질문에서 PICK 번째 그림(기본 0 = 틀린 그림)을 고른다.
// 끝 화면에서 기기 보낼 함(localStorage everyen-play-book-read-outbox:<아이>)이 빌 때까지 기다려 기록 요청이 서버에 닿게 한다(아침 걷기는 닫고 바로 떠나 기록이 보낼 함에 남았다).
// 쓰는 것: 다의 오늘의 책 읽은 기록·사용 시간(16차 승인). 쓰기 화면 밖은 walk-lib 가 막는다.
// 실행: MSYS_NO_PATHCONV=1 WALK_OUT=<폴더> CHILD_NAME=검사2차-다초2 BROWSER=chromium [PICK=0] node walk-reread-layer.mjs
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME, BASE } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/reread-layer/'
const PICK = Number(process.env.PICK ?? 0)
fs.mkdirSync(SP, { recursive: true })
const { browser, page } = await open()
const posts = []
page.on('response', res => { const req = res.request(); if (req.method() === 'POST' && req.headers()['next-action']) posts.push({ path: new URL(req.url()).pathname, status: res.status(), at: new Date().toISOString() }) })
let n = 0
async function shot(name) { n++; await page.screenshot({ path: `${SP}${String(n).padStart(2, '0')}-${name}.png` }); console.log(`#${n} ${name}`) }
const tap = async (selector) => { const el = page.locator(selector).first(); if (!(await el.count())) return false; await el.click({ force: true, timeout: 10_000 }).catch(() => {}); await page.waitForTimeout(2000); return true }
const outbox = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('everyen-play-book-read-outbox')).map(([k, v]) => [k, v.slice(0, 300)])).catch(() => [])

const adult = page.getByRole('button', { name: '보호자와 프로필 보기' }).or(page.locator('[aria-label="보호자 문"]')).first()
await adult.click({ timeout: 5000 }).catch(() => adult.evaluate(b => b.click()))
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(5000)
await page.goto(`${BASE}/kids/complete`, { timeout: 180_000 }); await page.waitForTimeout(6000)
const bookBtn = (await buttons(page)).find(b => /^오늘의 책 .+ 읽기$/.test(b))
if (!bookBtn) { console.log('완료 화면에 오늘의 책 입구 없음'); await shot('no-book'); await browser.close(); process.exit(2) }
await tap(`[aria-label="${bookBtn}"]`)
let picked = null
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(900)
  const bs = await buttons(page)
  if (bs.includes('책 읽으러 가기')) { await tap('.guide-next:visible'); continue }
  if (bs.some(b => b.startsWith('여기서 끝까지 듣기')) || bs.includes('질문으로')) { if (bs.includes('다음 쪽')) await tap('[aria-label="다음 쪽"]:visible'); else await tap('[aria-label="질문으로"]:visible'); continue }
  const pick = page.locator('[aria-label="그림 고르기"] button:enabled')
  if (!picked && await pick.count()) {
    await shot('question')
    const target = pick.nth(Math.min(PICK, (await pick.count()) - 1))
    picked = await target.evaluate(b => ({ label: b.getAttribute('aria-label') ?? b.textContent?.trim(), img: b.querySelector('img')?.getAttribute('src') }))
    await target.click({ force: true }); await page.waitForTimeout(1500); await shot('picked'); continue
  }
  const next = bs.find(b => ['다음 질문', '다음'].includes(b))
  if (next) { await tap(`[aria-label="${next}"]:visible`); continue }
  if (bs.includes('닫기')) break
}
// 끝 화면에서 보낼 함이 빌 때까지(최대 60초) 머문다.
let left = await outbox()
for (let t = 0; t < 60 && left.some(([, v]) => v && v !== '[]'); t++) { await page.waitForTimeout(1000); left = await outbox() }
await shot('done-after-flush')
const result = { child: CHILD_NAME, pick: PICK, picked, outboxAfter: left, posts }
fs.writeFileSync(SP + 'log.json', JSON.stringify(result, null, 1))
console.log(JSON.stringify(result, null, 1))
await browser.close()
