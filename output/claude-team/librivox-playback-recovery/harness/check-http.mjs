// output/claude-team/librivox-playback-recovery/harness/check-http.mjs
// T-0341 PC 1280/1440 — 실제 FloatingAudioPlayer 를 http://127.0.0.1 에서 키보드로 조작한다.
// ⚠️ 미디어는 대역이다: HTMLMediaElement.play/pause/load/paused 를 바꿔 resolve · reject · 보류를 직접 정한다. 실제 소리 · 외부 오디오는 재생하지 않는다.
// `--baseline` = 기준(3171f72cf) 빌드에서 같은 재현만 기록한다.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const baseline = process.argv.includes('--baseline')
// 2회차(T-0341 숨김 ended 수정) 산출물은 새 파일로 — 1회차 파일을 덮지 않는다
const R = baseline ? '' : '-r2'
const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.resolve(here, '..')
const web = path.resolve(here, '../../../../apps/web')
const { chromium } = createRequire(path.join(web, 'package.json'))('@playwright/test')
const dist = path.join(here, 'dist')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }
const served = []
const server = http.createServer((req, res) => {
  served.push(req.url)
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html')
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`
const url = `${origin}/index.html`

const results = { mode: baseline ? 'baseline' : 'change', media: 'FAKE — HTMLMediaElement.play/pause/load/paused overridden in page; no real audio decoded or heard', url, observed_at: new Date().toISOString(), viewports: {} }
const browser = await chromium.launch()
let failed = 0

for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const checks = []
  const ok = (name, pass, detail) => { checks.push({ name, pass: !!pass, detail }); if (!pass) failed++ }
  const external = []
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(origin)) return route.continue()
    external.push(route.request().url()); return route.abort()
  })
  await page.addInitScript(() => {
    const M = (window.__media = { mode: 'resolve', plays: [], loads: 0, pending: [], unhandled: 0, fetch: 0, xhr: 0, storage: 0 })
    window.addEventListener('unhandledrejection', () => { M.unhandled++ })
    const P = HTMLMediaElement.prototype
    Object.defineProperty(P, 'paused', { configurable: true, get() { return this.__paused ?? true } })
    P.play = function () {
      const el = this
      M.plays.push(el.getAttribute('src'))
      if (M.mode === 'resolve') {
        el.__paused = false
        el.dispatchEvent(new Event('play'))
        el.dispatchEvent(new Event('playing'))
        return Promise.resolve()
      }
      if (M.mode === 'reject') return Promise.reject(new DOMException('fake: not allowed', 'NotAllowedError'))
      return new Promise((_res, rej) => { M.pending.push({ src: el.getAttribute('src'), reject: () => rej(new DOMException('fake: deferred', 'NotSupportedError')) }) })
    }
    P.pause = function () { if (this.__paused === false) { this.__paused = true; this.dispatchEvent(new Event('pause')) } }
    P.load = function () { M.loads++ }
    const f = window.fetch; window.fetch = (...a) => { M.fetch++; return f(...a) }
    const o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (...a) { M.xhr++; return o.apply(this, a) }
    const s = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { M.storage++; return s.apply(this, a) }
  })
  await page.goto(url)
  await page.waitForSelector('[aria-label="오디오 플레이어"]')

  const M = () => page.evaluate(() => ({ mode: window.__media.mode, plays: [...window.__media.plays], loads: window.__media.loads, pending: window.__media.pending.length, unhandled: window.__media.unhandled, fetch: window.__media.fetch, xhr: window.__media.xhr, storage: window.__media.storage }))
  const setMode = (m) => page.evaluate((m) => { window.__media.mode = m }, m)
  const rejectAll = () => page.evaluate(() => { const p = window.__media.pending.splice(0); p.forEach((x) => x.reject()); return p.map((x) => x.src) })
  const audioSrc = () => page.$eval('audio', (a) => a.getAttribute('src'))
  const tick = (ms = 150) => page.waitForTimeout(ms)
  const statusText = () => page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((n) => n.textContent.trim()).filter(Boolean).join(' | '))
  const retry = () => page.$('[data-testid="librivox-retry"]')
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const transparent = (c) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const shadows = cs.boxShadow === 'none' ? [] : [...cs.boxShadow.matchAll(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+([\d.]+)px)?/g)]
    const shadow = shadows.some((m) => !transparent(m[1]) && (parseFloat(m[4]) > 0 || parseFloat(m[5] ?? '0') > 0))
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: (el.textContent || '').trim(), label: el.getAttribute('aria-label'), testid: el.getAttribute('data-testid'), visible: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, h: r.height, w: r.width }
  })
  const pressPlay = async () => { await page.locator('button[aria-label="재생"]:visible').focus(); await page.keyboard.press('Enter'); await tick() }

  // 1 수동 재생 거부
  await setMode('reject')
  await pressPlay()
  const r1 = { status: await statusText(), retry: !!(await retry()), media: await M(), src: await audioSrc() }
  if (baseline) {
    // 2 다음 파트 자동 재생 거부 · 3 네이티브 미디어 오류
    await setMode('resolve'); await pressPlay()
    await setMode('reject')
    await page.$eval('audio', (a) => a.dispatchEvent(new Event('ended'))); await tick()
    const r2 = { status: await statusText(), media: await M(), src: await audioSrc() }
    await page.$eval('audio', (a) => { Object.defineProperty(a, 'error', { configurable: true, value: { code: 4 } }); a.dispatchEvent(new Event('error')) }); await tick()
    const r3 = { status: await statusText(), media: await M() }
    results.viewports[width] = { manual_reject: r1, auto_next_reject: r2, native_error: r3, errors }
    await page.screenshot({ path: path.join(out, `baseline-${width}-after-failures.png`) })
    await page.close()
    continue
  }
  ok('manual reject handled (no unhandledrejection) + role=status feedback + retry', r1.media.unhandled === 0 && /재생하지 못했어요/.test(r1.status) && r1.retry, r1)
  await tick(500)
  ok('no auto-retry loop after failure', (await M()).plays.length === 1, await M())
  await page.screenshot({ path: path.join(out, `pc-${width}${R}-manual-failure.png`) })

  // 키보드로 다시 시도 — 엄격 초점 · 44px · 같은 소스
  await setMode('resolve')
  await page.locator('button[aria-label="재생"]:visible').focus()
  let reached = false
  for (let i = 0; i < 12 && !reached; i++) { await page.keyboard.press('Tab'); reached = (await focusInfo()).testid === 'librivox-retry' }
  const f = await focusInfo()
  ok('Tab reaches retry · strict visible focus · ≥44px', reached && f.visible && f.h >= 44 && f.w >= 44, f)
  const overflow = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth - window.innerWidth, status: (() => { const n = document.querySelector('[data-testid="librivox-status"]'); return n ? n.scrollWidth - n.clientWidth : null })() }))
  ok('no horizontal overflow', overflow.doc <= 0 && (overflow.status ?? 0) <= 0, overflow)
  await page.screenshot({ path: path.join(out, `pc-${width}${R}-retry-focus.png`) })
  await page.keyboard.press('Enter'); await tick()
  let m = await M()
  ok('Enter retry: one play of SAME current source, feedback cleared, playing', m.plays.length === 2 && m.plays[1] === r1.src && (await statusText()) === '' && !!(await page.$('button[aria-label="일시정지"]:visible')), { m, status: await statusText() })

  // 2 다음 파트 자동 재생 거부 → 그 파트로 피드백, Space 로 다시 시도
  await setMode('reject')
  await page.$eval('audio', (a) => a.dispatchEvent(new Event('ended'))); await tick()
  m = await M()
  ok('auto-next reject: handled, feedback for part 2', m.unhandled === 0 && (await audioSrc()) === '/fake-media/a2.mp3' && /재생하지 못했어요/.test(await statusText()), { m, status: await statusText() })
  await tick(500)
  ok('auto-next: no loop', (await M()).plays.length === m.plays.length)
  await setMode('resolve')
  await page.focus('[data-testid="librivox-retry"]'); await page.keyboard.press('Space'); await tick()
  m = await M()
  ok('Space retry plays same part 2', m.plays.at(-1) === '/fake-media/a2.mp3' && (await statusText()) === '', m)

  // 3 네이티브 미디어 오류 → 피드백, 다시 시도는 같은 소스를 load + play
  await page.$eval('audio', (a) => { Object.defineProperty(a, 'error', { configurable: true, value: { code: 4 } }); a.__paused = true; a.dispatchEvent(new Event('error')) }); await tick()
  ok('native media error → feedback', /재생하지 못했어요/.test(await statusText()), await statusText())
  await page.screenshot({ path: path.join(out, `pc-${width}${R}-native-error.png`) })
  const loads0 = (await M()).loads
  await page.focus('[data-testid="librivox-retry"]'); await page.keyboard.press('Enter'); await tick()
  m = await M()
  ok('native-error retry: load+play same source once', m.loads === loads0 + 1 && m.plays.at(-1) === '/fake-media/a2.mp3' && (await statusText()) === '', m)
  await page.$eval('audio', (a) => { Object.defineProperty(a, 'error', { configurable: true, value: null }) })

  // 3b 숨김(소스 browser · 마운트 유지) 중 늦게 온 ended — 파트를 넘기지도 다시 재생하지도 않는다
  await page.$eval('audio', (a) => { Object.defineProperty(a, 'error', { configurable: true, value: null }) })
  await setMode('resolve')
  await page.click('#h-src-librivox'); await tick()
  await page.$eval('audio', (a) => a.pause()); await tick()
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === '이전 파트' && x.offsetParent); if (b && !b.disabled) b.click() })
  await tick()
  const srcBefore = await audioSrc()
  await pressPlay()
  await page.click('#h-src-browser'); await tick()
  const hb = { src: await audioSrc(), plays: (await M()).plays.length }
  await page.$eval('audio', (a) => a.dispatchEvent(new Event('ended'))); await tick(400)
  const ha = { src: await audioSrc(), plays: (await M()).plays.length, status: await statusText() }
  ok('hidden ended (source browser, still mounted): part unchanged, 0 new plays, no status', srcBefore === '/fake-media/a1.mp3' && ha.src === hb.src && ha.plays === hb.plays && ha.status === '', { srcBefore, hb, ha })
  await page.click('#h-src-librivox'); await tick()
  ok('back to librivox after hidden ended: still part 1, no status, no restart', (await audioSrc()) === '/fake-media/a1.mp3' && (await statusText()) === '' && (await M()).plays.length === hb.plays)
  await page.$eval('audio', (a) => a.pause()); await tick()

  // 4 늦은 거부 — A 다음 B · 소스 browser · 언마운트
  await setMode('defer')
  await pressPlay()
  await page.click('#h-ch-b'); await tick()
  let n = (await M()).plays.length
  await rejectAll(); await tick(300)
  m = await M()
  ok('stale A rejection after chapter B: no B failure, no restart', (await audioSrc()) === '/fake-media/b1.mp3' && (await statusText()) === '' && m.plays.length === n && m.unhandled === 0, { m, status: await statusText() })
  await pressPlay()
  await page.click('#h-src-browser'); await tick()
  n = (await M()).plays.length
  await rejectAll(); await tick(300)
  await page.click('#h-src-librivox'); await tick()
  m = await M()
  ok('stale rejection after source browser: no failure on return, no restart', (await statusText()) === '' && m.plays.length === n && m.unhandled === 0, { m, status: await statusText() })
  await pressPlay()
  await page.click('#h-unmount'); await tick()
  n = (await M()).plays.length
  await rejectAll(); await tick(300)
  m = await M()
  ok('stale rejection after unmount: nothing (no error/unhandled/restart)', m.plays.length === n && m.unhandled === 0 && errors.length === 0, { m, errors })

  m = await M()
  ok('failure UI made no fetch/xhr/storage writes', m.fetch === 0 && m.xhr === 0 && m.storage === 0, m)
  ok('no external requests · no media file fetched from server', external.length === 0 && !served.some((u) => u.includes('fake-media')), { external, served: served.filter((u) => u.includes('fake-media')) })
  ok('no page errors', errors.length === 0, errors)
  results.viewports[width] = { checks, pass: checks.filter((c) => c.pass).length, fail: checks.filter((c) => !c.pass).length }
  await page.close()
}
await browser.close()
server.close()
results.failed = failed
fs.writeFileSync(path.join(out, baseline ? 'baseline-http-results.json' : `pc-http-results${R}.json`), JSON.stringify(results, null, 2))
console.log(JSON.stringify(baseline ? results : { failed, viewports: Object.fromEntries(Object.entries(results.viewports).map(([k, v]) => [k, { pass: v.pass, fail: v.fail, failing: v.checks.filter((c) => !c.pass).map((c) => c.name) }])) }, null, 2))
process.exit(failed ? 1 : 0)
