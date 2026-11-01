// output/claude-team/dictation-session-voice-recovery/check-http.mjs
// node check-http.mjs --dist <dist|dist-base> --tag <name> — real DictationSessionClient harness on 127.0.0.1 HTTP at PC 1280/1440; external network blocked.
// speechSynthesis/session persistence are doubles. Real voice quality, Auth DB, assistive tech and people are not measured.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../..')
const req = createRequire(resolve(root, 'apps/web/package.json'))
const { chromium } = req('@playwright/test')
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const dist = resolve(here, arg('--dist', 'dist'))
const tag = arg('--tag', 'candidate')
const baseline = tag === 'baseline'
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root }).toString().trim()

const FILES = { '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/tw.css': 'tw.css' }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }
const bundle = Object.fromEntries(['index.html', 'app.js', 'tw.css'].map((f) => [f, createHash('sha256').update(readFileSync(resolve(dist, f))).digest('hex')]))
const server = createServer((rq, rs) => {
  const f = FILES[(rq.url ?? '/').split('?')[0]]
  if (!f) { rs.writeHead(404).end(); return }
  rs.writeHead(200, { 'content-type': TYPES[extname(f)] }).end(readFileSync(resolve(dist, f)))
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const origin = `http://127.0.0.1:${server.address().port}`

// 보이는 초점: outline(투명 아님 · 폭>0) 또는 투명 아닌 box-shadow 층의 blur 또는 spread > 0
const focusOf = () => {
  const el = document.activeElement
  const s = getComputedStyle(el)
  const clear = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
  const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && !clear(s.outlineColor)
  const layers = s.boxShadow === 'none' ? [] : s.boxShadow.split(/,(?![^(]*\))/).map((l) => l.trim())
  const shadow = layers.some((l) => {
    const color = (l.match(/rgba?\([^)]*\)/) ?? [''])[0]
    const n = l.replace(/rgba?\([^)]*\)/, '').replace('inset', '').trim().split(/\s+/).map(parseFloat)
    return !clear(color) && ((n[2] ?? 0) > 0 || (n[3] ?? 0) > 0)
  })
  const r = el.getBoundingClientRect()
  return { label: el.getAttribute('aria-label'), testid: el.getAttribute('data-testid'), outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, boxShadow: s.boxShadow, visible: outline || shadow, w: r.width, h: r.height }
}
const state = () => ({
  status: [...document.querySelectorAll('[data-testid="dictation-speech-failed"]')].map((s) => ({ role: s.getAttribute('role'), text: s.textContent })),
  playLabel: document.querySelector('button[aria-label="재생"], button[aria-label="정지"]')?.getAttribute('aria-label') ?? null,
  spoken: [...window.__speech.spoken], writes: [...window.__writes], fetches: window.__fetches,
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
})

