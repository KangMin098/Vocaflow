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
const tapped = new Set()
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
  // 15차: 첫 답만 누르면 순서 놓기(틀리면 처음부터)가 맴돈다 — 남은 답 중 무작위
  if (await ans.count()) { await ans.nth(Math.floor(Math.random() * await ans.count())).click({ timeout: 8000, force: true }).catch(() => console.log('  answer retry')); continue }
  // 15차: 아직 누르지 않은 「… 듣기」 카드(그림 낱말 카드 등) — 화면 안내·속도·다시 듣기 단추는 빼고 한 번씩
  const card = bs.find(n => /^.+ 듣기$/.test(n) && !/안내|천천히|다시 듣기|이 쪽/.test(n) && !tapped.has(`${sig}|${n}`))
  if (card) { tapped.add(`${sig}|${card}`); await page.locator(`[aria-label="${card}"]:visible`).first().click({ timeout: 8000, force: true }).catch(() => console.log('  card retry', card)); continue }
  // 15차: 코스 안 고르기(낱말 이름 단추) — 화면 틀 단추를 뺀 것 중 이 화면에서 아직 누르지 않은 첫 단추
  const frame = /^(코스 나가기 확인|핍 안내 다시 듣기|천천히 듣기 (켜기|끄기)|문제 소리 다시 듣기|보호자와 프로필 보기|홈으로)$/
  // 15차: 순서 놓기처럼 틀리면 처음부터 다시 하는 활동 — 남은 것 중 아무거나 고르고, 다 눌렀으면 이 화면의 눌림을 비워 다른 순서로 다시
  const left = page.url().includes('/course') ? bs.filter(n => !frame.test(n) && !/듣기$/.test(n) && !tapped.has(`${sig}|${n}`)) : []
  if (page.url().includes('/course') && !left.length && bs.some(n => !frame.test(n) && !/듣기$/.test(n))) for (const k of [...tapped]) if (k.startsWith(`${sig}|`)) tapped.delete(k)
  const choice = left.length ? left[Math.floor(Math.random() * left.length)] : undefined
  if (choice) { tapped.add(`${sig}|${choice}`); console.log('  choose', choice); await page.locator(`[aria-label="${choice}"]:visible, button:visible:text-is("${choice}")`).first().click({ timeout: 8000, force: true }).catch(() => console.log('  choice retry', choice)); continue }
  if (sig === prev) { console.log('  (멈춤 — 같은 화면)'); break }
  prev = sig
  console.log('  (규칙 없음)'); break
}
fs.writeFileSync(SP + 'log.json', JSON.stringify(log, null, 1))
await browser.close()
