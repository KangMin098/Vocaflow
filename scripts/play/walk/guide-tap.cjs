// scripts/play/walk/guide-tap.cjs — 이끎 홈·누구·열기·읽기 화면에서 44px 미만 누름 대상을 센다(V4). node scripts/play/walk/guide-tap.cjs <보호자 로그인 프로필>
const { createRequire } = require('node:module')
const path = require('node:path')
const { chromium } = createRequire(path.resolve('apps/web/package.json'))('@playwright/test')
;(async () => {
  const ctx = await chromium.launchPersistentContext(process.argv[2], {})
  const page = ctx.pages()[0] ?? await ctx.newPage()
  await page.setViewportSize({ width: 1180, height: 820 })
  await page.goto('http://localhost:3001/everyen/play', { timeout: 180000 })
  await page.waitForSelector('.play-guide-home-book', { timeout: 120000 })
  const small = () => page.evaluate(() => [...document.querySelectorAll('.play-guide-flow button, .play-guide-flow [role=button], .play-guide-home button')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44) }).map(el => el.className + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height)))
  const out = { home: await small() }
  await page.locator('.play-guide-home-book').first().click()
  for (let i = 0; i < 14; i++) {
    await page.waitForTimeout(1500)
    const step = await page.locator('.play-guide-flow').getAttribute('data-step').catch(() => null)
    if (!step) break
    out[step + i] = await small()
    if (step === 'who') await page.getByRole('button', { name: /핍/ }).first().click()
    else if (step === 'open') { if (await page.locator('.guide-after .guide-next').count()) await page.locator('.guide-after .guide-next').first().click(); else await page.locator('.guide-option').first().click() }
    else if (step === 'read') { const n = page.getByRole('button', { name: '다음 쪽' }); if (await n.count() && await n.first().isEnabled()) await n.first().click(); else break }
    else break
  }
  console.log(JSON.stringify(out))
  await ctx.close()
})()
