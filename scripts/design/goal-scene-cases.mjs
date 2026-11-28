// scripts/design/goal-scene-cases.mjs
// 2차 장면: 390 · 1440 의 누르기 전 · 응답 · 교재 캡처, 글 가린 390 캡처, 녹화, 글 예산 · 그림 넓이 측정,
// 빠른 전환 · 키보드 · 동작 줄이기 확인, 장면 자료 JSON(영상 inputProps) 내보내기.
import fs from 'node:fs'
import path from 'node:path'

async function budget(page, vw, vh) {
  return page.evaluate(([vw, vh]) => {
    const sc = document.querySelector('[data-testid="guide-scene"]')
    const vis = (el) => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && st.visibility !== 'hidden' }
    const html = [...sc.querySelectorAll('h3, nav button, button[class*=primary], summary')].filter(vis).map((e) => e.innerText.trim()).filter(Boolean)
    const svgTexts = [...sc.querySelectorAll('svg text')].filter((t) => { let o = 1; for (let e = t; e && e.tagName !== 'svg'; e = e.parentElement) o *= Number(e.getAttribute('opacity') ?? 1); return o > 0.05 && vis(t) }).map((t) => t.textContent.trim()).filter(Boolean)
    const sentences = html.filter((t) => /요$|다$|[.!?]$/.test(t))
    const svg = sc.querySelector('svg').getBoundingClientRect()
    const h = Math.max(0, Math.min(svg.bottom, vh) - Math.max(svg.top, 0)), w = Math.min(svg.right, vw) - Math.max(svg.left, 0)
    const sizes = [...sc.querySelectorAll('svg text, h3')].filter(vis).map((e) => ({ t: e.textContent.trim(), s: Number(e.getAttribute('font-size')) || parseFloat(getComputedStyle(e).fontSize) }))
    const biggest = sizes.sort((a, b) => b.s - a.s)[0]
    return { sentences, sentenceChars: sentences.join('').replace(/\s/g, '').length, labels: svgTexts, buttons: html.filter((t) => !sentences.includes(t)), pictureRatio: +((w * h) / (vw * vh)).toFixed(3), biggest }
  }, [vw, vh])
}

export async function run({ origin, out, chromium, server, assert }) {
  const browser = await chromium.launch()
  const shot = (page, name) => page.screenshot({ path: path.join(out, name) })
  const results = { budget: [], checks: [] }
  const settle = (page) => page.waitForTimeout(650)
  const toTop = (page) => page.evaluate(() => { const el = document.querySelector('[data-testid="guide-scene"]'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 12) })
  try {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, recordVideo: w === 390 ? { dir: path.join(out, 'video'), size: { width: w, height: h } } : undefined })
      const page = await ctx.newPage()
      const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
      await page.goto(origin); await page.waitForSelector('[data-testid="guide-scene"]')
      if (w === 390) fs.writeFileSync(path.join(out, 'scene-data.json'), JSON.stringify(await page.evaluate(() => globalThis.__sceneData), null, 2))
      await toTop(page); await settle(page)
      const states = [['1-before', null], ['2-response', () => page.click('#scene-cell-R3-D2')], ['3-book', () => page.getByRole('button', { name: '교재로 →' }).click()]]
      for (const [name, act] of states) {
        if (act) { await act(); await page.waitForTimeout(900) }
        await shot(page, `${w}-${name}.png`)
        results.budget.push({ width: w, state: name, ...(await budget(page, w, h)) })
        if (w === 390) {
          const tag = await page.addStyleTag({ content: '[data-testid="guide-scene"] h3,[data-testid="guide-scene"] details,[data-testid="guide-scene"] nav,[data-testid="guide-scene"] button[class*=primary]{visibility:hidden!important}' })
          await shot(page, `390-masked-${name}.png`)
          await tag.evaluate((t) => t.remove())
        }
      }
      await page.getByRole('button', { name: '① 응답' }).click(); await settle(page)
      for (const id of ['R2-D2', 'V2-D2', 'R3-D2', 'V2-D2']) await page.click(`#scene-cell-${id}`, { force: true })
      await page.waitForTimeout(1000)
      const last = await page.getAttribute('[data-testid="guide-scene"]', 'data-open')
      const panels = await page.locator('[data-testid="guide-scene"] [aria-expanded=true]').count()
      assert.equal(last, 'V2-D2')
      await page.focus('#scene-cell-V2-D2'); await page.keyboard.press('Escape'); await page.waitForTimeout(500)
      const closed = await page.getAttribute('[data-testid="guide-scene"]', 'data-open')
      const focus = await page.evaluate(() => document.activeElement?.id)
      await page.keyboard.press('Enter'); await page.waitForTimeout(700)
      const kb = await page.getAttribute('[data-testid="guide-scene"]', 'data-open')
      assert.equal(errors.length, 0, errors.join('\n'))
      results.checks.push({ width: w, fastSwitchLast: last, expandedCount: panels, escClosed: closed, focusAfterEsc: focus, keyboardOpened: kb })
      await ctx.close()
      if (w === 390) { const vid = fs.readdirSync(path.join(out, 'video')).find((f) => f.endsWith('.webm')); if (vid) fs.renameSync(path.join(out, 'video', vid), path.join(out, 'recording-390.webm')); fs.rmSync(path.join(out, 'video'), { recursive: true, force: true }) }
    }
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage(); await page.goto(origin); await page.waitForSelector('[data-testid="guide-scene"]')
    await page.click('#scene-cell-R3-D2'); await page.waitForTimeout(40)
    await page.getByRole('button', { name: '교재로 →' }).click(); await page.waitForTimeout(40)
    await toTop(page)
    await shot(page, '390-reduced-book.png')
    results.checks.push({ reducedStage: await page.getAttribute('[data-testid="guide-scene"]', 'data-stage') })
    await ctx.close()
  } finally { await browser.close(); server.close() }
  fs.writeFileSync(path.join(out, 'check.json'), JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results.checks))
}
