// 오늘의 책 걷기: 쪽마다 「이 쪽 다시 듣기」→소리 끝까지 대기→다음 쪽, 끝나면 질문(첫 그림)→닫기. 시간·소리 실패를 기록.
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + '/' + (process.env.OUT ?? 'book') + '/'
fs.mkdirSync(SP, { recursive: true })
const { browser, context, page } = await open()
const media = [], actions = []
page.on('request', r => { if (r.method() === 'POST' && r.headers()['next-action']) actions.push({ at: Date.now(), done: null }) })
page.on('requestfinished', async r => { if (r.method() === 'POST' && r.headers()['next-action']) { const res = await r.response(); const a = actions.find(x => x.done === null); if (a) a.done = res?.status() ?? 'none' } })
page.on('requestfailed', r => { if (r.method() === 'POST' && r.headers()['next-action']) { const a = actions.find(x => x.done === null); if (a) a.done = 'failed:' + r.failure()?.errorText } })
page.on('response', r => { const u = r.url(); if (/\.(wav|mp3|m4a|ogg|webm)(\?|$)/.test(u) || u.includes('/media/') || u.includes('storage/v1/object')) media.push({ s: r.status(), u: u.replace(/^https?:\/\/[^/]+/, '').slice(0, 120) }) })
page.on('console', m => { if (m.type() === 'error') console.log('  console.error', m.text().slice(0, 160)) })
await context.addInitScript(() => {
  const s = { playing: 0, played: [], failed: [] }
  Object.assign(window, { __walkAudio: s })
  const nativePlay = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    const el = this
    const done = () => { s.playing = Math.max(0, s.playing - 1); el.removeEventListener('ended', done); el.removeEventListener('pause', done) }
    return nativePlay.call(el).then(() => { s.playing++; s.played.push(el.src.split('/').pop()?.slice(0, 60)); el.addEventListener('ended', done); el.addEventListener('pause', done) }, e => { s.failed.push(`${e.name}:${el.src.split('/').pop()?.slice(0, 60)}`); throw e })
  }
})
await page.getByRole('button', { name: '보호자와 프로필 보기' }).click()
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(4000)
await page.reload()
const quiet = async () => { await page.waitForTimeout(400); const t = Date.now(); while (Date.now() - t < 90_000) { const p = await page.evaluate(() => window.__walkAudio?.playing ?? 0).catch(() => 0); if (!p) return; await page.waitForTimeout(300) } }
const click = async label => page.locator(`[aria-label="${label}"]:visible`).first().click({ force: true, timeout: 10_000 })
const bookBtn = (await buttons(page)).find(n => /^오늘의 책 .+ 읽기$/.test(n))
if (!bookBtn) { console.log('오늘의 책 단추 없음', JSON.stringify(await buttons(page)).slice(0, 600)); await browser.close(); process.exit(1) }
console.log('book', bookBtn)
const t0 = Date.now()
await click(bookBtn)
let pages = 0
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(800)
  const bs = await buttons(page)
  const pageLabel = bs.find(n => n.startsWith('여기서 끝까지 듣기'))
  if (pageLabel) {
    pages++
    await click('이 쪽 다시 듣기').catch(() => {})
    await quiet()
    console.log(`  +${Math.round((Date.now() - t0) / 1000)}s ${pageLabel}`)
    if (bs.includes('다음 쪽')) { await click('다음 쪽'); continue }
    if (bs.includes('질문으로')) { await click('질문으로'); continue }
  }
  const pick = page.locator('[aria-label="그림 고르기"] button:enabled')
  if (await pick.count()) { await quiet(); await pick.first().click({ force: true }); console.log(`  +${Math.round((Date.now() - t0) / 1000)}s 질문 답`); await quiet(); continue }
  const next = bs.find(n => ['다음 쪽', '질문으로', '다음 질문', '다음'].includes(n))
  if (next) { await click(next); continue }
  if (bs.includes('닫기')) { await page.screenshot({ path: SP + 'done.png' }); console.log(`  +${Math.round((Date.now() - t0) / 1000)}s 끝 화면`, (await page.locator('body').innerText()).slice(0, 200).replace(/\n+/g, ' | ')); await click('닫기'); break }
  console.log('  규칙 없음', JSON.stringify(bs).slice(0, 500)); await page.screenshot({ path: SP + `stuck-${i}.png` }); break
}
await page.waitForTimeout(1000); { const t = Date.now(); while (actions.some(a => a.done === null) && Date.now() - t < 120_000) await page.waitForTimeout(500) }
console.log('server actions', JSON.stringify(actions.map(a => a.done)))
const audio = await page.evaluate(() => window.__walkAudio)
console.log(JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000), pages, played: audio.played.length, failed: audio.failed, mediaBad: media.filter(m => m.s >= 400), mediaCount: media.length }))
await browser.close()