const browser = await chromium.launch()
const external = []
const results = []
const checks = []
const ok = (vp, name, pass, detail) => checks.push({ vp, name, pass: !!pass, detail })
const SILENT = (s) => s.status.length === 0 && s.playLabel === '재생'
for (const width of [1280, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } })
  await ctx.route('**/*', (r) => { if (r.request().url().startsWith(origin)) return r.continue(); external.push(r.request().url()); return r.abort() })
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.goto(origin + '/')
  await p.waitForSelector('button[aria-label="재생"]')
  const wait = (ms) => p.waitForTimeout(ms)
  const mode = (m) => p.evaluate((x) => { window.__speech.mode = x }, m)
  const blur = () => p.evaluate(() => { document.activeElement?.blur?.() })
  const play = p.locator('button[aria-label="재생"]')

  // A · 한 번 재생(Space) — 기기 음성 onerror
  await mode('error'); await blur(); await p.keyboard.press('Space'); await wait(250)
  const sA = await p.evaluate(state)
  // B · 자동 반복(재생 버튼, 2회) — 회차마다 onerror. 키보드 Tab 으로 재생 버튼에 도달한다.
  await mode('error'); await blur()
  let fT = null
  for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); fT = await p.evaluate(focusOf); if (fT.label === '재생') break }
  ok(width, 'Tab reaches Play with strict visible focus', fT?.label === '재생' && fT.visible, fT)
  await p.keyboard.press('Enter'); await wait(2200)
  const sB = await p.evaluate(state)
  const fB = await p.evaluate(focusOf)
  results.push({ vp: width, step: 'single+repeat onerror', sA, sB, fB })
  await p.screenshot({ path: resolve(here, `${tag}-${width}-failed.png`), fullPage: true })
  if (baseline) {
    ok(width, 'baseline-silent: single play onerror → Play, no feedback', SILENT(sA) && sA.spoken.length === 1, sA)
    ok(width, 'baseline-silent: repeat onerror → Play, no feedback', SILENT(sB) && sB.spoken.length === 3, sB)
    results.push({ vp: width, errors }); await ctx.close(); continue
  }
  ok(width, 'single play onerror → role=status near Play', sA.status.length === 1 && sA.status[0].role === 'status' && sA.playLabel === '재생', sA)
  ok(width, 'repeat onerror → role=status, busy cleared', sB.status.length === 1 && sB.playLabel === '재생', sB)
  ok(width, 'no raw error text', !/synthesis|failed|error|interrupted/i.test(sB.status[0]?.text ?? ''), sB.status[0]?.text)
  ok(width, 'repeat stops at first real error, no auto retry (spoken = 1 single + 1 repeat of 2)', sB.spoken.length === 2, sB.spoken)
  ok(width, 'Play focused with visible ring, >=44px', fB.label === '재생' && fB.visible && fB.w >= 44 && fB.h >= 44, fB)
  ok(width, 'overflow 0', sB.overflow <= 0, sB.overflow)
  const box = await p.locator('[data-testid="dictation-speech-failed"]').boundingBox()
  const pbox = await play.boundingBox()
  ok(width, 'status visible below Play within viewport', box && pbox && box.y > pbox.y && box.y - (pbox.y + pbox.height) < 200 && box.x + box.width <= width, { box, pbox })

  // C · Play 로 명시적 재시도 성공 → 시작 즉시 안내 해제, 끝나도 없음
  await mode('end'); await p.keyboard.press('Enter'); await wait(20)
  const sC0 = await p.evaluate(state)
  await wait(2000)
  const sC = await p.evaluate(state)
  ok(width, 'Play retry clears at start and after success', sC0.status.length === 0 && sC.status.length === 0 && sC.playLabel === '재생', { sC0, sC })

  // D · Space 재시도도 같은 문장
  await mode('error'); await blur(); await p.keyboard.press('Space'); await wait(250)
  const dFail = (await p.evaluate(state)).status.length
  await mode('end'); await p.keyboard.press('Space'); await wait(250)
  const sD = await p.evaluate(state)
  ok(width, 'Space retry clears, same sentence', dFail === 1 && sD.status.length === 0 && sD.spoken.at(-1) === sD.spoken.at(-2), sD.spoken.slice(-2))

  // E · 옛 재생의 늦은 오류 — 새 재생(1회 버튼)이 시작된 뒤
  await mode('hang'); await blur(); await p.keyboard.press('Space'); await wait(80)
  await p.evaluate(() => { window.__old = window.__speech.current })
  await p.getByRole('button', { name: /1회/ }).click(); await wait(80)
  await p.evaluate(() => window.__old?.onerror?.({ error: 'synthesis-failed' })); await wait(80)
  const sE = await p.evaluate(state)
  ok(width, 'old play late error does not mark new play', sE.status.length === 0 && sE.playLabel === '정지', sE)
  await p.keyboard.press('Escape'); await wait(80)
  const sE2 = await p.evaluate(state)
  ok(width, 'user stop (interrupted) is not failure', sE2.status.length === 0 && sE2.playLabel === '재생', sE2)

  // F · 옛 문항 — 재생 중 건너뛰기 뒤 늦은 오류
  await mode('hang'); await blur(); await p.keyboard.press('Space'); await wait(80)
  await p.evaluate(() => { window.__old = window.__speech.current })
  await p.getByRole('button', { name: /건너뛰기/ }).click(); await wait(120)
  await p.evaluate(() => window.__old?.onerror?.({ error: 'synthesis-failed' })); await wait(80)
  const sF = await p.evaluate(state)
  ok(width, 'old question late error: no status on new question', sF.status.length === 0 && sF.writes.includes('skip'), sF)

  // G · 화면 이탈 뒤 늦은 오류
  await mode('hang'); await blur(); await p.keyboard.press('Space'); await wait(80)
  await p.evaluate(() => { window.__old = window.__speech.current; window.__unmount() }); await wait(80)
  await p.evaluate(() => window.__old?.onerror?.({ error: 'synthesis-failed' })); await wait(80)
  const sG = await p.evaluate(state)
  ok(width, 'unmount + late error: no page errors', errors.length === 0, errors)
  const plays = sG.writes.filter((w) => w === 'noteReplay').length
  ok(width, 'writes: only existing per-play noteReplay (9 deliberate plays: A1 B1 C1 D2 E2 F1 G1) + skip; no submit/hint/neural/fetch',
    plays === 9 && sG.writes.every((w) => w === 'noteReplay' || w === 'skip') && sG.fetches === 0, { writes: sG.writes, fetches: sG.fetches })

  // H · neuralSupported=false 기기에서도 안내
  const p2 = await ctx.newPage()
  await p2.goto(origin + '/?neural=0')
  await p2.waitForSelector('button[aria-label="재생"]')
  const noVoicePicker = (await p2.getByRole('button', { name: '내려받은 음성' }).count()) === 0
  await p2.bringToFront(); await p2.mouse.click(5, 5)
  await p2.evaluate(() => { window.__speech.mode = 'error' }); await p2.keyboard.press('Space'); await p2.waitForTimeout(250)
  const sH = await p2.evaluate(state)
  ok(width, 'neuralSupported=false: status still shown', noVoicePicker && sH.status.length === 1, { noVoicePicker, sH })
  await p2.screenshot({ path: resolve(here, `${tag}-${width}-no-neural.png`), fullPage: true })
  results.push({ vp: width, errors })
  await ctx.close()
}
await browser.close()
server.close()
const pass = checks.filter((c) => c.pass).length
const out = { tag, head: sha, origin_host: '127.0.0.1', dist: dist.split(String.fromCharCode(92)).pop(), bundle, external_blocked: external, checks, pass, fail: checks.length - pass, results }
writeFileSync(resolve(here, `${tag}-results.json`), JSON.stringify(out, null, 2))
console.log(JSON.stringify({ tag, pass, fail: checks.length - pass, failed: checks.filter((c) => !c.pass).map((c) => `${c.vp} ${c.name}`), external: external.length }))
process.exit(checks.length - pass ? 1 : 0)
