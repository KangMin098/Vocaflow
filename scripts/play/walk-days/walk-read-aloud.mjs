// 9차 읽어 주기 걷기: 홈의 「오늘의 책 … 읽기」→ 쪽마다 스크린샷·쪽 글·그 쪽에서 재생된 소리(문장별)·그림 위 낱말 그림 유무 → 질문마다 스크린샷 → 끝 화면.
// 쪽을 넘기는 것은 소리가 끝난 뒤(아이 속도 근사). 「이 쪽 다시 듣기」는 누르지 않는다 — 저절로 나오는 낭독만 센다. Chromium 전용(낭독 재생).
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/' + (process.env.OUT ?? 'read-aloud') + '/'
fs.mkdirSync(SP, { recursive: true })
const { browser, context, page } = await open()
const media = []
const actions = []
page.on('response', async r => { const q = r.request(); if (q.method() === 'POST' && q.headers()['next-action']) actions.push({ s: r.status(), at: new Date().toISOString(), body: (await r.text().catch(() => '')).slice(0, 160) }) })
page.on('response', r => { const u = r.url(); if (/\.(wav|mp3|m4a|ogg|webm)(\?|$)/.test(u)) media.push({ s: r.status(), u: u.replace(/^https?:\/\/[^/]+/, '').slice(0, 140) }) })
await context.addInitScript(() => {
  const s = { playing: 0, played: [], failed: [] }
  Object.assign(window, { __walkAudio: s })
  const nativePlay = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    const el = this
    const done = () => { s.playing = Math.max(0, s.playing - 1); el.removeEventListener('ended', done); el.removeEventListener('pause', done) }
    return nativePlay.call(el).then(() => { s.playing++; s.played.push(decodeURIComponent(el.src.split('/').slice(-2).join('/')).slice(0, 120)); el.addEventListener('ended', done); el.addEventListener('pause', done) }, e => { s.failed.push(`${e.name}:${el.src.split('/').pop()?.slice(0, 60)}`); throw e })
  }
})
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(Number(process.env.WAIT ?? 8000))
await page.reload({ timeout: 180_000 })
await page.waitForTimeout(Number(process.env.WAIT ?? 8000))
const played = () => page.evaluate(() => [...(window.__walkAudio?.played ?? [])]).catch(() => [])
const quiet = async () => { await page.waitForTimeout(600); const t = Date.now(); while (Date.now() - t < 90_000) { const p = await page.evaluate(() => window.__walkAudio?.playing ?? 0).catch(() => 0); if (!p) return; await page.waitForTimeout(300) } }
const click = async label => page.locator(`[aria-label="${label}"]:visible`).first().click({ force: true, timeout: 10_000 })
const home = await buttons(page)
await page.screenshot({ path: SP + 'home.png' })
const bookBtn = home.find(n => /^오늘의 책 .+ 읽기$/.test(n))
const log = { home, homeText: (await page.locator('body').innerText()).slice(0, 600), book: bookBtn ?? null, pages: [], questions: [] }
if (!bookBtn) { console.log('오늘의 책 단추 없음', JSON.stringify(home).slice(0, 600)); fs.writeFileSync(SP + 'log.json', JSON.stringify(log, null, 1)); await browser.close(); process.exit(1) }
console.log('book', bookBtn)
const t0 = Date.now()
await click(bookBtn)
let seen = 0
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(900)
  const bs = await buttons(page)
  const pageLabel = bs.find(n => n.startsWith('여기서 끝까지 듣기')) ?? (bs.includes('질문으로') ? '마지막 쪽(질문으로)' : undefined)
  if (pageLabel) {
    await quiet()
    const all = await played()
    const counter = await page.locator('.kids-today-book [aria-label$="쪽"], .kids-today-book [aria-label*="쪽 중"]').allInnerTexts().catch(() => [])
    const text = await page.locator('.kids-today-book .guide-reader-text').innerText().catch(() => '')
    const figures = await page.locator('.kids-today-book .today-reader-scene').count()
    const walkNote = await page.locator('.kids-today-book .guide-reader-walk').count()
    const n = log.pages.length + 1
    await page.screenshot({ path: SP + `page-${String(n).padStart(2, '0')}.png` })
    const entry = { n, s: Math.round((Date.now() - t0) / 1000), label: pageLabel, counter, text: text.replace(/\s+/g, ' ').trim(), sounds: all.slice(seen), figures, walkNote, buttons: bs.filter(b => !b.startsWith('보호자')).slice(0, 30) }
    seen = all.length
    log.pages.push(entry)
    console.log(`  page ${n} +${entry.s}s «${entry.text.slice(0, 80)}» sounds=${entry.sounds.length} figures=${figures} walk=${walkNote}`)
    if (bs.includes('다음 쪽')) { await click('다음 쪽'); continue }
    if (bs.includes('질문으로')) { await click('질문으로'); continue }
  }
  const pick = page.locator('[aria-label="그림 고르기"] button:enabled')
  if (await pick.count()) {
    await quiet()
    const prompt = await page.locator('.kids-today-book').innerText().catch(() => '')
    const choices = await pick.evaluateAll(els => els.map(e => e.getAttribute('aria-label')))
    const q = log.questions.length + 1
    await page.screenshot({ path: SP + `question-${q}.png` })
    const all = await played()
    await pick.first().click({ force: true })
    await page.waitForTimeout(400)
    await page.screenshot({ path: SP + `question-${q}-answered.png` })
    log.questions.push({ q, prompt: prompt.replace(/\s+/g, ' ').slice(0, 200), choices, sounds: all.slice(seen) })
    seen = all.length
    console.log(`  question ${q} choices=${choices.length}`)
    await quiet(); continue
  }
  // 15차: 미리 만나기(책 앞) — 낱말 듣기를 한 번 누르고 찍은 뒤 책으로
  if (bs.includes('책 읽으러 가기')) {
    log.premeet = (await page.locator('.kids-today-book').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300)
    if (bs.includes('낱말 듣기')) { log.premeetSoundOn = await page.locator(".guide-meet-sound").first().isEnabled().catch(() => null); await page.locator(".guide-meet-sound:enabled").first().click({ force: true, timeout: 10_000 }).catch(() => console.log('  낱말 듣기 못 누름')); await quiet() }
    await page.screenshot({ path: SP + `premeet-${i}.png` })
    // 추상 낱말은 장면 고르기 뒤에야 넘어간다 — 첫 장면을 고르고 찍는다
    const scene = page.locator('.guide-meet-scene:enabled')
    if (await scene.count()) { await scene.first().click({ force: true }); await page.waitForTimeout(600); await page.screenshot({ path: SP + `premeet-${i}-picked.png` }); log.premeetPicked = (await page.locator('.guide-meet-after').innerText().catch(() => '')).trim() }
    log.premeetSounds = (await played()).slice(seen); seen = (await played()).length
    console.log('  미리 만나기', log.premeet.slice(0, 120))
    await page.locator(".guide-next:visible").first().click({ force: true, timeout: 10_000 }); continue
  }
  const next = bs.find(n => ['다음 쪽', '질문으로', '다음 질문', '다음'].includes(n))
  if (next) { await click(next); continue }
  if (bs.includes('닫기')) { await page.screenshot({ path: SP + 'done.png' }); log.done = (await page.locator('body').innerText()).slice(0, 300); console.log('  끝 화면'); await click('닫기'); break }
  console.log('  규칙 없음', JSON.stringify(bs).slice(0, 500)); await page.screenshot({ path: SP + `stuck-${i}.png` }); log.stuck = bs; break
}
await page.waitForTimeout(Number(process.env.END_WAIT ?? 3000))
// 15차: 기록이 서버로 갔는지 — 서버 액션 응답과 기기 보낼 함(남았으면 못 보낸 것)
log.actions = actions
log.outbox = await page.evaluate(() => Object.keys(localStorage).filter(k => /book.?read|outbox/i.test(k)).map(k => ({ k, v: (localStorage.getItem(k) ?? '').slice(0, 400) }))).catch(() => null)
console.log('actions', JSON.stringify(actions), 'outbox', JSON.stringify(log.outbox))
const audio = await page.evaluate(() => window.__walkAudio)
log.summary = { seconds: Math.round((Date.now() - t0) / 1000), pages: log.pages.length, questions: log.questions.length, played: audio.played.length, failed: audio.failed, mediaBad: media.filter(m => m.s >= 400), mediaCount: media.length }
console.log(JSON.stringify(log.summary))
fs.writeFileSync(SP + 'log.json', JSON.stringify(log, null, 1))
await browser.close()
