// 16차 통합 시범 걷기(feat/play-integration · 새 그래픽 papercut): 홈 → 바다 → 섬 1 → 코스 → 완료 화면의 책 자리 → 읽어 주기 책 → 보호자 리포트.
// 1194×834. 단계마다 캡처·보이는 단추·글을 log.json 에. 쓰기 화면 밖은 walk-lib 가 막는다(16차). 쓰는 것: 다의 사용 시간·읽은 기록(15차 승인 범위).
// 실행: MSYS_NO_PATHCONV=1 WALK_OUT=<폴더> CHILD_NAME=검사2차-다초2 BROWSER=chromium node walk-integration.mjs
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME, BASE } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/integration/'
fs.mkdirSync(SP, { recursive: true })
const { browser, context, page } = await open()
await context.addInitScript(() => {
  const s = { playing: 0, played: [], failed: [] }; Object.assign(window, { __walkAudio: s })
  const nativePlay = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    const el = this
    const done = () => { s.playing = Math.max(0, s.playing - 1); el.removeEventListener('ended', done); el.removeEventListener('pause', done) }
    return nativePlay.call(el).then(() => { s.playing++; s.played.push(decodeURIComponent(el.src.split('/').slice(-2).join('/')).slice(0, 100)); el.addEventListener('ended', done); el.addEventListener('pause', done) }, e => { s.failed.push(`${e.name}:${el.src.split('/').pop()?.slice(0, 60)}`); throw e })
  }
})
const log = []
const blocked = []
// 보호자 문 — 보통 누르기(5초)가 가려지면 기록하고 요소를 직접 누른다(가림은 결함 후보).
async function openAdult() {
  const el = page.getByRole('button', { name: '보호자와 프로필 보기' }).or(page.locator('[aria-label="보호자 문"]')).first()
  await el.click({ timeout: 5000 }).catch(async e => {
    const cover = (String(e.message).match(/<img[^>]*class="([^"]+)"[^>]*data-game-layer="([^"]+)"/) ?? []).slice(1).join(' ')
    blocked.push({ target: '보호자 문', cover: cover || String(e.message).split(/\r?\n/)[0].slice(0, 120) })
    console.log('  (가림) 보호자 문 —', cover)
    await el.evaluate(b => b.click())
  })
}
let n = 0
const quiet = async () => { await page.waitForTimeout(700); const t = Date.now(); while (Date.now() - t < 60_000) { if (!(await page.evaluate(() => window.__walkAudio?.playing ?? 0).catch(() => 0))) return; await page.waitForTimeout(300) } }
async function shot(name) {
  n++
  const file = `${String(n).padStart(2, '0')}-${name}.png`
  await page.screenshot({ path: SP + file })
  const bs = await buttons(page)
  const text = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 500)
  const played = await page.evaluate(() => window.__walkAudio?.played.slice(-5) ?? []).catch(() => [])
  log.push({ n, name, url: page.url().replace(BASE, ''), file, buttons: bs.slice(0, 40), text, played })
  console.log(`#${n} ${name} ${page.url().replace(BASE, '')}\n  ${JSON.stringify(bs).slice(0, 500)}\n  ${text.slice(0, 200)}`)
}
const tap = async (selector, label) => { const el = page.locator(selector).first(); if (!(await el.count())) { console.log('  없음', label ?? selector); return false } await el.click({ force: true, timeout: 10_000 }).catch(() => console.log('  못 누름', label ?? selector)); await page.waitForTimeout(2500); return true }

await openAdult()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(5000)
await page.reload({ timeout: 180_000 }); await page.waitForTimeout(8000)
await shot('home')

// 바다 → 섬 1
if (await tap('[aria-label="배 타고 지도 보기"]', '배 타고 지도 보기')) {
  await page.waitForTimeout(2500); await shot('sea')
  if (await tap('[aria-label$="길 보기"]', '섬 길 보기')) { await page.waitForTimeout(2500); await shot('island-1') }
  await tap('[aria-label="바다 지도로"]', '바다 지도로'); await tap('[aria-label="홈으로"]', '홈으로')
}

// 코스(오늘 코스는 이미 끝났으면 그 화면 그대로 찍는다)
await page.goto(`${BASE}/everyen/play/course`, { timeout: 180_000 }); await page.waitForTimeout(6000)
await shot('course')
if (await page.locator('[aria-label="안내 듣고 활동 시작"]').count()) {
  await tap('[aria-label="안내 듣고 활동 시작"]'); await quiet(); await shot('course-activity')
}

// 완료 화면의 책 자리
await page.goto(`${BASE}/kids/complete`, { timeout: 180_000 }); await page.waitForTimeout(6000)
await shot('complete')

// 읽어 주기 책 — 완료 화면의 오늘의 책 입구
const bookBtn = (await buttons(page)).find(b => /^오늘의 책 .+ 읽기$/.test(b))
if (bookBtn) {
  await tap(`[aria-label="${bookBtn}"]`, bookBtn)
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(900)
    const bs = await buttons(page)
    if (bs.includes('책 읽으러 가기')) { await quiet(); await shot('book-premeet'); await tap('.guide-next:visible', '책 읽으러 가기'); continue }
    const pageLabel = bs.find(b => b.startsWith('여기서 끝까지 듣기')) ?? (bs.includes('질문으로') ? 'last' : undefined)
    if (pageLabel) { await quiet(); await shot(`book-page-${i}`); if (bs.includes('다음 쪽')) await tap('[aria-label="다음 쪽"]:visible'); else await tap('[aria-label="질문으로"]:visible'); continue }
    const pick = page.locator('[aria-label="그림 고르기"] button:enabled')
    if (await pick.count()) { await quiet(); await shot('book-question'); await pick.first().click({ force: true }); await page.waitForTimeout(800); await quiet(); continue }
    const next = bs.find(b => ['다음 질문', '다음'].includes(b))
    if (next) { await tap(`[aria-label="${next}"]:visible`, next); continue }
    if (bs.includes('닫기')) { await shot('book-done'); await tap('[aria-label="닫기"]:visible', '닫기'); break }
    await shot(`book-stuck-${i}`); break
  }
} else console.log('  완료 화면에 오늘의 책 입구 없음')

// 보호자 리포트
await page.goto(`${BASE}/everyen/play`, { timeout: 180_000 }); await page.waitForTimeout(6000)
await openAdult()
await passGate(page)
await page.waitForTimeout(4000)
await page.locator('details').evaluateAll(ds => ds.forEach(d => { d.open = true })).catch(() => {})
await shot('guardian')
const dialog = page.getByRole('dialog').last()
const report = page.getByText('읽은 양').first()
if (await report.count()) { await report.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(800); await shot('guardian-reading') }
fs.writeFileSync(SP + 'log.json', JSON.stringify({ blocked, log, audio: await page.evaluate(() => window.__walkAudio).catch(() => null) }, null, 1))
void dialog
await browser.close()
