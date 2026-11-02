// output/claude-team/video-player-focus/capture/capture.mjs
// T-0496 Chromium check of the real ComponentVideo (bundle.js) under app-compiled CSS, PC 1280/1440.
// Usage: node capture.mjs <label>   (label = fixed | base; base bundle is built from the unmodified component)
// A: Tab to the play button, Enter → focus lands on <video> (not body), playback starts; Space pauses; focus outline measured.
// Outline: computed style is recorded AND whether the overflow-hidden wrapper clips it (visibleOutline). Not part of pass (no visual change in scope).
// B: missing source → failure overlay focuses 다시 재생; Enter on it → focus moves to <video> (focusin log), never left on body.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const label = process.argv[2] ?? 'fixed'
const here = 'D:/workspace/vocaflow-video-focus/output/claude-team/video-player-focus/capture'
const require = createRequire('D:/workspace/vocaflow-video-focus/apps/web/package.json')
const { chromium } = require('@playwright/test')

const css = readFileSync(`${here}/app.css`, 'utf8')
const js = readFileSync(`${here}/bundle.js`, 'utf8')
writeFileSync(`${here}/page.html`, `<!doctype html><html lang="ko" data-skin="tines" data-theme="light"><head><meta charset="utf-8"><style>${css}</style></head><body class="bg-bg2"><div id="root"></div><script>window.__focus=[];document.addEventListener('focusin',e=>window.__focus.push(e.target.tagName+(e.target.textContent?':'+e.target.textContent.trim().slice(0,8):'')))</script><script>${js}</script></body></html>`)

const active = (p) => p.evaluate(() => document.activeElement?.tagName ?? 'NONE')
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const results = []
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 800 } })
  await p.goto(`file:///${here}/page.html`)
  await p.waitForSelector('button[aria-label^="테스트 영상"]')
  await p.keyboard.press('Tab')
  await p.keyboard.press('Tab')
  const onPlayButton = await p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
  const playH = await p.evaluate(() => Math.round(document.activeElement.getBoundingClientRect().height))
  await p.keyboard.press('Enter')
  await p.waitForSelector('video')
  await p.waitForTimeout(700)
  const afterEnter = await active(p)
  const playing = await p.evaluate(() => { const v = document.querySelector('video'); return v ? !v.paused : null })
  const outline = await p.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); const par = a.parentElement; const pr = par.getBoundingClientRect(); const r = a.getBoundingClientRect(); const fills = Math.abs(par.clientWidth - r.width) < 2 && Math.abs(par.clientHeight - r.height) < 2; const clipped = getComputedStyle(par).overflow === 'hidden' && fills && parseFloat(cs.outlineOffset) >= 0; return { style: cs.outlineStyle, width: cs.outlineWidth, offset: cs.outlineOffset, color: cs.outlineColor, matchesFocusVisible: a.matches(':focus-visible'), parentOverflow: getComputedStyle(par).overflow, clippedByParent: clipped, visibleOutline: cs.outlineStyle !== 'none' && !clipped } })
  await p.screenshot({ path: `${here}/${label}-play-${width}.png`, fullPage: true })
  await p.keyboard.press('Space')
  await p.waitForTimeout(400)
  const pausedAfterSpace = await p.evaluate(() => document.querySelector('video')?.paused ?? null)
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  await p.close()

  const q = await browser.newPage({ viewport: { width, height: 800 } })
  await q.goto(`file:///${here}/page.html?bad`)
  await q.waitForSelector('button[aria-label^="테스트 영상"]')
  await q.keyboard.press('Tab')
  await q.keyboard.press('Tab')
  await q.keyboard.press('Enter')
  await q.waitForSelector('[role=alert] button', { timeout: 5000 }).catch(() => null)
  await q.waitForTimeout(300)
  const onRetry = await q.evaluate(() => document.activeElement?.textContent?.trim() ?? '')
  const retryH = await q.evaluate(() => Math.round(document.activeElement.getBoundingClientRect().height))
  await q.evaluate(() => { window.__focus = [] })
  await q.keyboard.press('Enter')
  await q.waitForTimeout(50)
  const focusAfterRetry = await q.evaluate(() => window.__focus.slice())
  await q.close()

  const pass = onPlayButton.startsWith('테스트 영상 영상 재생') && playH >= 44 && afterEnter === 'VIDEO' && pausedAfterSpace === true &&
    !overflow && onRetry === '다시 재생' && retryH >= 44 && focusAfterRetry[0] === 'VIDEO'
  results.push({ width, onPlayButton, playH, afterEnter, playing, outline, pausedAfterSpace, overflow, onRetry, retryH, focusAfterRetry, pass })
}
await browser.close()
const ok = results.every((r) => r.pass)
writeFileSync(`${here}/capture-${label}.json`, JSON.stringify({ task: 'T-0496', label, results, pass: ok }, null, 2) + '\n')
console.log(JSON.stringify(results.map((r) => ({ w: r.width, pass: r.pass, after: r.afterEnter, space: r.pausedAfterSpace, retry: r.focusAfterRetry, outline: r.outline }))))
process.exit(ok ? 0 : 1)
