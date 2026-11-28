// scripts/design/goal-path-motion-cases.mjs
// 남은 칸 → 근거 → 교재: 390 · 1440 의 누르기 전 · 전환 중 · 끝 캡처 + 짧은 녹화 + 빠른 전환 · 키보드 · 동작 줄이기 확인.
import fs from 'node:fs'
import path from 'node:path'
export async function run({ origin, out, chromium, server, assert }) {
  const browser = await chromium.launch()
  const shot = (page, name) => page.screenshot({ path: path.join(out, name) })
  const results = []
  try {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, recordVideo: w === 390 ? { dir: path.join(out, 'video'), size: { width: w, height: h } } : undefined })
      const page = await ctx.newPage()
      const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
      await page.goto(origin); await page.waitForSelector('[data-testid="remaining-cells"]')
      await page.locator('[data-testid="remaining-cells"]').scrollIntoViewIfNeeded()
      await page.evaluate(() => document.querySelector('[data-testid="remaining-cells"]').scrollIntoView({ block: 'start' }))
      await page.waitForTimeout(400)
      await shot(page, `${w}-1-before.png`)
      // 전환 중: 칸 → 근거 펼침 중간(240ms 중 ~110ms)
      await page.click('#cell-btn-R3-D2'); await page.waitForTimeout(60)
      await shot(page, `${w}-2-during.png`)
      await page.waitForTimeout(500)
      await page.getByRole('button', { name: '이 칸의 교재로 이어 보기' }).click()
      await page.waitForTimeout(600)
      await shot(page, `${w}-3-end.png`)
      // 학습자가 되돌아 다시 본다 · 빠른 전환
      await page.getByRole('button', { name: '① 내 응답' }).click(); await page.waitForTimeout(500)
      await page.click('#cell-btn-R2-D2'); await page.click('#cell-btn-V2-D2'); await page.click('#cell-btn-R3-D2'); await page.click('#cell-btn-V2-D2')
      await page.waitForTimeout(700)
      assert.equal(await page.locator('[data-testid="cell-panel"]').count(), 1)
      assert.equal(await page.getAttribute('[data-testid="remaining-cells"]', 'data-open'), 'V2-D2')
      // 키보드: Escape 닫기 → 초점 복귀 → Enter 로 다시 펼침
      await page.keyboard.press('Escape'); await page.waitForTimeout(350)
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'cell-btn-V2-D2')
      await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
      const kb = await page.getAttribute('[data-testid="remaining-cells"]', 'data-open')
      assert.equal(errors.length, 0, errors.join('\n'))
      results.push({ width: w, fastSwitchLast: 'V2-D2', keyboardOpened: kb })
      await ctx.close()
      if (w === 390) { const vid = fs.readdirSync(path.join(out, 'video')).find((f) => f.endsWith('.webm')); if (vid) fs.renameSync(path.join(out, 'video', vid), path.join(out, 'recording-390.webm')); fs.rmSync(path.join(out, 'video'), { recursive: true, force: true }) }
    }
    // 동작 줄이기: 움직임 없이 같은 뜻(선 · 문구)
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage(); await page.goto(origin); await page.waitForSelector('[data-testid="remaining-cells"]')
    await page.click('#cell-btn-R3-D2'); await page.getByRole('button', { name: '이 칸의 교재로 이어 보기' }).click(); await page.waitForTimeout(50)
    await page.evaluate(() => document.querySelector('[data-testid="remaining-cells"]').scrollIntoView({ block: 'start' }))
    await shot(page, '390-reduced-end.png')
    results.push({ reduced: await page.locator('text=근거 1/4 → 4/4 · 합 5/8').count() })
    await ctx.close()
  } finally { await browser.close(); server.close() }
  fs.writeFileSync(path.join(out, 'check.json'), JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results))
}
