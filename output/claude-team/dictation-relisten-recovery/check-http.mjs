// output/claude-team/dictation-relisten-recovery/check-http.mjs
// node check-http.mjs --dist <dist|dist-base> --tag <이름> — 하네스를 127.0.0.1 HTTP 로 띄워 PC 1280 · 1440 에서 잰다. 바깥 네트워크는 막는다.
// 기기 음성은 speechSynthesis 대역(entry.tsx). 실제 음성 품질 · 인증 DB · 보조기기 · 사람 사용성은 재지 않는다.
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
const state = () => {
  const rows = [...document.querySelectorAll('[data-testid="attempt-row"]')]
  return {
    status: rows.map((r) => [...r.querySelectorAll('[data-testid="attempt-relisten-failed"]')].map((s) => ({ role: s.getAttribute('role'), text: s.textContent }))),
    buttons: rows.map((r) => r.querySelector('[data-testid="attempt-relisten"]')?.textContent ?? null),
    expected: rows.map((r) => r.querySelector('p.font-english')?.textContent ?? null),
    spoken: [...window.__speech.spoken], cancels: window.__speech.cancels, writes: [...window.__writes], fetches: window.__fetches,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }
}

const browser = await chromium.launch()
const external = []
const results = []
const checks = []
const ok = (vp, name, pass, detail) => checks.push({ vp, name, pass: !!pass, detail })
for (const width of [1280, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } })
  await ctx.route('**/*', (r) => { if (r.request().url().startsWith(origin)) return r.continue(); external.push(r.request().url()); return r.abort() })
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.goto(origin + '/')
  await p.waitForSelector('[data-testid="attempt-relisten"]')
  const settle = () => p.waitForTimeout(150)
  const btn = (i) => p.locator('[data-testid="attempt-relisten"]').nth(i)

  // 1 · 키보드로 1번 행 다시 듣기 → 기기 음성 onerror
  await p.keyboard.press('Tab')
  const f0 = await p.evaluate(focusOf)
  ok(width, 'tab-focus-row0-relisten-visible', f0.label === '1번 문장 다시 듣기' && f0.visible && f0.h >= 44 && f0.w >= 44, f0)
  await p.evaluate(() => { window.__speech.mode = 'error' })
  await p.keyboard.press('Enter')
  await settle()
  const s1 = await p.evaluate(state)
  const f1 = await p.evaluate(focusOf)
  results.push({ vp: width, step: 'native-onerror', state: s1, focus: f1 })
  await p.screenshot({ path: resolve(here, `${tag}-${width}-failed.png`), fullPage: true })
  if (baseline) {
    ok(width, 'baseline-silent: no status after native onerror', s1.status.every((r) => r.length === 0) && s1.buttons[0] === '다시 듣기' && s1.spoken.length === 1, s1)
    await ctx.close()
    results.push({ vp: width, errors })
    continue
  }
  ok(width, 'status only on row0 with role=status', s1.status[0].length === 1 && s1.status[0][0].role === 'status' && s1.status[1].length === 0, s1.status)
  ok(width, 'no raw error text', !/synthesis|failed|error/i.test(s1.status[0][0]?.text ?? ''), s1.status[0][0]?.text)
  ok(width, 'busy cleared, same button retries', s1.buttons[0] === '다시 듣기', s1.buttons)
  ok(width, 'focus kept visible on retry button', f1.label === '1번 문장 다시 듣기' && f1.visible, f1)
  ok(width, 'no auto retry', s1.spoken.length === 1, s1.spoken)
  ok(width, 'expected/feedback text unchanged', s1.expected[0] === 'The cats sat down by the window.', s1.expected)
  ok(width, 'overflow 0', s1.overflow <= 0, s1.overflow)
  const statusBox = await p.locator('[data-testid="attempt-relisten-failed"]').boundingBox()
  ok(width, 'status inside viewport width', statusBox && statusBox.x + statusBox.width <= width, statusBox)

  // 2 · 같은 버튼으로 명시적 재시도 → 성공하면 안내가 사라진다
  await p.evaluate(() => { window.__speech.mode = 'end' })
  await p.keyboard.press('Enter')
  const mid = await p.evaluate(state)
  ok(width, 'retry start clears status immediately', mid.status[0].length === 0 && mid.buttons[0] === '정지', mid)
  await settle()
  const s2 = await p.evaluate(state)
  ok(width, 'retry success: same sentence, no status', s2.spoken.length === 2 && s2.spoken[1] === s2.spoken[0] && s2.status.flat().length === 0 && s2.buttons[0] === '다시 듣기', s2)

  // 3 · 실패 뒤 다른 행 시작 → 옛 안내 지움, 그 행 정지(interrupted)는 실패가 아니다
  await p.evaluate(() => { window.__speech.mode = 'error' })
  await btn(0).click(); await settle()
  await p.evaluate(() => { window.__speech.mode = 'hang' })
  await btn(1).click()
  const s3 = await p.evaluate(state)
  ok(width, 'new row start clears old row status', s3.status.flat().length === 0 && s3.buttons[1] === '정지', s3)
  await btn(1).click(); await settle()
  const s3b = await p.evaluate(state)
  ok(width, 'user stop (interrupted) shows no failure', s3b.status.flat().length === 0 && s3b.buttons[1] === '다시 듣기', s3b)

  // 4 · 정지 뒤 늦게 온 onerror 는 상태를 바꾸지 않는다
  await btn(0).click(); await settle()
  await p.evaluate(() => { window.__late = window.__speech.current })
  await btn(0).click(); await settle()
  // 정지로 대역 current 는 비었다 — 보관해 둔 옛 발화에 늦은 실패를 직접 흘린다
  const hadLate = await p.evaluate(() => { const u = window.__late; u?.onerror?.({ error: 'synthesis-failed' }); return !!u })
  await settle()
  ok(width, 'late handler captured', hadLate, hadLate)
  const s4 = await p.evaluate(state)
  ok(width, 'stop then late settle: no status, stopped', s4.status.flat().length === 0 && s4.buttons[0] === '다시 듣기', s4)

  // 5 · 실패 안내가 있는 상태에서 주인 확인 해제 → 다시 켜져도 옛 안내는 없다(멈춘 상태의 무효화)
  await p.evaluate(() => { window.__speech.mode = 'error' })
  await btn(0).click(); await settle()
  const pre5 = (await p.evaluate(state)).status[0].length
  await p.evaluate(() => window.__setReview(false)); await settle()
  await p.evaluate(() => window.__setReview(true)); await settle()
  const s5 = await p.evaluate(state)
  ok(width, 'owner off/on clears prior failure', pre5 === 1 && s5.status.flat().length === 0, { pre5, s5 })

  // 6 · 재생 중 화면 이탈(unmount) 뒤 늦은 onerror — 오류 0
  await p.evaluate(() => { window.__speech.mode = 'hang' })
  await btn(1).click()
  await p.evaluate(() => window.__unmount()); await settle()
  await p.evaluate(() => window.__speech.finish('error')); await settle()
  const s6 = await p.evaluate(state)
  ok(width, 'unmount + late error: no rows, no page errors', s6.status.length === 0 && errors.length === 0, { s6, errors })
  ok(width, 'no record writes / fetch', s6.writes.length === 0 && s6.fetches === 0, { writes: s6.writes, fetches: s6.fetches })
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
