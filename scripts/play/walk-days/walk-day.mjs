// scripts/play/walk-days/walk-day.mjs
// 18차: 통합 가지(feat/play-integration · 새 그래픽)로 검사 아이 다의 하루를 한 브라우저에서 처음부터 끝까지 걷는다.
// 홈 → 코스(오늘 코스가 남았으면 끝까지 · 이미 마쳤으면 그 화면) → 하루 마침 → 오늘의 책(종이 책 화면) → 한 권 더 → 보호자 리포트.
// 크기는 VIEW=<가로>x<세로>(walk-lib). 쓰는 것: 다의 코스 진행·활동 기록·사용 시간·읽은 기록(18차 승인 — 다 한 아이). 승인 밖 화면은 walk-lib 가 막는다.
// 실행: MSYS_NO_PATHCONV=1 WALK_OUT=<폴더> VIEW=1194x834 CHILD=<다 id> CHILD_NAME=검사2차-다초2 BROWSER=chromium node walk-day.mjs
import fs from 'node:fs'
import { open, passGate, buttons, CHILD_NAME, BASE } from './walk-lib.mjs'

const VIEW = process.env.VIEW ?? '1194x834'
const SP = `${process.env.WALK_OUT ?? 'walk-out'}/day-${VIEW}/`
fs.mkdirSync(SP, { recursive: true })
const { browser, context, page } = await open()
await context.addInitScript(() => {
  const s = { playing: 0, played: [], failed: [] }
  Object.assign(window, { __walkAudio: s })
  const nativePlay = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    const el = this
    const done = () => { s.playing = Math.max(0, s.playing - 1); el.removeEventListener('ended', done); el.removeEventListener('pause', done) }
    return nativePlay.call(el).then(() => { s.playing++; s.played.push(decodeURIComponent((el.currentSrc || el.src).split('/').pop() ?? '').slice(0, 60)); el.addEventListener('ended', done); el.addEventListener('pause', done) }, e => { s.failed.push(`${e.name}:${(el.src.split('/').pop() ?? '').slice(0, 60)}`); throw e })
  }
})
const posts = [], errors = [], blocked = [], waits = [], steps = []
page.on('response', res => { const req = res.request(); if (req.method() === 'POST' && req.headers()['next-action']) posts.push({ path: new URL(req.url()).pathname, status: res.status(), at: new Date().toISOString() }) })
page.on('pageerror', e => errors.push(String(e).slice(0, 200)))
let n = 0
const path = () => page.url().replace(BASE, '')
async function shot(name) {
  n++
  const file = `${String(n).padStart(2, '0')}-${name}.png`
  await page.screenshot({ path: SP + file })
  steps.push({ n, name, url: path(), buttons: (await buttons(page)).slice(0, 30) })
  console.log(`#${n} ${name} ${path()}`)
}
const quiet = async () => { await page.waitForTimeout(600); const t = Date.now(); while (Date.now() - t < 60_000) { if (!(await page.evaluate(() => window.__walkAudio?.playing ?? 0).catch(() => 0))) return; await page.waitForTimeout(300) } }
// 보통 누르기(가림 검사) — 가려지면 기록하고 요소를 직접 누른다.
async function press(locator, label) {
  const el = locator.first()
  if (!(await el.count())) { console.log('  없음', label); return false }
  // 21차: 저장 중(disabled · aria-busy)인 단추는 누르지 않고 풀릴 때까지 기다린다 — 서버 저장이 개발 서버에서 3~10초 걸려
  // 같은 단추를 5초씩 다시 누르다 시간 초과가 났다(앱은 저장 중 단추를 막는 것이 맞다).
  const busyAt = Date.now()
  while (Date.now() - busyAt < 30_000 && await el.evaluate(b => b.disabled || b.getAttribute('aria-busy') === 'true', undefined, { timeout: 2000 }).catch(() => false)) await page.waitForTimeout(300)
  if (Date.now() - busyAt > 400) { waits.push({ target: label, ms: Date.now() - busyAt }); console.log('  (저장 기다림)', label, Date.now() - busyAt, 'ms') }
  if (!(await el.count())) { console.log('  저장 뒤 사라짐', label); return true }
  await el.click({ timeout: 5000 }).catch(async e => {
    const cover = String(e.message).match(/<(\w+)[^>]*class="([^"]*)"[^>]*>[^\n]*intercepts pointer events/)
    // 21차: 시간 초과의 까닭을 잡는다 — 요소 자체·자리·움직이는 조상(Playwright 는 멈춘 요소만 누른다)
    const why = await el.evaluate(b => {
      const r = b.getBoundingClientRect(), moving = []
      for (let n = b; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.animationName !== 'none' || (cs.transitionDuration !== '0s' && cs.transitionProperty !== 'none')) moving.push(`${n.tagName.toLowerCase()}.${String(n.className).split(' ').slice(0, 2).join('.')} anim=${cs.animationName}/${cs.animationIterationCount} tr=${cs.transitionProperty}:${cs.transitionDuration}`) }
      return { html: b.outerHTML.slice(0, 160), box: [r.x, r.y, r.width, r.height].map(Math.round), disabled: !!b.disabled, moving: moving.slice(0, 5), url: location.pathname }
    }, undefined, { timeout: 2000 }).catch(() => null)
    blocked.push({ target: label, cover: cover ? `${cover[1]}.${cover[2]}` : String(e.message).split(/\r?\n/)[0].slice(0, 140), why, log: String(e.message).split(/\r?\n/).slice(1, 9).map(x => x.trim().slice(0, 140)) })
    console.log('  (가림)', label, blocked.at(-1).cover)
    await el.evaluate(b => b.click(), undefined, { timeout: 5000 }).catch(() => console.log("  (사라짐)", label))
  })
  return true
}
const adultDoor = () => page.getByRole('button', { name: '보호자와 프로필 보기' }).or(page.locator('[aria-label="보호자 문"]'))

