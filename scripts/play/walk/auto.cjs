// scripts/play/walk/auto.cjs — 코스 자동 걷기: 한 브라우저 세션에서 활동 무대의 첫 사용 가능 단추를 누르고(캔버스는 긋기), 매 단계 화면을 남긴다.
// usage: W=1180 H=820 node auto.cjs <prefix> [maxSteps]
const fs = require('node:fs')
const { createRequire } = require('node:module')
const { chromium } = createRequire(require('node:path').resolve(__dirname, '../../../apps/web/package.json'))('@playwright/test')
const W = Number(process.env.W || 1180), H = Number(process.env.H || 820)
const [, , prefix = 'a', maxArg = '120'] = process.argv
const SKIP = /나가기|안내 다시|천천히|안내 듣기$|다시 듣기|닫기|보호자/
;(async () => {
  const ctx = await chromium.launchPersistentContext((process.env.PLAY_WALK_PROFILE || require('node:os').tmpdir() + '/play-walk-profile'), { viewport: { width: W, height: H }, permissions: ['microphone'], args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] })
  const page = ctx.pages()[0] ?? await ctx.newPage()
  const log = []
  page.on('pageerror', e => log.push('pageerror ' + e.message.slice(0, 100)))
  await page.goto((process.env.PLAY_WALK_BASE || 'http://localhost:3000') + '/everyen/play/course', { timeout: 180000 })
  await page.waitForTimeout(3000)
  let last = '', same = 0
  for (let i = 0; i < Number(maxArg); i++) {
    const path = new URL(page.url()).pathname
    if (!path.endsWith('/course')) { log.push(`left course -> ${path}`); break }
    const scene = await page.locator('main.kids-course').getAttribute('data-scene').catch(() => null)
    const buttons = await page.$$eval('main.kids-course button', els => els.map((e, idx) => ({ idx, label: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30), on: !e.disabled && !!e.offsetParent, header: !!e.closest('header') })))
    const usable = buttons.filter(b => b.on && !b.header && !/나가기|천천히|핍 안내|지우고|다시 듣기|소리 듣기|낱말 듣기|듣기$/.test(b.label))
    const sig = `${scene}|${usable.map(b => b.label).join(',')}`
    if (sig === last) same++; else { same = 0; last = sig }
    if (i % 3 === 0 || same === 0) await page.screenshot({ path: `${process.env.PLAY_WALK_OUT || require('node:os').tmpdir()}/${prefix}-${String(i).padStart(3, '0')}.png` })
    log.push(`${i} scene=${scene} usable=[${usable.map(b => b.label).join(' / ')}]`)
    const pad = page.locator('svg.kids-trace-pad').first()
    if (await pad.count() && await pad.isVisible()) {
      const pts = await pad.evaluate(svg => {
        const road = svg.querySelector('.kids-trace-guide-road'), m = svg.getScreenCTM(), out = []
        if (road && m) { const len = road.getTotalLength(); for (let t = 0; t <= 80; t++) { const p = road.getPointAtLength(len * t / 80); out.push([p.x * m.a + p.y * m.c + m.e, p.x * m.b + p.y * m.d + m.f]) } }
        else { const r = svg.getBoundingClientRect(); for (let t = 0; t <= 40; t++) out.push([r.left + r.width * (0.3 + 0.4 * (t % 2)), r.top + r.height * (0.2 + 0.6 * t / 40)]) }
        return out
      })
      await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down()
      for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y, { steps: 2 })
      await page.mouse.up(); await page.waitForTimeout(1500)
      log.push(`traced ${pts.length}`)
    }
    const canvas = page.locator('main.kids-course canvas').first()
    if (await canvas.count() && await canvas.isVisible()) {
      const box = await canvas.boundingBox()
      if (box) { await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3); await page.mouse.down(); for (let t = 0; t <= 10; t++) await page.mouse.move(box.x + box.width * (0.3 + t * 0.04), box.y + box.height * (0.3 + t * 0.04)); await page.mouse.up() }
    }
    // 첫 선택: 고르기 단추 우선(같은 장면이 오래 멈추면 다음 후보로)
    const answers = (process.env.ANS || '').split(',').filter(Boolean)
    const preferred = usable.find(b => answers.some(a => b.label === a || b.label.startsWith(a + ' ') || b.label.endsWith(' ' + a))) ?? usable.find(b => /녹음 없이|말했어요|다음 활동|다음|끝$|완료/.test(b.label) && !/녹음 끝내기/.test(b.label))
    const pick = preferred ?? usable.filter(b => !/녹음/.test(b.label))[same % Math.max(1, usable.filter(b => !/녹음/.test(b.label)).length)] ?? usable[0]
    if (pick) await page.locator('main.kids-course button').nth(pick.idx).click({ timeout: 3000 }).catch(async () => { log.push('dom click ' + pick.label); await page.locator('main.kids-course button').nth(pick.idx).evaluate(el => el.click()).catch(() => log.push('click fail ' + pick.label)) })
    await page.waitForTimeout(same > 2 ? 4000 : 2200)
    if (same > 12) { log.push('stuck'); break }
  }
  await page.screenshot({ path: `${process.env.PLAY_WALK_OUT || require('node:os').tmpdir()}/${prefix}-end.png` })
  fs.writeFileSync(`${process.env.PLAY_WALK_OUT || require('node:os').tmpdir()}/${prefix}-log.txt`, log.join('\n'))
  console.log(log.slice(-25).join('\n'))
  await ctx.close()
})().catch(e => { console.error('FAIL', e.message.split('\n')[0]); process.exit(1) })
