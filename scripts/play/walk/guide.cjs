// scripts/play/walk/guide.cjs — 이끎 책 한 권을 홈에서 잇기 카드까지 걷는다(CLAUDE_CODE_PLAY_APP_SESSION_INSTRUCTION V2).
// PLAY_WALK_PROFILE(보호자 로그인된 프로필) · PLAY_WALK_BASE · PLAY_WALK_OUT(화면 저장 폴더) · GUIDE_LEAD=pip|adult · GUIDE_VIEW=land|port · GUIDE_BOOK(제목 일부, 없으면 첫 책) · GUIDE_OFFLINE=1(책을 연 뒤 비행기 모드) · GUIDE_TAP=1(단계마다 44px 미만 누름 대상 기록)
const { createRequire } = require('node:module')
const path = require('node:path')
const fs = require('node:fs')
const { chromium } = createRequire(path.resolve(__dirname, '../../../apps/web/package.json'))('@playwright/test')

const base = process.env.PLAY_WALK_BASE || 'http://localhost:3000'
const out = process.env.PLAY_WALK_OUT || path.resolve('output/claude-team/play-guide-walk')
const lead = process.env.GUIDE_LEAD === 'adult' ? 'adult' : 'pip'
const [w, h] = process.env.GUIDE_VIEW === 'port' ? [820, 1180] : [1180, 820]
const tag = `${process.env.GUIDE_VIEW === 'port' ? 'port' : 'land'}-${lead}${process.env.GUIDE_OFFLINE ? '-offline' : ''}`
fs.mkdirSync(out, { recursive: true })

;(async () => {
  const ctx = await chromium.launchPersistentContext(process.env.PLAY_WALK_PROFILE || require('node:os').tmpdir() + '/play-walk-profile', {})
  const page = ctx.pages()[0] ?? await ctx.newPage()
  globalThis.__page = page
  await page.setViewportSize({ width: w, height: h })
  const t0 = Date.now()
  const times = {}
  let n = 0
  const shot = async name => { await page.screenshot({ path: path.join(out, `${tag}-${String(++n).padStart(2, '0')}-${name}.png`) }) }
  await page.goto(base + '/everyen/play', { timeout: 180000 })
  await page.waitForSelector('.play-guide-home-book', { timeout: 90000 })
  await shot('home')
  const books = page.locator('.play-guide-home-book')
  await (process.env.GUIDE_BOOK ? books.filter({ hasText: process.env.GUIDE_BOOK }).first() : books.first()).click()
  if (process.env.GUIDE_OFFLINE) await ctx.setOffline(true)
  let last = ''
  let stepStart = Date.now()
  for (let guard = 0; guard < 80; guard++) {
    const flow = page.locator('.play-guide-flow')
    if (!(await flow.count())) break
    const step = await flow.getAttribute('data-step')
    if (step !== last) { if (last) times[last] = (times[last] ?? 0) + (Date.now() - stepStart); stepStart = Date.now(); await page.waitForTimeout(600); await shot(step); last = step; if (process.env.GUIDE_TAP) times['tap-' + step] = await page.evaluate(() => [...document.querySelectorAll('.play-guide-flow button, .play-guide-flow [role=button], .play-guide-flow [role=radio]')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44) }).map(el => el.className + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height))) }
    if (step === 'who') await page.getByRole('button', { name: lead === 'adult' ? /어른/ : /핍/ }).first().click()
    else if (step === 'open') {
      if (await page.locator('.guide-after .guide-next').count()) await page.locator('.guide-after .guide-next').first().click()
      else { await page.locator('.guide-option').first().click(); await page.waitForTimeout(400); await shot('open-picked') }
    } else if (step === 'read') {
      const next = page.getByRole('button', { name: '다음 쪽' })
      if (await next.count() && await next.first().isEnabled()) await next.first().click(); else await page.getByRole('button', { name: /책 끝|다 읽었|끝/ }).first().click().catch(() => undefined)
    } else if (step === 'check' && process.env.GUIDE_HANDOVER && await page.locator('.guide-band-pip').count()) {
      await page.locator('.guide-band-pip').first().click(); await page.waitForTimeout(500); await shot('handed-to-pip')
    } else if (step === 'check') {
      if (await page.locator('.guide-compare').count()) { await shot('compare'); await page.locator('.guide-compare .guide-next').first().click() }
      else if (await page.locator('.guide-say').count()) { await shot('say'); await page.locator('.guide-say .guide-skip').first().click() } else if (await page.locator('.guide-check-next').count()) { await shot('check-done'); await page.locator('.guide-check-next').first().click() }
      else {
        const spots = page.locator('.guide-spot')
        const basket = page.locator('.guide-basket')
        const slots = page.locator('.guide-check-slots')
        if (await basket.count()) {
          const k = Math.min(await spots.count(), 3)
          const open = page.locator('.guide-spot:not([disabled])'); for (let i = 0; i < k && await open.count(); i++) { await open.first().click(); await basket.first().click() }
          await page.getByRole('button', { name: '다 모았어요' }).click()
        } else if (await slots.count()) {
          const choices = page.locator('.guide-check-choice:not([disabled])')
          while (await choices.count()) await choices.first().click()
        } else if (await page.locator('.guide-check-side-item').count()) await page.locator('.guide-check-side-item').first().click()
        else if (await page.locator('.guide-check-pages').count()) await page.locator('.guide-check-choices button').first().click()
        else if (await page.locator('.guide-check-tally').count() || await spots.count()) {
          const k = await spots.count()
          const free = page.locator('.guide-spot:not([disabled]):not([data-on])'); for (let i = 0; i < 12 && await free.count(); i++) await free.first().click()
          await shot('check-counted')
          await page.locator('.guide-check-choice').filter({ hasText: String(k) }).first().click().catch(async () => page.locator('.guide-check-choice').first().click())
        }
        await page.waitForTimeout(800)
      }
    } else if (step === 'end' && await page.locator('.guide-dictation').count()) {
      if (await page.locator('.guide-dictation-choice').count()) { await shot('dictation-choose'); await page.locator('.guide-dictation-choice').first().click(); await page.waitForTimeout(800) }
      else if (await page.locator('.guide-dictation-after').count()) { await shot('dictation-after'); await page.locator('.guide-dictation-after .guide-next').click() }
      else { const tile = page.locator('.guide-dictation-tile:not([disabled])'); if (await tile.count()) await tile.first().click(); await page.waitForTimeout(1500) }
    } else if (step === 'end') await page.getByRole('button', { name: '다음' }).first().click()
    else if (step === 'link') { await page.waitForTimeout(500); await page.locator('.guide-link-actions button').last().click() }
    await page.waitForTimeout(700)
  }
  if (last) times[last] = (times[last] ?? 0) + (Date.now() - stepStart)
  if (process.env.GUIDE_OFFLINE) await ctx.setOffline(false)
  await page.waitForTimeout(1500)
  await shot('home-after')
  const mail = await page.locator('.play-guide-mail li').count()
  console.log(JSON.stringify({ tag, ms: Date.now() - t0, stepMs: times, mail }))
  await ctx.close()
})().catch(async e => { await globalThis.__page?.screenshot({ path: path.join(out, `${tag}-FAIL.png`) }).catch(() => undefined); console.error('FAIL', e.message.split('\n').slice(0, 14).join(' | ')); process.exit(1) })