// 1) 홈 — 19차: 로그인 직후엔 홈이 아직 안 그려져 문을 못 찾았다. 보일 때까지(최대 90초) 기다린다.
await adultDoor().first().waitFor({ state: 'visible', timeout: 90_000 })
await press(adultDoor(), '보호자 문(들어가기)')
await passGate(page)
await page.locator('.kids-profile-list button').filter({ hasText: CHILD_NAME }).click()
await page.waitForTimeout(5000)
await page.reload({ timeout: 180_000 }); await page.waitForTimeout(8000)
await shot('home')
const homeRetry = await page.getByText('불러오지 못한').count()

// 2) 코스 — walk-explore 규칙(소리 기다림 · 시범 · 긋기 · 답 · 낱말 카드)
await page.goto(`${BASE}/everyen/play/course`, { timeout: 180_000 }); await page.waitForTimeout(6000)
await shot('course')
const course = { activities: 0, combo: [], run: 0, finished: false, alreadyDone: false }
const frame = /^(섬으로 돌아가기|코스 나가기 확인|핍 안내 다시 듣기|천천히 듣기 (켜기|끄기)|문제 소리 다시 듣기|낱말 다시 듣기|보호자와 프로필 보기|홈으로)$/
const tapped = new Set()
let prev = '', same = 0, blank = 0
for (let step = 0; step < Number(process.env.STEPS ?? 160); step++) {
  await page.waitForTimeout(900)
  await quiet()
  const bs = await buttons(page)
  if (!bs.length && blank++ < 15) { await page.waitForTimeout(2500); continue }
  const probe = await page.evaluate(() => ({
    complete: !!document.querySelector('.pc-complete, .kids-complete'),
    combo: document.querySelector('[data-combo], .pc-combo, .kids-combo')?.textContent?.trim().slice(0, 30) ?? null,
    run: !!document.querySelector('[data-run-moment], .pc-run, .kids-run-moment'),
  })).catch(() => ({ complete: false, combo: null, run: false }))
  if (probe.combo) course.combo.push(probe.combo)
  if (probe.run) course.run++
  if (probe.complete || /complete/.test(path())) { course.finished = step > 0; course.alreadyDone = step === 0; break }
  // 코스 밖으로 나갔으면(홈 등) 코스 걷기를 멈춘다 — 홈의 단추를 코스 단추로 누르지 않는다
  if (!/\/course/.test(path())) { await shot('course-left'); course.left = path(); break }
  const sig = JSON.stringify(bs)
  if (sig === prev) {
    if (++same > (bs.includes('함께 소리 듣기') ? 30 : 6)) {
      await shot('course-stuck')
      // 멈춘 화면의 단추 — 이름·자리·덮개(20차 회귀 걷기: 「다음 활동」이 눌러지지 않던 것)
      course.stuck = await page.evaluate(() => [...document.querySelectorAll('button, a[aria-label]')].map(b => {
        const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        return { name: (b.getAttribute('aria-label') || b.textContent.trim()).slice(0, 30), cls: String(b.className).slice(0, 50), box: [r.x, r.y, r.width, r.height].map(Math.round), disabled: !!b.disabled, top: at === b || b.contains(at) ? 'self' : String(at?.className || at?.tagName).slice(0, 50) }
      })).catch(() => null)
      break
    }
  } else { same = 0; prev = sig }
  if (bs.includes('핍 시범 건너뛰기')) { await page.locator('[aria-label="핍 시범 건너뛰기"]').waitFor({ state: 'hidden', timeout: 40_000 }).catch(() => page.locator('[aria-label="핍 시범 건너뛰기"]').click({ force: true })); continue }
  const pad = page.locator('[role=application]:visible')
  if (await pad.count() && (await pad.first().getAttribute('data-drawn')) !== 'true') {
    const b = await pad.first().boundingBox()
    await page.mouse.move(b.x + b.width * .65, b.y + b.height * .2); await page.mouse.down()
    for (const [x, y] of [[.45, .2], [.35, .35], [.5, .5], [.65, .65], [.55, .8], [.35, .8]]) await page.mouse.move(b.x + b.width * x, b.y + b.height * y, { steps: 8 })
    await page.mouse.up(); continue
  }
  const order = ['오늘 코스 시작', '오늘 코스 이어하기', '안내 듣고 활동 시작', '다음 활동', '다음 장면', '녹음 없이 소리 내어 말했어요', '한 번 더', '다시 만나기 다음', '소리 찾기 시작']
  const hit = order.find(x => bs.includes(x))
  if (hit) {
    if (hit === '안내 듣고 활동 시작') { course.activities++; await shot(`course-activity-${course.activities}`) }
    // 시작 단추는 보통 누르기로(움직이는 단추가 누를 수 있는지 — 16차 표 11)
    await press(page.locator(`[aria-label="${hit}"]:visible, button:visible:text-is("${hit}")`), hit)
    continue
  }
  // 단원 확인 「다시 만나기」: 문제 소리를 먼저 들어야 화살표가 나온다(그림만 누르면 같은 화면에 머문다)
  if (bs.includes('함께 소리 듣기') && !tapped.has(`${sig}|prompt`)) { tapped.add(`${sig}|prompt`); await page.locator('[aria-label="함께 소리 듣기"]:visible').first().click({ timeout: 8000, force: true }).catch(() => {}); await page.waitForTimeout(2500); continue }
  const ans = page.locator('.kids-choices:visible .kids-answer:enabled, .pc-choices:visible button:enabled')
  if (await ans.count()) { await ans.nth(Math.floor(Math.random() * await ans.count())).click({ timeout: 8000, force: true }).catch(() => {}); continue }
  const card = bs.find(x => /^.+ 듣기$/.test(x) && !/안내|천천히|다시 듣기|이 쪽/.test(x) && !tapped.has(`${sig}|${x}`))
  if (card) { tapped.add(`${sig}|${card}`); await page.locator(`[aria-label="${card}"]:visible`).first().click({ timeout: 8000, force: true }).catch(() => {}); continue }
  const left = bs.filter(x => !frame.test(x) && !/듣기$/.test(x) && !tapped.has(`${sig}|${x}`))
  if (!left.length && bs.some(x => !frame.test(x) && !/듣기$/.test(x))) for (const k of [...tapped]) if (k.startsWith(`${sig}|`)) tapped.delete(k)
  const choice = left.length ? left[Math.floor(Math.random() * left.length)] : undefined
  if (choice) { tapped.add(`${sig}|${choice}`); await page.locator(`[aria-label="${choice}"]:visible, button:visible:text-is("${choice}")`).first().click({ timeout: 8000, force: true }).catch(() => {}); continue }
  await shot('course-norule'); break
}

