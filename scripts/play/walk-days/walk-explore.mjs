// 탐색 걷기: 화면마다 버튼 목록·스크린샷을 남기며 휴리스틱으로 한 걸음씩. 소리가 끝날 때까지 기다린다(아이 속도 근사).
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/' + (process.env.OUT ?? 'explore') + '/'
import fs from 'node:fs'
fs.mkdirSync(SP, { recursive: true })
const { browser, context, page } = await open()
await context.addInitScript(() => {
  const s = { playing: 0, played: [] }
  Object.assign(window, { __walkAudio: s })
  const nativePlay = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    const el = this
    const done = () => { s.playing = Math.max(0, s.playing - 1); el.removeEventListener('ended', done); el.removeEventListener('pause', done) }
    return nativePlay.call(el).then(() => { s.playing++; s.played.push(el.src.split('/').pop()); el.addEventListener('ended', done); el.addEventListener('pause', done) })
  }
})
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(Number(process.env.WAIT ?? 4000))
// START: 홈 대신 바로 열 주소(예 /everyen/play/course — 배치 평가로 가지 않게, 8차)
if (process.env.START) await page.goto(new URL('/' + process.env.START.split('/').filter(Boolean).join('/'), page.url()).href, { timeout: 180_000 }); else await page.reload({ timeout: 180_000 })
const quiet = async () => { const t = Date.now(); while (Date.now() - t < 60_000) { const p = await page.evaluate(() => window.__walkAudio?.playing ?? 0).catch(() => 0); if (!p) return; await page.waitForTimeout(300) } }
const t0 = Date.now()
const log = []
let prev = ''
let blank = 0
for (let step = 0; step < Number(process.env.STEPS ?? 25); step++) {
  await page.waitForTimeout(1200)
  await quiet()
  if (process.env.NO_ASSESS && page.url().includes('/assessment')) { console.log('  (평가 화면 — 승인 밖이라 멈춤)'); break }
  const bs = await buttons(page)
  // 화면이 아직 그려지는 중(단추 0)이면 기다렸다 다시 본다(9차 — 첫 열기가 느린 개발 서버).
  if (!bs.length && blank++ < 20) { await page.waitForTimeout(3000); step--; continue }
  const text = (await page.locator('body').innerText()).slice(0, 300).replace(/\n+/g, ' | ')
  const sig = JSON.stringify(bs)
  log.push({ step, s: Math.round((Date.now() - t0) / 1000), url: page.url().replace('http://localhost:3130', ''), bs, text })
  console.log(`#${step} +${Math.round((Date.now() - t0) / 1000)}s ${page.url().replace('http://localhost:3130', '')}\n  ${sig.slice(0, 900)}\n  ${text.slice(0, 250)}`)
  await page.screenshot({ path: `${SP}step-${String(step).padStart(2, '0')}.png` })
  if (bs.includes('핍 시범 건너뛰기')) {
    const d0 = Date.now()
    await page.locator('[aria-label="핍 시범 건너뛰기"]').waitFor({ state: 'hidden', timeout: 40_000 }).catch(async () => { console.log('  demo still on after 40s → skip'); await page.locator('[aria-label="핍 시범 건너뛰기"]').click({ force: true }) })
    console.log('  demo watched', Math.round((Date.now() - d0) / 1000) + 's'); continue
  }
  const pad = page.locator('[role=application]:visible')
  if (await pad.count() && (await pad.first().getAttribute('data-drawn')) !== 'true') {
    const b = await pad.first().boundingBox()
    await page.mouse.move(b.x + b.width * .65, b.y + b.height * .2); await page.mouse.down()
    for (const [x, y] of [[.45, .2], [.35, .35], [.5, .5], [.65, .65], [.55, .8], [.35, .8]]) await page.mouse.move(b.x + b.width * x, b.y + b.height * y, { steps: 8 })
    await page.mouse.up(); console.log('  drew', await pad.first().getAttribute('data-drawn')); continue
  }
  const order = ['오늘 코스 시작', '오늘 코스 이어하기', '평가 소리 듣기 시작', '다음 평가 소리', '소리 여행 홈으로', '안내 듣고 활동 시작', '다음 활동', '녹음 없이 소리 내어 말했어요', '한 번 더']
  const hit = order.find(n => bs.includes(n)) ?? (process.env.BOOK ? bs.find(n => /^오늘의 책 .+ 읽기$/.test(n)) : undefined)
  if (hit) { await page.locator(`[aria-label="${hit}"]:visible, a:visible:text-is("${hit}"), button:visible:text-is("${hit}")`).first().click({ timeout: 8000, force: true }).catch(e => console.log('  click retry', hit)); continue }
  const ans = page.locator('.kids-choices:visible .kids-answer:enabled')
  if (await ans.count()) { await ans.first().click({ timeout: 8000, force: true }).catch(() => console.log('  answer retry')); continue }
  if (sig === prev) { console.log('  (멈춤 — 같은 화면)'); break }
  prev = sig
  console.log('  (규칙 없음)'); break
}
fs.writeFileSync(SP + 'log.json', JSON.stringify(log, null, 1))
await browser.close()
