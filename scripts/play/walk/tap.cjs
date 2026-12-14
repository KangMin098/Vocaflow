// scripts/play/walk/tap.cjs — 패드 가로·세로에서 Play 홈·코스의 44px 미만 터치 대상을 잰다(PLAY_WALK_PROFILE 에 보호자 로그인된 프로필).
const { createRequire } = require('node:module')
const { chromium } = createRequire(require('node:path').resolve(__dirname, '../../../apps/web/package.json'))('@playwright/test')
;(async () => {
  const ctx = await chromium.launchPersistentContext((process.env.PLAY_WALK_PROFILE || require('node:os').tmpdir() + '/play-walk-profile'), {})
  const page = ctx.pages()[0] ?? await ctx.newPage()
  for (const [w, h] of [[1180, 820], [820, 1180]]) {
    await page.setViewportSize({ width: w, height: h })
    for (const p of ['/everyen/play', '/everyen/play/course']) {
      await page.goto((process.env.PLAY_WALK_BASE || 'http://localhost:3000') + '' + p, { timeout: 180000 }); await page.waitForTimeout(4000)
      const small = await page.$$eval('button, a[href], [role=button], select, input', els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { l: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) } }).filter(x => x.w < 44 || x.h < 44))
      console.log(`${w}x${h} ${p} -> ${new URL(page.url()).pathname} small=${JSON.stringify(small)}`)
    }
  }
  await ctx.close()
})().catch(e => { console.error('FAIL', e.message.split('\n')[0]); process.exit(1) })