// 3) 하루 마침
if (!/complete/.test(path())) { await page.goto(`${BASE}/kids/complete`, { timeout: 180_000 }); await page.waitForTimeout(7000) } else await page.waitForTimeout(4000)
await quiet()
await shot('day-done')
const dayDone = await page.evaluate(() => ({
  growth: !!document.querySelector('[data-today-growth], .today-growth, .pc-growth'),
  metWords: document.querySelectorAll('[data-met-word], .today-met-words li, .pc-met-word').length,
  cover: document.querySelector('.pc-complete img, .pc-complete-book img')?.getAttribute('src')?.split('/').pop()?.slice(0, 60) ?? null,
})).catch(() => null)

// 4) 오늘의 책(종이 책 화면)
const book = { opened: false, meet: 0, pages: [], asked: false, done: false, art: [] }
const entry = page.locator('.pt-entry[data-destination="today-book"]')
if (await press(entry, '오늘의 책 입구')) {
  book.opened = true
  await page.waitForTimeout(2500)
  for (let i = 0; i < 90; i++) {
    const bs = await buttons(page)
    if (bs.includes('낱말 만나러 가기') || bs.includes('다음 낱말') || bs.includes('책 읽으러 가기')) { book.meet++; await quiet(); if (book.meet <= 2 || bs.includes('책 읽으러 가기')) await shot(`book-meet-${book.meet}`); await page.locator('.guide-next:visible').first().click({ force: true }); await page.waitForTimeout(1800); continue }
    if (bs.includes('다음 쪽') || bs.includes('질문으로')) {
      await page.waitForTimeout(2500)
      const st = await page.evaluate(() => ({ art: document.querySelector('.pb-scene')?.getAttribute('data-book-art') ?? null, lit: document.querySelectorAll('.pb-line [data-lit]').length, active: document.querySelector('.pb-sentence[data-active]')?.textContent?.trim().slice(0, 50) ?? null }))
      book.pages.push(st); book.art.push(st.art)
      await shot(`book-page-${book.pages.length}`)
      await quiet()
      await press(page.locator(bs.includes('다음 쪽') ? '[aria-label="다음 쪽"]:visible' : '[aria-label="질문으로"]:visible'), bs.includes('다음 쪽') ? '다음 쪽' : '질문으로')
      await page.waitForTimeout(1200); continue
    }
    const pick = page.locator('[aria-label="그림 고르기"] button:enabled')
    if (await pick.count()) { await quiet(); if (!book.asked) await shot('book-question'); book.asked = true; await pick.first().click({ force: true }); await page.waitForTimeout(1500); continue }
    const next = bs.find(x => ['다음 질문', '다음'].includes(x))
    if (next) { await page.locator(`[aria-label="${next}"]:visible`).first().click({ force: true }); await page.waitForTimeout(1200); continue }
    if (await page.getByText('오늘의 책을 다 읽었어요!').count()) { await page.waitForTimeout(2600); book.done = true; await shot('book-done'); break }
    await page.waitForTimeout(900)
  }
} else console.log('  하루 마침에 오늘의 책 입구 없음')
// 보낼 함이 빌 때까지
const outbox = () => page.evaluate(() => Object.entries(localStorage).filter(([k, v]) => k.startsWith('everyen-play-book-read-outbox') && v && v !== '[]').length).catch(() => 0)
for (let t = 0; t < 60 && (await outbox()); t++) await page.waitForTimeout(1000)
const outboxLeft = await outbox()

