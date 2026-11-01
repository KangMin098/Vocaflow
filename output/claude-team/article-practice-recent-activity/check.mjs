// output/claude-team/article-practice-recent-activity/check.mjs — PC 1280/1440: 읽기 연습 링크 focus · 44px · Tab+Enter · 로그아웃 숨김 · 일부 실패 (HTTP 127.0.0.1, 외부 요청 차단)
import http from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const dir = process.argv[2]
const html = readFileSync(dir + 'harness.html')
const fixture = JSON.parse(readFileSync(dir + 'fixture.json', 'utf8'))
const srv = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) }).listen(4336, '127.0.0.1')
const url = 'http://127.0.0.1:4336/'
const b = await chromium.launch()
const res = []
let external = 0
for (const w of [1280, 1440]) {
  const p = await b.newPage({ viewport: { width: w, height: 700 } })
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
  await p.goto(url + `?w=${w}`)
  await p.waitForFunction(() => window.__ready)
  await p.evaluate((d) => window.__mount({ ...d, partial: true }), fixture)
  const checkingLinks = await p.locator('a[href^="/practice/article/"]').count()
  await p.evaluate(() => window.__baseline('user-A'))
  await p.waitForTimeout(50)
  await p.keyboard.press('Tab') // 가로 스크롤 목록(기존 tabIndex=0)
  const first = await p.evaluate(() => document.activeElement.tagName)
  await p.keyboard.press('Tab') // 첫 읽기 연습 링크
  const focus = await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { tag: e.tagName, href: e.getAttribute('href'), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, w: r.width, h: r.height } })
  const ow = parseFloat(focus.outline.split(' ')[1])
  const outlineOk = focus.outline.split(' ')[0] !== 'none' && ow > 0 && !/rgba\([^)]*, 0\)|transparent/.test(focus.outline)
  const shadowOk = focus.shadow.split(/,(?![^(]*\))/).some((l) => !/rgba\([^)]*, 0\)/.test(l) && /(\d+(\.\d+)?)px (\d+(\.\d+)?)px (\d+(\.\d+)?)px (\d+(\.\d+)?)px/.test(l) && (() => { const m = l.match(/(-?\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px (\d+(?:\.\d+)?)px (\d+(?:\.\d+)?)px/); return m && (parseFloat(m[3]) > 0 || parseFloat(m[4]) > 0) })())
  await p.screenshot({ path: `${dir}recent-${w}-focus.png` })
  await p.keyboard.press('Enter')
  const nativeAfterEnter = await p.evaluate(() => [...window.__native])
  const counts = await p.evaluate(() => ({ lis: document.querySelectorAll('ul[role="list"] > li').length, links: [...document.querySelectorAll('a[href^="/practice/article/"]')].map((a) => ({ href: a.getAttribute('href'), h: a.getBoundingClientRect().height })), partial: document.querySelector('[role="status"]')?.textContent ?? null, retryH: document.querySelector('[role="status"] button')?.getBoundingClientRect().height ?? 0 }))
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  await p.evaluate(() => window.__emit('SIGNED_OUT', null))
  await p.waitForTimeout(50)
  const afterLogout = await p.evaluate(() => ({ links: document.querySelectorAll('a[href^="/practice/article/"]').length, lis: document.querySelectorAll('ul[role="list"] > li').length, text: document.querySelector('[data-auth]')?.textContent ?? null }))
  await p.screenshot({ path: `${dir}recent-${w}-logout.png` })
  res.push({ url: url + `?w=${w}`, width: w, checkingLinks, first, focus, focusVisible: focus.tag === 'A' && focus.href === fixture.items[1].href && (outlineOk || shadowOk), nativeAfterEnter, counts, overflow, afterLogout, screenshots: [`recent-${w}-focus.png`, `recent-${w}-logout.png`] })
  await p.close()
}
await b.close(); srv.close()
const ok = external === 0 && res.every((r) => r.checkingLinks === 0 && r.first === 'UL' && r.focusVisible && r.focus.h >= 44 && r.nativeAfterEnter.length === 1 && r.counts.lis === 5 && r.counts.links.length === 3 && r.counts.links.every((l) => l.h >= 44) && r.counts.partial && r.counts.retryH >= 44 && !r.overflow && r.afterLogout.links === 0)
writeFileSync(dir + 'result.json', JSON.stringify({ ok, external, res }, null, 2))
console.log(JSON.stringify({ ok, external, res: res.map((r) => [r.width, r.first, r.focusVisible, r.focus.outline, r.focus.shadow.slice(0, 90), r.focus.h, r.nativeAfterEnter, r.counts, r.overflow, r.afterLogout]) }, null, 1))
