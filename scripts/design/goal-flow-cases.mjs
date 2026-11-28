// scripts/design/goal-flow-cases.mjs — 정답(flow.html)과 GoalFlow 나란히 비교 · 프레임 시간 · 조작 검수 · 녹화
// 실행: ENTRY=scripts/design/fixtures/goal-flow-page.tsx REF=<flow.html> CASES=./goal-flow-cases.mjs OUT=<dir> node scripts/design/goal-path-motion-check.mjs
import fs from 'node:fs'
import path from 'node:path'
const US = [0, 0.5, 1, 1.5, 2, 3, 4, 4.5, 5]
const FLOW = '[data-testid=goal-flow]'
export async function run({ origin, out, chromium, server }) {
  const browser = await chromium.launch()
  const report = { sizes: {}, checks: {} }
  const only = process.env.ONLY || 'cmp,checks,reduced,rec'
  try {
    if (only.includes('cmp')) for (const [W, H] of [[1440, 860], [390, 844]]) {
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
      const ref = await ctx.newPage(); await ref.goto(origin + '/ref'); await ref.waitForFunction(() => typeof window.renderAt === 'function'); await ref.evaluate(() => document.fonts.ready); await ref.waitForTimeout(400)
      const me = await ctx.newPage(); await me.goto(origin + '/?solo=1'); await me.waitForFunction((s) => typeof document.querySelector(s)?.renderAt === 'function', FLOW); await me.evaluate(() => document.fonts.ready); await me.waitForTimeout(400)
      const cmp = await ctx.newPage(); await cmp.setViewportSize({ width: W * 2 + 24, height: H + 40 })
      for (const u of US) {
        await ref.evaluate((v) => window.renderAt(v), u)
        await me.evaluate(([s, v]) => document.querySelector(s).renderAt(v), [FLOW, u])
        const a = (await ref.screenshot()).toString('base64'), b = (await me.screenshot()).toString('base64')
        await cmp.setContent(`<body style="margin:0;background:#888;font:14px sans-serif;color:#fff"><div style="display:flex;gap:24px"><div><div style="height:40px;line-height:40px">정답 u=${u}</div><img src="data:image/png;base64,${a}"></div><div><div style="height:40px;line-height:40px">GoalFlow u=${u}</div><img src="data:image/png;base64,${b}"></div></div></body>`)
        await cmp.screenshot({ path: path.join(out, `cmp-${W}-u${String(u).replace('.', '_')}.png`) })
      }
      const cost = await me.evaluate((s) => { const el = document.querySelector(s); const t = []; for (let i = 0; i < 300; i++) { const u = (i % 100) / 20; const st = performance.now(); el.renderAt(u); t.push(performance.now() - st) } t.sort((a, b) => a - b); return { median: +t[150].toFixed(2), p95: +t[285].toFixed(2), max: +t[299].toFixed(2) } }, FLOW)
      await me.goto(origin + '/?solo=1'); await me.waitForTimeout(500)
      const raf = await me.evaluate(() => new Promise((res) => { document.querySelector('[aria-label="2번째 장면: 능력"]').click(); const d = []; let last = performance.now(); const f = (t) => { d.push(t - last); last = t; if (d.length < 90) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b); res({ frames: d.length, median: +d[Math.floor(d.length / 2)].toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(2), max: +d[d.length - 1].toFixed(2), over20: d.filter((x) => x > 20).length }) } }; requestAnimationFrame(f) }))
      report.sizes[W] = { renderMs: cost, rafMs: raf }
      await ctx.close()
    }
    if (only.includes('checks')) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const p = await ctx.newPage(); await p.goto(origin + '/'); await p.waitForSelector(FLOW)
      const flow = p.locator(FLOW)
      report.checks.heightAt900 = (await flow.boundingBox()).height
      for (const i of [5, 1, 4, 0, 3, 2]) await p.click(`[aria-label^="${i + 1}번째 장면"]`)
      await p.waitForTimeout(2600)
      report.checks.rapid = { scene: await flow.getAttribute('data-scene'), bars: await p.evaluate(() => [...document.querySelectorAll('[data-testid=goal-flow] b')].map((b) => b.style.transform)) }
      await p.waitForTimeout(2600); report.checks.rapidStill = await flow.getAttribute('data-scene')
      await p.evaluate(() => document.activeElement?.blur())
      for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); const f = await p.evaluate(() => document.activeElement?.getAttribute('aria-label')); if (f === '재생' || f === '멈춤') break }
      report.checks.focusOnPlay = await p.evaluate(() => document.activeElement?.getAttribute('aria-label'))
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1900)
      report.checks.keyboardScene = await flow.getAttribute('data-scene')
      report.checks.live = await p.locator(`${FLOW} [aria-live]`).textContent()
      await p.screenshot({ path: path.join(out, 'keyboard-focus.png') })
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1900)
      report.checks.sceneAfter = await flow.getAttribute('data-scene')
      report.checks.whyButton = await p.locator('[data-testid=goal-flow-why]').count()
      report.checks.openButton = await p.locator('[data-testid=goal-flow-open]').count()
      if (report.checks.whyButton) { await p.click('[data-testid=goal-flow-why]'); report.checks.evidenceShown = await p.locator('[data-testid=goal-flow-evidence]').count() }
      if (report.checks.openButton) { await p.click('[data-testid=goal-flow-open]'); report.checks.booked = await p.evaluate(() => globalThis.__booked) }
      await p.screenshot({ path: path.join(out, 'page-1440-scene4.png') })
      for (const [w, h] of [[390, 844], [1000, 700], [1440, 900]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); report.checks['resize' + w] = { scrollX: await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), canvasW: await p.evaluate(() => document.querySelector('[data-testid=goal-flow] canvas').width) }; await flow.screenshot({ path: path.join(out, `resize-${w}.png`) }) }
      await ctx.close()
    }
    if (only.includes('reduced')) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
      const p = await ctx.newPage(); await p.goto(origin + '/'); await p.waitForSelector(FLOW); await p.waitForTimeout(3000)
      const flow = p.locator(FLOW)
      report.checks.reducedAutoplay = await flow.getAttribute('data-scene')
      await p.click('[aria-label="4번째 장면: 먼저"]'); await p.waitForTimeout(60)
      report.checks.reducedImmediate = await flow.getAttribute('data-scene')
      report.checks.reducedLive = await p.locator(`${FLOW} [aria-live]`).textContent()
      await flow.screenshot({ path: path.join(out, 'reduced-390-scene3.png') })
      await ctx.close()
    }
    if (only.includes('rec')) for (const [W, H] of [[1440, 860], [390, 844]]) {
      const dir = path.join(out, 'rec-' + W); fs.mkdirSync(dir, { recursive: true })
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } })
      const p = await ctx.newPage(); await p.goto(origin + '/'); await p.waitForSelector(FLOW); await p.waitForTimeout(22000)
      const v = p.video(); await ctx.close(); fs.renameSync(await v.path(), path.join(out, `recording-${W}.webm`)); fs.rmSync(dir, { recursive: true, force: true })
    }
    { const ctx = await browser.newContext(); const p = await ctx.newPage(); await p.goto(origin + '/'); await p.waitForSelector(FLOW); report.data = await p.evaluate(() => globalThis.__flowData); await ctx.close() }
  } finally { await browser.close(); server.close() }
  fs.writeFileSync(path.join(out, 'check.json'), JSON.stringify(report, null, 1))
  console.log(JSON.stringify({ sizes: report.sizes, checks: report.checks }, null, 1))
}