// 5) 한 권 더
const more = { offered: 0, opened: false }
const moreBooks = page.locator('[data-more-book]')
more.offered = await moreBooks.count()
if (more.offered) {
  await shot('more-books')
  await press(moreBooks, '한 권 더')
  await page.waitForTimeout(4000); await quiet()
  more.opened = true
  await shot('more-open')
  const bs = await buttons(page)
  if (bs.includes('책 읽으러 가기') || bs.includes('낱말 만나러 가기')) { await page.locator('.guide-next:visible').first().click({ force: true }).catch(() => {}); await page.waitForTimeout(3000); await shot('more-first') }
}

// 6) 보호자 리포트
await page.goto(`${BASE}/everyen/play`, { timeout: 180_000 }); await page.waitForTimeout(7000)
await press(adultDoor(), '보호자 문(리포트)')
await passGate(page)
await page.waitForTimeout(4000)
await page.locator('details').evaluateAll(ds => ds.forEach(d => { d.open = true })).catch(() => {})
await shot('guardian')
const reading = page.getByText('읽은 양').first()
if (await reading.count()) { await reading.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(800); await shot('guardian-reading') }

const result = { view: VIEW, child: CHILD_NAME, homeRetry, course, dayDone, book, outboxLeft, more, blocked, waits, posts, errors, audio: await page.evaluate(() => window.__walkAudio).catch(() => null), steps }
fs.writeFileSync(SP + 'log.json', JSON.stringify(result, null, 1))
console.log(JSON.stringify({ ...result, steps: steps.length, audio: undefined }, null, 1))
await browser.close()
