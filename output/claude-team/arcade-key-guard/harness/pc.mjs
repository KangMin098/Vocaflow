// output/claude-team/arcade-key-guard/harness/pc.mjs — PC capture with compiled app CSS (T-0480 UI gate evidence)
// node build.mjs && node pc.mjs   → ../pc-<w>-silent-ctrl1.png · ../pc-<w>-focus.png · ../pc-measure.json
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const web = path.resolve(here, '../../../../apps/web')
const dir = path.join(here, 'dist')
// app CSS = globals.css + design tokens through the app's own Tailwind config (game styles are inline <style> in the components)
const cfg = path.join(dir, 'tw.config.cjs')
fs.writeFileSync(cfg, `const base = require(${JSON.stringify(path.join(web, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: [${JSON.stringify(path.join(web, 'src/components/game/**/*.tsx').replaceAll(path.sep, '/'))}] };\n`)
const tokens = path.resolve(web, '../../packages/design-tokens/src').split(path.sep).join('/')
const cssIn = path.join(dir, 'globals.input.css')
fs.writeFileSync(cssIn, fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', cssIn, '-o', path.join(dir, 'app.css')], { cwd: web, stdio: 'ignore' })
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>')
const { chromium } = createRequire(path.join(web, 'package.json'))('@playwright/test')
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); s.end(); return } s.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); s.end(b) }) }).listen(0)
const port = srv.address().port
const browser = await chromium.launch()
const out = []
let ok = true
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(`http://127.0.0.1:${port}/?game=silent`)
  await p.waitForFunction(() => document.body.innerText.length > 40)
  await p.waitForTimeout(400)
  await p.evaluate(() => document.activeElement?.blur?.())
  const before = await p.evaluate(() => ({ sel: document.querySelector('.sr-count')?.textContent ?? null, gate: (document.body.innerText.match(/문 \d+\/\d+/) || [])[0] ?? null }))
  await p.keyboard.press('Control+1')
  await p.waitForTimeout(300)
  const after = await p.evaluate(() => ({
    sel: document.querySelector('.sr-count')?.textContent ?? null,
    gate: (document.body.innerText.match(/문 \d+\/\d+/) || [])[0] ?? null,
    pressed: [...document.querySelectorAll('button[aria-pressed="true"]')].filter((b) => /^[0-9]/.test(b.textContent.trim())).length,
    judged: !document.body.innerText.includes('판정 확정'),
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    tiles: [...document.querySelectorAll('button[aria-pressed]')].filter((b) => /^[0-9]/.test(b.textContent.trim())).map((b) => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) } }),
  }))
  await p.screenshot({ path: path.join(here, '..', `pc-${width}-silent-ctrl1.png`) })
  // keyboard focus ring on the first answer tile (Tab until it is focused)
  let ring = null
  for (let i = 0; i < 20 && !ring; i++) {
    await p.keyboard.press('Tab')
    await p.waitForTimeout(450)
    ring = await p.evaluate(() => { const a = document.activeElement; if (!a || !a.hasAttribute('aria-pressed') || !/^[0-9]/.test(a.textContent.trim())) return null; const cs = getComputedStyle(a); return { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, boxShadow: cs.boxShadow, label: a.textContent.trim().slice(0, 20) } })
  }
  await p.screenshot({ path: path.join(here, '..', `pc-${width}-focus.png`) })
  const minTile = after.tiles.length ? Math.min(...after.tiles.map((t) => Math.min(t.w, t.h))) : 0
  const ringVisible = !!ring && ((ring.outlineStyle !== 'none' && parseFloat(ring.outlineWidth) > 0) || (!!ring.boxShadow && ring.boxShadow !== 'none' && !/\/ 0\)/.test(ring.boxShadow) && !/ 0px 0px 0px 0px/.test(ring.boxShadow)))
  const m = { width, before, after: { sel: after.sel, gate: after.gate, pressed: after.pressed, judged: after.judged }, unchanged: before.sel === after.sel && before.gate === after.gate && after.pressed === 0 && !after.judged, overflowX: after.overflowX, pageErrors: errors, tileCount: after.tiles.length, minTileSide: minTile, focus: ring, ringVisible }
  m.pass = m.unchanged && m.overflowX === 0 && errors.length === 0 && minTile >= 44 && ringVisible
  if (!m.pass) ok = false
  out.push(m)
  console.log(JSON.stringify(m))
  await p.close()
}
await browser.close(); srv.close()
fs.writeFileSync(path.join(here, '..', 'pc-measure.json'), JSON.stringify(out, null, 2) + '\n')
process.exit(ok ? 0 : 1)
