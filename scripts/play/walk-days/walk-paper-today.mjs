// scripts/play/walk-days/walk-paper-today.mjs
// 17차 확인 걷기: 새 그래픽(papercut)에서 다로 홈 → 완료 화면의 오늘의 책 → 미리 만나기 → 문장별 읽어 주기 → 질문 → 끝을 걷고 1194×834 로 찍는다.
// 쪽마다 읽는 문장(data-active)·불 켜진 낱말(data-lit)이 바뀌는지 적고, 끝 화면에서 보낼 함이 빌 때까지 머물러 기록 요청이 서버에 닿게 한다.
// 쓰는 것: 다의 오늘의 책 읽은 기록·사용 시간(16차 승인). 쓰기 화면 밖은 walk-lib 가 막는다.
// 실행: MSYS_NO_PATHCONV=1 WALK_OUT=<폴더> CHILD=<다 id> CHILD_NAME=검사2차-다초2 BROWSER=chromium [PICK=0] node walk-paper-today.mjs
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME, BASE } from './walk-lib.mjs'
const SP = (process.env.WALK_OUT ?? 'walk-out') + `/paper-today-${process.env.VIEW ?? '1194x834'}/`
const PICK = Number(process.env.PICK ?? 0)
fs.mkdirSync(SP, { recursive: true })
const { browser, page } = await open()
await page.addInitScript(() => {
  const log = (window.__audioLog = [])
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    const name = (this.currentSrc || this.src).split('/').pop()?.slice(0, 16) ?? ''
    const t0 = performance.now()
    for (const ev of ['playing', 'ended', 'error']) this.addEventListener(ev, () => log.push(`${ev} ${name} +${Math.round(performance.now() - t0)}`), { once: true })
    return play.call(this)
  }
})
const posts = []
page.on('response', res => { const req = res.request(); if (req.method() === 'POST' && req.headers()['next-action']) posts.push({ path: new URL(req.url()).pathname, status: res.status(), at: new Date().toISOString(), body: (req.postData() ?? '').slice(0, 600) }) })
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 200)))
let n = 0
async function shot(name) { n++; await page.screenshot({ path: `${SP}${String(n).padStart(2, '0')}-${name}.png` }); console.log(`#${n} ${name}`) }
const outbox = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('everyen-play-book-read-outbox')).map(([k, v]) => [k, v.slice(0, 300)])).catch(() => [])
const readerState = () => page.evaluate(() => {
  const flow = document.querySelector('.pt-flow')
  return {
    inPaperFlow: !!flow, inBody: flow?.parentElement === document.body,
    classicFlow: !!document.querySelector('.play-guide-flow:not(.picture-walk)'),
    active: [...document.querySelectorAll('.pb-sentence[data-active="true"], .pb-sentence[data-active=""]')].map(e => e.textContent?.trim().slice(0, 60)),
    lit: document.querySelectorAll('[data-lit="true"], [data-lit=""]').length,
    sentences: document.querySelectorAll('.pb-sentence').length,
    bookArt: document.querySelector('.pb-scene')?.getAttribute('data-book-art') ?? null,
    picture: (() => { const img = document.querySelector('.pb-picture'); const r = img?.getBoundingClientRect(); return img ? { natural: `${img.naturalWidth}x${img.naturalHeight}`, shown: `${Math.round(r.width)}x${Math.round(r.height)}`, src: (img.getAttribute('src') ?? '').split('/').slice(-2).join('/').slice(0, 90) } : null })(),
  }
})

const adult = page.getByRole('button', { name: '보호자와 프로필 보기' }).or(page.locator('[aria-label="보호자 문"]')).first()
await adult.click({ timeout: 5000 }).catch(() => adult.evaluate(b => b.click()))
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(6000)
await shot('home')
await page.goto(`${BASE}/kids/complete`, { timeout: 180_000 }); await page.waitForTimeout(7000)
await shot('complete-book-slot')
const entry = page.locator('.pt-entry[data-destination="today-book"]').first()
if (!(await entry.count())) { console.log('완료 화면에 종이 오늘의 책 입구 없음', await buttons(page)); await browser.close(); process.exit(2) }
await entry.click({ force: true }); await page.waitForTimeout(2500)
const pages = []
const seen = {}
let picked = null, askShot = false
for (let i = 0; i < 80; i++) {
  const bs = await buttons(page)
  if (bs.includes('낱말 만나러 가기')) { await shot('meet-names'); await page.locator('.guide-next:visible').first().click({ force: true }); await page.waitForTimeout(1800); continue }
  if (bs.includes('다음 낱말')) { await shot('meet-word'); await page.locator('.guide-next:visible').first().click({ force: true }); await page.waitForTimeout(1800); continue }
  if (bs.includes('책 읽으러 가기')) {
    await shot('meet'); await page.locator('.guide-next:visible').first().click({ force: true })
    for (let t = 0; t < 60; t++) { const st = await readerState(); if (st.active.length) { seen[1] = { active: st.active, lit: st.lit }; break } await page.waitForTimeout(150) }
    await page.waitForTimeout(1200); continue
  }
  if (bs.includes('다음 쪽') || bs.includes('질문으로')) {
    await page.waitForTimeout(2500)
    const early = await readerState()
    await shot(`read-page-${pages.length + 1}`)
    await page.waitForTimeout(4500)
    const late = await readerState()
    pages.push({ early, late })
    await page.locator(bs.includes('다음 쪽') ? '[aria-label="다음 쪽"]:visible' : '[aria-label="질문으로"]:visible').first().click({ force: true })
    for (let t = 0; t < 60; t++) { const st = await readerState(); if (st.active.length) { seen[pages.length + 1] = { active: st.active, lit: st.lit }; break } await page.waitForTimeout(150) }
    await page.waitForTimeout(800)
    continue
  }
  const pick = page.locator('[aria-label="그림 고르기"] button:enabled')
  if (!picked && await pick.count()) {
    if (!askShot) { await page.waitForTimeout(1500); await shot('question'); askShot = true }
    const target = pick.nth(Math.min(PICK, (await pick.count()) - 1))
    picked = await target.evaluate(b => ({ label: b.getAttribute('aria-label') ?? b.textContent?.trim() }))
    await target.click({ force: true }); await page.waitForTimeout(500); await shot('picked'); await page.waitForTimeout(1500); continue
  }
  if (await page.getByText('오늘의 책을 다 읽었어요!').count()) { await page.waitForTimeout(2600); await shot('done'); break }
  await page.waitForTimeout(900)
}
let left = await outbox()
for (let t = 0; t < 60 && left.some(([, v]) => v && v !== '[]'); t++) { await page.waitForTimeout(1000); left = await outbox() }
await shot('done-after-flush')
const audioLog = await page.evaluate(() => window.__audioLog ?? []).catch(() => [])
const result = { audioLog, sentenceLitAfterTurn: seen, child: CHILD_NAME, pick: PICK, picked, pages, outboxAfter: left, posts, errors }
fs.writeFileSync(SP + 'log.json', JSON.stringify(result, null, 1))
console.log(JSON.stringify(result, null, 1))
await browser.close()
