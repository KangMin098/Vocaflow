// apps/web/tests/e2e/play-motion.measure.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 측정 전용 스크립트: Playwright·esbuild 원시 객체를 그대로 다룬다 */
// 모션 측정(정본 PLAY_GAME_MOTION_DESIGN §6) — 고정 화면(#motion-island, DB·로그인 없음)에서 장면 층(Pixi)을 잰다.
// 실행: cd apps/web && node tests/e2e/play-motion.measure.ts [--out <dir>]   (개발 서버 3100 이 떠 있어야 한다 — 주소만 빌린다)
// 잰다: 프레임(1194×834 · 1024×768, CPU 보통 · 4배 느리게), 누름→눌림 시작, 메모리, 늘 움직이는 것의 수, 듣는 동안 크기,
//       움직임 줄이기(입자·카메라 0), 가려졌을 때 멈춤, 묶음 크기(pixi.js 지연 묶음 min+gzip).
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
// 그림·소리 주소를 빌릴 서버(기본 개발 서버 3100 · PLAY_MOTION_BASE 로 바꾼다 — 다른 세션이 3100 을 쓸 때)
const BASE = process.env.PLAY_MOTION_BASE ?? 'http://localhost:3100'
const outArg = process.argv.indexOf('--out')
const OUT = outArg > 0 ? path.resolve(process.argv[outArg + 1]) : path.join(root, 'output/play-papercut/motion')
mkdirSync(OUT, { recursive: true })

// React 묶음(r13): 기본은 개발판(검사·경고가 돌아 실제보다 무겁다). 학습자가 받는 것은 production 이다 — PLAY_MOTION_REACT=production 으로 같은 측정을 그 묶음으로 한다.
const REACT_MODE = process.env.PLAY_MOTION_REACT === 'production' ? 'production' : 'development'
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(name => [`@/app/kids/_data/${name}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-papercut-entry.tsx')], outfile: 'p.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': JSON.stringify(REACT_MODE) }, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'${REACT_MODE}'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

// 묶음 크기: pixi.js 를 따로 묶었을 때(지연 import 로 지도 화면에서만 받는다)
const pixiOnly = await build({ stdin: { contents: "export * from 'pixi.js'", resolveDir: web }, bundle: true, minify: true, write: false, format: 'esm', logLevel: 'silent', platform: 'browser' })
const pixiBytes = pixiOnly.outputFiles[0].contents
const bundleKB = { minKB: Math.round(pixiBytes.length / 1024), gzipKB: Math.round(gzipSync(pixiBytes).length / 1024) }

// 개발 서버 미들웨어가 소리 파일(.wav 등)에 Supabase 환경값이 없어 500 을 낸다 — 소리는 public/ 에서 바로 내준다(측정 전용)
const AUDIO_TYPES: Record<string, string> = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' }
const servePublicAudio = (ctx: any) => ctx.route((url: URL) => (url.pathname.startsWith("/kids/") || url.pathname.startsWith("/audio/")) && /[.](wav|mp3|m4a|ogg)$/.test(url.pathname), (route: any) => {
  const rel = decodeURIComponent(new URL(route.request().url()).pathname)
  const file = path.join(web, 'public', rel)
  if (!existsSync(file)) return route.fulfill({ status: 404, body: '' })
  return route.fulfill({ status: 200, contentType: AUDIO_TYPES[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
})
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] })
type Run = { viewport: string; cpu: number; avgFps: number; minFps: number; p5Fps: number; renderer: string; shed: string[]; ambient: string[]; initMs: number; heapMB: number | null; textures: number }

async function open(w: number, h: number, query = '', reduced = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: reduced ? 'reduce' : 'no-preference' })
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on${query}#motion-island`)
  await page.waitForFunction(() => window.__pcMotion?.island1?.renderer && window.__pcMotion.island1.renderer !== 'none', null, { timeout: 30000 })
  await page.waitForFunction(() => (window.__pcMotion?.island1?.frames ?? 0) > 20 || window.__pcMotion?.island1?.renderer === 'fallback', null, { timeout: 30000 }).catch(() => undefined)
  await page.waitForTimeout(800)
  return { ctx, page }
}

/** rAF 로 잰 프레임 길이(그리는 도구와 상관없이 브라우저가 실제로 그린 간격) */
async function frames(page: any, ms: number): Promise<number[]> {
  return page.evaluate((dur: number) => new Promise<number[]>(resolve => {
    const out: number[] = []; let last = 0; const end = performance.now() + dur
    const loop = (t: number) => { if (last) out.push(t - last); last = t; if (t < end) requestAnimationFrame(loop); else resolve(out) }
    requestAnimationFrame(loop)
  }), ms)
}
const fpsOf = (dts: number[]) => {
  const sorted = [...dts].sort((a, b) => b - a)
  const avg = 1000 / (dts.reduce((a, b) => a + b, 0) / dts.length)
  // 최저: 1초 창마다의 평균 fps 중 가장 낮은 값(한 프레임 튐이 아니라 「1초 이상」 기준)
  let minWin = Infinity
  for (let i = 0, acc = 0, n = 0, start = 0; i < dts.length; i++) {
    acc += dts[i]; n++
    while (acc > 1000 && start < i) { minWin = Math.min(minWin, (n * 1000) / acc); acc -= dts[start++]; n-- }
  }
  return { avgFps: +avg.toFixed(1), minFps: +(minWin === Infinity ? avg : minWin).toFixed(1), p5Fps: +(1000 / sorted[Math.floor(sorted.length * 0.05)]).toFixed(1) }
}

const runs: Run[] = []
for (const [w, h] of [[1194, 834], [1024, 768]] as const) {
  for (const cpu of [1, 4]) {
    const { ctx, page } = await open(w, h)
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    // 움직임을 일으키는 누름 몇 번(입자 포함) 사이에 5초
    const dtsP = frames(page, 5000)
    for (let i = 0; i < 4; i++) { await page.waitForTimeout(900); await page.locator('.gm-node[data-node="done"]').nth(i).dispatchEvent('pointerdown') }
    const dts = await dtsP
    const s = await page.evaluate(() => { const m = window.__pcMotion!.island1; const mem = (performance as any).memory; return { renderer: m.renderer, shed: m.shed, ambient: m.ambient, initMs: m.initMs, textures: m.textures, heapMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null } })
    runs.push({ viewport: `${w}×${h}`, cpu, ...fpsOf(dts), ...s })
    await ctx.close()
  }
}

// 누름 → 눌림 시작: pointerdown 시각과 장면이 누름을 받은 시각(같은 프레임 안), 그리고 그다음 그려진 프레임까지
const press = await (async () => {
  const { ctx, page } = await open(1194, 834)
  const out: number[] = []
  for (let i = 0; i < 6; i++) {
    const node = page.locator('.gm-node').nth(i)
    const box = await node.boundingBox()
    const ms = await page.evaluate(([x, y]: number[]) => new Promise<number>(resolve => {
      const t0 = performance.now()
      const el = document.elementFromPoint(x, y)!
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }))
      requestAnimationFrame(() => requestAnimationFrame(t => resolve(t - t0)))
    }), [box!.x + box!.width / 2, box!.y + box!.height / 2])
    out.push(+ms.toFixed(1))
    await page.waitForTimeout(300)
  }
  const reached = await page.evaluate(() => window.__pcMotion!.island1.pressAt.length)
  await ctx.close()
  return { samplesMs: out, maxMs: Math.max(...out), sceneReceived: reached }
})()

// 듣는 동안 배경 움직임 크기 · 움직임 줄이기 · 가려졌을 때
const listening = await (async () => { const { ctx, page } = await open(1194, 834, '&listening=1'); const v = await page.evaluate(() => window.__pcMotion!.island1.ambientScale); await ctx.close(); return v })()
const reduced = await (async () => {
  const { ctx, page } = await open(1194, 834, '', true)
  await page.locator('.gm-node[data-node="done"]').first().dispatchEvent('pointerdown')
  await page.waitForTimeout(800)
  const v = await page.evaluate(() => { const m = window.__pcMotion!.island1; return { ambient: m.ambient, particles: m.particles, ambientScale: m.ambientScale, nodeButtons: document.querySelectorAll('.gm-node').length } })
  await ctx.close(); return v
})()
const hidden = await (async () => {
  const { ctx, page } = await open(1194, 834)
  const before = await page.evaluate(() => window.__pcMotion!.island1.frames)
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')) })
  await page.waitForTimeout(300)
  const a = await page.evaluate(() => window.__pcMotion!.island1.frames)
  await page.waitForTimeout(1500)
  const b = await page.evaluate(() => ({ frames: window.__pcMotion!.island1.frames, running: window.__pcMotion!.island1.running }))
  await ctx.close()
  return { framesWhileHidden: b.frames - a, running: b.running, before }
})()
// WebGL 이 없을 때: 임시 SVG(DOM 그림)로 내려가는가
const fallback = await (async () => {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
  const page = await ctx.newPage()
  await page.addInitScript(() => { const orig = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return /webgl/.test(kind) ? null : (orig as any).call(this, kind, ...rest) } as any })
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_gameart=on#motion-island`)
  await page.waitForTimeout(3000)
  const v = await page.evaluate(() => ({ renderer: window.__pcMotion?.island1?.renderer, canvas: document.querySelector('.gm-stage')?.getAttribute('data-canvas'), domBgVisible: getComputedStyle(document.querySelector('.gm-bg')!).visibility }))
  await ctx.close(); return v
})()
// 임시 SVG 화면(그림이 다 모이지 않아 DOM·CSS 로 움직이는 화면) — 늘 움직이는 것의 수: 보이는 요소의 무한 반복 애니메이션
async function domAmbient(scene: string, reducedMode: boolean) {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, reducedMotion: reducedMode ? 'reduce' : 'no-preference' })
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#${scene}`)
  await page.waitForTimeout(2500)
  const start = page.locator('button[aria-label="안내 듣고 활동 시작"]')
  if (await start.count()) { await start.first().click(); await page.waitForTimeout(1500) }
  const v = await page.evaluate(() => {
    const seen = new Map<string, number>()
    for (const a of document.getAnimations()) {
      const t = (a.effect as KeyframeEffect | null)?.target as HTMLElement | null
      const timing = a.effect?.getComputedTiming()
      if (!t || !timing || timing.iterations !== Infinity || a.playState !== 'running') continue
      const r = t.getBoundingClientRect()
      if (r.width * r.height < 16 || r.bottom < 0 || r.top > innerHeight) continue
      const name = (a as CSSAnimation).animationName ?? 'anim'
      seen.set(name, (seen.get(name) ?? 0) + 1)
    }
    return { kinds: [...seen.keys()], elements: [...seen.values()].reduce((x, y) => x + y, 0), artOn: document.querySelector('[data-art-scene]')?.getAttribute('data-art-on') ?? null }
  })
  await ctx.close()
  return { scene, reduced: reducedMode, ...v }
}
// 바다 지도 장면 층(물·구름 그림자) — 같은 기준
const sea = [] as { cpu: number; avgFps: number; minFps: number; p5Fps: number; renderer: string; ambient: string[]; listening: number }[]
for (const cpu of [1, 4]) {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#motion-sea`)
  await page.waitForFunction(() => (window.__pcMotion?.sea?.frames ?? 0) > 20 || window.__pcMotion?.sea?.renderer === 'fallback', null, { timeout: 30000 }).catch(() => undefined)
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  const dts = await frames(page, 5000)
  const m = await page.evaluate(() => { const v = window.__pcMotion?.sea; return { renderer: v?.renderer ?? 'none', ambient: v?.ambient ?? [], listening: v?.ambientScale ?? -1 } })
  sea.push({ cpu, ...fpsOf(dts), ...m })
  await ctx.close()
}
// 보상(하루 마침): 끝나는 시각(마지막 보상 움직임 끝) ≤ 2.5초 · 누르면 0.2초 안에 끝 상태
const reward = await (async () => {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#complete`)
  await page.waitForSelector('.pc-complete', { timeout: 15000 })
  const ends = await page.evaluate(() => {
    const R = '.pc-complete-book-open, .pc-complete-book-closed, .pc-complete-stamp, .pc-complete-star, .pc-complete'
    const list = document.getAnimations().map(a => { const t = (a.effect as KeyframeEffect)?.target as Element | null; const c = a.effect!.getComputedTiming(); return { t, end: typeof c.endTime === 'number' && c.iterations !== Infinity ? c.endTime : -1, name: (a as any).animationName ?? 'waapi' } }).filter(x => x.t && x.t.closest('.pc-complete') && x.end >= 0)
    const rw = list.filter(x => x.t!.matches(R)), other = list.filter(x => !x.t!.matches(R)).sort((a, b) => b.end - a.end)
    return { reward: Math.max(0, ...rw.map(x => x.end)), other: other[0] ? { end: other[0].end, name: other[0].name, cls: (other[0].t!.getAttribute('class') ?? '').slice(0, 40) } : null }
  })
  await ctx.close()
  // 누름 → 끝 상태: 새 화면 3번(그림 풀기·첫 그리기가 가라앉은 뒤 — 보상 시간표 0.6초 시점에 누른다), 가장 느린 값으로 판정
  const skipOnce = async () => {
    const c = await browser.newContext({ viewport: { width: 1194, height: 834 } })
    const p = await c.newPage()
    await p.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    await p.goto(`${BASE}/__motion?play_art=default&play_gameart=on#complete`)
    await p.waitForSelector('.pc-complete', { timeout: 15000 })
    await p.waitForTimeout(600)
    const ms = await p.evaluate(() => new Promise<number>(resolve => {
      const root = document.querySelector('.pc-complete')!
      const t0 = performance.now()
      root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      const check = () => {
        const live = document.getAnimations().filter(a => { const t = (a.effect as KeyframeEffect)?.target as Element | null; return a.playState === 'running' && !!t && t.matches('.pc-complete-book-open, .pc-complete-book-closed, .pc-complete-stamp, .pc-complete-star') })
        if (live.length === 0 || performance.now() - t0 > 2000) resolve(performance.now() - t0); else requestAnimationFrame(check)
      }
      requestAnimationFrame(check)
    }))
    await c.close()
    return Math.round(ms)
  }
  const skips = [await skipOnce(), await skipOnce(), await skipOnce()]
  return { endMs: Math.round(ends.reward), other: ends.other, skipMs: Math.max(...skips), skips }
})()
// 소리·움직임 어긋남(정본 §6 ≤ 50ms): 보상 소리 큐가 낸 시각 − 같은 시계의 움직임 시각(CSS 지연 = 시간표 at, 검사 timelines.test 가 묶음)
const avSync = await (async () => {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#complete`)
  await page.waitForSelector('.pc-complete', { timeout: 15000 })
  await page.waitForTimeout(2800)
  const cues = await page.evaluate(() => (window as any).__pcRewardCues ?? []) as { id: string; at: number; firedMs: number }[]
  await ctx.close()
  const offs = cues.map(c => ({ id: c.id, ms: Math.round(c.firedMs - c.at * 1000) }))
  return { cues: offs, maxMs: offs.length ? Math.max(...offs.map(o => Math.abs(o.ms))) : null }
})()
// 3차 §5: 고르기 「듣는 중」 — 실제 소리가 재생되는 동안(재생 중인 Audio 가 있는 순간)의 배경 움직임
const chooseListen = await (async () => {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
  await servePublicAudio(ctx)
  const page = await ctx.newPage()
  await page.addInitScript(() => {
    const w = window as any; w.__aud = [] as HTMLMediaElement[]
    const orig = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { w.__aud.push(this); return orig.call(this) }
  })
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#player`)
  await page.waitForTimeout(2500)
  const start = page.locator('button[aria-label="안내 듣고 활동 시작"]')
  if (await start.count()) await start.first().click()
  const replay = page.locator('.pc-choice-replay').first()
  const sample = () => page.evaluate(() => {
    const aud = ((window as any).__aud as HTMLMediaElement[]).filter(a => !a.paused && a.currentTime > 0)
    const choice = document.querySelector('.pc-choice')
    let running = 0, paused = 0
    for (const a of document.getAnimations()) {
      const t = (a.effect as KeyframeEffect | null)?.target as Element | null
      if (!t || !choice?.contains(t) || a.effect?.getComputedTiming().iterations !== Infinity) continue
      if (!t.closest('.pc-layer-far, .pc-layer-mid, .pc-choice-stump, .pc-choice-ground, .pc-choice-standees')) continue
      if (a.playState === 'running') running++; else if (a.playState === 'paused') paused++
    }
    return { audio: aud.map(a => a.currentSrc.split('/').pop()), listening: choice?.hasAttribute('data-listening') ?? false, bgRunning: running, bgPaused: paused, art: choice?.getAttribute('data-art-on') ?? null }
  })
  let during = null as Awaited<ReturnType<typeof sample>> | null
  for (let i = 0; i < 40 && !during; i++) { const v = await sample(); if (v.audio.length) during = v; else await page.waitForTimeout(100) }
  if (!during && await replay.count()) { await replay.click(); for (let i = 0; i < 40 && !during; i++) { const v = await sample(); if (v.audio.length) during = v; else await page.waitForTimeout(100) } }
  // 소리가 실제로 끝날 때까지(안내 소리는 9초 남짓) 기다린 뒤 0.5초 지나서 잰다
  await page.waitForFunction(() => ((window as any).__aud as HTMLMediaElement[]).every(a => a.paused || a.ended), null, { timeout: 20000 }).catch(() => undefined)
  await page.waitForTimeout(500)
  const after = await sample()
  await ctx.close()
  return { during, after }
})()
// (r4: 옛 「화면마다 합성 누름」 표는 지웠다 — 실제 마우스 누름 표(pressAll)가 같은 것을 더 바르게 잰다)

// ── 섬 열림 건너뛰기: 열림이 도는 중에 누르면 끝 상태까지(≤150ms) ──
const islandOpenSkip = await (async () => {
  const out: number[] = []
  let late = 0, noOpen = 0, stuck = 0
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
    await ctx.addInitScript(() => { try { localStorage.setItem('everyen-play-sea-seen-ready', '0') } catch { /* 없음 */ } })
    const page = await ctx.newPage()
    await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on&n=${i}#map`)
    const cam = page.locator('.gm-sea-camera[data-opening]')
    const opened = await cam.waitFor({ timeout: 8000 }).then(() => true, () => false)
    if (!opened) { noOpen++; await ctx.close(); continue }
    // 열림이 끝나기 전에 누른다(0.3·0.6·0.9초) — 누르는 순간에도 열림 중인지 다시 본다
    await page.waitForTimeout(300 + i * 300)
    if (!(await cam.count())) { late++; await ctx.close(); continue }
    await page.evaluate(() => {
      const w = window as any; w.__skipMs = null
      window.addEventListener('pointerdown', () => {
        const t0 = performance.now()
        // rAF 시각은 그 프레임 시작이라 누른 순간보다 앞설 수 있다(음수) — 지금 시각으로 잰다
        const check = () => {
          const now = performance.now()
          const busy = document.querySelector('.gm-sea-camera[data-opening]') || document.getAnimations().some(a => a.playState === 'running' && /gm-open/.test((a as any).animationName ?? ''))
          if (!busy) { w.__skipMs = +(now - t0).toFixed(1); return }
          if (now - t0 > 2000) { w.__skipMs = -1; return }
          requestAnimationFrame(check)
        }
        requestAnimationFrame(check)
      }, { capture: true, once: true })
    })
    await page.mouse.click(597, 600)
    await page.waitForFunction(() => (window as any).__skipMs !== null, null, { timeout: 4000 }).catch(() => undefined)
    const ms = await page.evaluate(() => (window as any).__skipMs)
    if (typeof ms === 'number' && ms >= 0) out.push(ms); else stuck++
    await ctx.close()
  }
  return { skips: out, late, noOpen, stuck, maxMs: out.length ? Math.max(...out) : null }
})()

// ── 핍 사라짐·밝기 뜀: play-motion.frames.ts(합성기 프레임)를 이 측정 안에서 새로 돌려 싣는다 ──
// r9: 예전에는 따로 돌린 frames/now/frames.md 를 그대로 붙여, 고치기 전 표가 새 측정처럼 실렸다(r8 모션 채점). 이번 측정 폴더에 새로 재고,
// 이 측정이 시작된 뒤 쓴 파일이 아니면 싣지 않는다(미실행 = FAIL). --no-frames 면 돌리지 않고 「미실행」으로 적는다.
const framesMd = (() => {
  if (process.argv.includes('--no-frames')) return null
  const dir = path.join(OUT, 'frames')
  const f = path.join(dir, 'frames.md')
  const started = Date.now()
  const r = spawnSync(process.execPath, ['--experimental-strip-types', path.join(import.meta.dirname, 'play-motion.frames.ts'), '--out', dir, '--only', 'dive,start,complete,cold'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20 * 60 * 1000 })
  if (r.status !== 0 || !existsSync(f) || statSync(f).mtimeMs < started) return null
  const rows = readFileSync(f, 'utf8').split('\n').filter(l => /^\| (headless|headed) \|/.test(l))
  return { at: statSync(f).mtime.toISOString(), rows }
})()

// ── 무거운 구간 프레임(r2 모션 채점 기준 3): 바다→섬 당기기 · 섬 들어가 핍 걷기 · 하루 마침 보상 — CPU ×1·×4 ──
// 짧은 구간이라 「최저(1초 창)」 대신 구간 평균 · 가장 긴 한 프레임 · 하위 5% 를 함께 남긴다. 판정은 구간 평균 ≥55 · 하위 5% ≥45.
const segOf = (dts: number[]) => {
  const sorted = [...dts].sort((a, b) => b - a)
  const avg = dts.length ? 1000 / (dts.reduce((a, b) => a + b, 0) / dts.length) : 0
  return { frames: dts.length, avgFps: +avg.toFixed(1), p5Fps: dts.length ? +(1000 / sorted[Math.floor(sorted.length * 0.05)]).toFixed(1) : 0, worstMs: dts.length ? +sorted[0].toFixed(1) : 0 }
}
type HeavyRow = { seg: string; cpu: number; frames: number; avgFps: number; p5Fps: number; worstMs: number; note: string }
const heavyRuns = [] as HeavyRow[]
const HEAVY_RUNS = 3
for (let run = 0; run < HEAVY_RUNS; run++) for (const cpu of [1, 4]) {
  const heavy = { push: (row: HeavyRow) => heavyRuns.push(row) }
  // 바다 → 섬(같은 카메라) 그리고 섬 안 핍 걷기
  {
    const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
    await servePublicAudio(ctx)
    const page = await ctx.newPage()
    const sfxReqs: string[] = []
    page.on('request', (r: any) => { if (r.url().includes('/audio/play-sfx/')) sfxReqs.push(r.url()) })
    // 장면 층이 던지면 rAF 는 계속 돌아 프레임 값은 멀쩡해 보인다 — 페이지 오류와 장면 층이 실제 그린 프레임을 따로 잰다
    const pageErrors: string[] = []
    page.on('pageerror', (e: any) => pageErrors.push(String(e?.message ?? e).slice(0, 80)))
    await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#island`)
    const island1 = page.locator('.pm-island[data-island-no="1"][data-ready=true]')
    await island1.first().waitFor({ timeout: 20000 })
    await page.waitForFunction(() => (window.__pcMotion?.sea?.frames ?? 0) > 20 || window.__pcMotion?.sea?.renderer === 'fallback', null, { timeout: 30000 }).catch(() => undefined)
    // 실제 앱처럼: 바다가 한가할 때 섬 화면·장면 층이 데워지고(r5 §5) 효과음 파일이 받아진 뒤에 누른다(앱은 들어올 때 PlaySfx 가 받아 둔다)
    await page.waitForFunction(() => !!document.querySelector('[data-map-view="island-warm"]') && ((window.__pcMotion?.island1?.initMs ?? 0) > 0 || window.__pcMotion?.island1?.renderer === 'fallback'), null, { timeout: 15000 }).catch(() => undefined)
    for (let i = 0; i < 60 && !sfxReqs.some(u => u.includes('/swish-1.')); i++) await page.waitForTimeout(250)
    await page.waitForTimeout(400)
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    const box = await island1.first().boundingBox()
    // 당기기(누른 뒤 0.72초 — DIVE_MS 640 + 80)와 그 뒤 장면 층 준비 순간(0.72~1.6초)을 나눠 남긴다
    await page.evaluate(() => { (window as any).__diveP = new Promise<{ dts: number[]; after: number[]; diveSeen: boolean; seaUnderIsland: boolean }>(resolve => {
      const out: number[] = []; const after: number[] = []; let last = 0; let diveSeen = false; let seaUnderIsland = false
      let t0 = 0
      window.addEventListener('pointerdown', () => { t0 = performance.now() }, { capture: true, once: true })
      const end = performance.now() + 4200
      const loop = (t: number) => {
        if (last && t0 && t > t0) (t - t0 <= 720 ? out : after).push(t - last)
        last = t
        if (t0 && t - t0 > 3000) return resolve({ dts: out, after, diveSeen, seaUnderIsland })
        const dive = document.querySelector('.gm-diving')
        if (dive) diveSeen = true
        if (dive && document.querySelector('[data-map-view="island"], .gm-zoom-in')) seaUnderIsland = true
        if (t < end) requestAnimationFrame(loop); else resolve({ dts: out, after, diveSeen, seaUnderIsland })
      }
      requestAnimationFrame(loop)
    }) })
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
    const dive = await page.evaluate(() => (window as any).__diveP) as { dts: number[]; after: number[]; diveSeen: boolean; seaUnderIsland: boolean }
    heavy.push({ seg: '바다→섬 당기기(0.72초)', cpu, ...segOf(dive.dts), note: `당기는 동안 섬 화면 뒤에 보던 바다(물결 그리기 멈춤) ${dive.seaUnderIsland ? '그대로 있음' : '없음'}` })
    // r9: 판정 안으로(r8 모션 채점 — 이 구간은 둥근 가림이 걷히고 섬 판이 자리 잡는 중이다). 누른 뒤 3초 통째 행도 둔다.
    heavy.push({ seg: '당기기 뒤 섬 자리 잡기(0.72~3초)', cpu, ...segOf(dive.after), note: '둥근 가림 걷힘 · 장면 층 다시 돌기' })
    heavy.push({ seg: '데운 길 누른 뒤 3초 통째', cpu, ...segOf([...dive.dts, ...dive.after]), note: '' })
    await page.waitForFunction(() => (window.__pcMotion?.island1?.frames ?? 0) > 0 || window.__pcMotion?.island1?.renderer === 'fallback', null, { timeout: 20000 }).catch(() => undefined)
    const drawn0 = await page.evaluate(() => window.__pcMotion?.island1?.frames ?? 0)
    const walk = await frames(page, 2000)
    const drawn = (await page.evaluate(() => window.__pcMotion?.island1?.frames ?? 0)) - drawn0
    heavy.push({ seg: '섬 들어가 핍 걷기(2초 — 걷기 1.6초)', cpu, ...segOf(walk), note: `장면 층 ${await page.evaluate(() => window.__pcMotion?.island1?.renderer ?? 'none')} · 장면 층이 그린 프레임 ${drawn}${drawn < 60 ? ' FAIL(멈춤)' : ''} · 페이지 오류 ${pageErrors.length}${pageErrors.length ? ` FAIL(${pageErrors[0]})` : ''}` })
    await ctx.close()
  }
  // 차가운 길 바다→섬(r7) — 섬 화면을 데우기 전에 바로 누른다(앱을 막 연 아이). 누름→당기기 시작 · 누름→섬 안 화면 · 그 사이 프레임
  // r10: 「홈 → 바다 → 바로 누름」도 잰다(r9 모션 채점 — 홈 화면을 3초 본 뒤 바다로 바꾸고 섬이 서자마자 누른다. 홈 그림이 이미 받아져 있다)
  // r13: 느린 기기 단계(device-tier) — 「처음부터 느림」(CPU 를 페이지를 열기 전에 늦춰 첫 장면 프레임으로 단계를 고르게 한다) · 「낮은 단계 고정」(?play_motion_tier=low)
  type ColdVariant = { fromHome: boolean; slowStart?: boolean; tierQ?: string }
  const coldVariants: ColdVariant[] = [{ fromHome: false }, { fromHome: true }]
  // r14: 낮은 단계(device-tier)는 효과가 없어 뺐다 — 「낮은 단계 고정」 행도 뺀다
  if (cpu > 1) coldVariants.push({ fromHome: true, slowStart: true })
  for (const { fromHome, slowStart, tierQ = '' } of coldVariants) {
    const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
    await servePublicAudio(ctx)
    const page = await ctx.newPage()
    await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    const cdp = await ctx.newCDPSession(page)
    if (slowStart) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    if (fromHome) {
      await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on${tierQ}#home`)
      await page.waitForTimeout(3000)
      await page.evaluate(() => (window as any).__fixtureScene?.('island'))
    } else await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#island`)
    const island1 = page.locator('.pm-island[data-island-no="1"][data-ready=true]')
    await island1.first().waitFor({ timeout: 20000 })
    const warmAtTap = await page.evaluate(() => !!document.querySelector('[data-map-view="island-warm"]'))
    if (!slowStart) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    const box = await island1.first().boundingBox()
    await page.evaluate(() => { (window as any).__coldP = new Promise<{ dts: number[]; zoomMs: number | null; insideMs: number | null }>(resolve => {
      const dts: number[] = []; let last = 0; let t0 = 0; let zoomMs: number | null = null; let insideMs: number | null = null
      window.addEventListener('pointerdown', () => { t0 = performance.now() }, { capture: true, once: true })
      const loop = (t: number) => {
        if (t0 && t > t0) {
          if (last) dts.push(t - last)
          if (zoomMs === null && document.querySelector('.pm-inside.gm-zoom-in, .gm-zoom-in')) zoomMs = Math.round(t - t0)
          if (insideMs === null && document.querySelector('[data-map-view="island"]')) insideMs = Math.round(t - t0)
          if (t - t0 > 3000) return resolve({ dts, zoomMs, insideMs })
        }
        last = t
        requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
    }) })
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
    const cold = await page.evaluate(() => (window as any).__coldP) as { dts: number[]; zoomMs: number | null; insideMs: number | null }
    const pt = await page.evaluate(() => ({ pool: (window as any).__pcPool?.island1 ?? null, tier: (window as any).__pcTier ?? null })) as { pool: { state: string; ms: number } | null; tier: { tier: string; fps: number; long: number; forced: boolean } | null }
    const ptNote = ` · 미리 세운 장면 층 ${pt.pool ? `${pt.pool.state}${pt.pool.ms ? `(${pt.pool.ms}ms)` : ''}` : '없음'} · 기기 단계 ${pt.tier ? `${pt.tier.tier}${pt.tier.forced ? '(주소 고정)' : `(첫 장면 ${pt.tier.fps}fps · 긴 프레임 ${pt.tier.long})`}` : '안 잼'}`
    const base = fromHome ? '홈 → 바다 → 바로 누름' : '차가운 길 바다→섬'
    const seg = slowStart ? `${base} · 처음부터 느림(누른 뒤 3초)` : tierQ ? `${base} · 낮은 단계 고정(누른 뒤 3초)` : `${base}(누른 뒤 3초)`
    heavy.push({ seg, cpu, ...segOf(cold.dts), note: `누를 때 섬 화면 데워짐 ${warmAtTap} · 누름→당기기 시작 ${cold.zoomMs ?? '없음'}ms · 누름→섬 안 화면 ${cold.insideMs ?? '없음'}ms${ptNote}` })
    await ctx.close()
  }
  // 하루 마침 보상(0~2.6초)
  {
    const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#complete`)
    await page.waitForSelector('.pc-complete', { timeout: 15000 })
    heavy.push({ seg: '하루 마침 보상(2.6초)', cpu, ...segOf(await frames(page, 2600)), note: '' })
    await ctx.close()
  }
}
// 무거운 구간은 3번 돌린 중앙값으로 적는다(r5 §5 — 한 번 잰 값은 같은 PC 의 다른 일에 흔들린다). 값마다 따로 중앙값.
const median = (xs: number[]) => { const a = [...xs].sort((p, q) => p - q); return a.length ? a[Math.floor(a.length / 2)] : 0 }
const heavy = [] as HeavyRow[]
for (const r of heavyRuns) {
  if (heavy.some(h => h.seg === r.seg && h.cpu === r.cpu)) continue
  const same = heavyRuns.filter(h => h.seg === r.seg && h.cpu === r.cpu)
  heavy.push({
    seg: r.seg, cpu: r.cpu,
    frames: median(same.map(h => h.frames)), avgFps: median(same.map(h => h.avgFps)), p5Fps: median(same.map(h => h.p5Fps)), worstMs: median(same.map(h => h.worstMs)),
    note: `${same.length}회 중앙값(각 회 평균/하위5%: ${same.map(h => `${h.avgFps}/${h.p5Fps}`).join(' · ')})${r.note ? ` · ${r.note}` : ''}`,
  })
}

// ── 모든 화면의 누를 것 전부: 실제 마우스 누름 → 눌림 움직임 시작 프레임 · 그 누름의 소리 시작(WebAudio·Audio) ──
// 소리 시작 = AudioScheduledSourceNode.start(when) 의 실제 울림 시각(when 이 미래면 그만큼 더한다) · HTMLMediaElement.play 시각.
// 어긋남 = |소리 시작 − 눌림 움직임이 처음 그려진 프레임|. 소리가 없는 누름(장식 아닌 이동 단추 등)은 어긋남에서 뺀다.
const AUDIO_HOOK = () => {
  const w = window as any
  w.__snd = [] as number[]
  // AudioBufferSourceNode(잡음 층·파일 효과음)는 start 를 제 프로토타입에 따로 가진다 — 부모(AudioScheduledSourceNode)만 걸면 소리 첫머리를 놓친다
  for (const S of [(window as any).AudioScheduledSourceNode?.prototype, (window as any).AudioBufferSourceNode?.prototype]) {
    if (!S || Object.prototype.hasOwnProperty.call(S, '__hooked')) continue
    const orig = S.start
    S.start = function (this: any, when?: number, ...rest: unknown[]) {
      const ctx = this.context as BaseAudioContext
      const ahead = typeof when === 'number' && when > ctx.currentTime ? (when - ctx.currentTime) * 1000 : 0
      w.__snd.push(performance.now() + ahead)
      return orig.call(this, when, ...rest)
    }
    S.__hooked = true
  }
  const M = HTMLMediaElement.prototype as any
  if (!M.__hooked) { const p = M.play; M.play = function (this: HTMLMediaElement) { w.__snd.push(performance.now()); return p.call(this) }; M.__hooked = true }
}
type PressRow = { scene: string; target: string; ms: number | null; started: boolean; soundOffsetMs: number | null }
const pressAll = [] as PressRow[]
const PRESSABLE = 'button, a[href], [data-react], [data-reacts], [role=button]'
for (const scene of ['home', 'map', 'island', 'player', 'complete', 'book', 'tree']) {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
  await ctx.addInitScript(AUDIO_HOOK)
  await servePublicAudio(ctx)
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  const open = async () => {
    await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on&n=${Date.now()}#${scene}`)
    if (scene === 'island') {
      const island1 = page.locator('.pm-island[data-island-no="1"][data-ready=true]')
      await island1.first().waitFor({ timeout: 20000 })
      await island1.first().click()
      await page.locator('[data-map-view=island]').waitFor({ timeout: 15000 })
    }
    await page.waitForTimeout(2500)
    const start = page.locator('button[aria-label="안내 듣고 활동 시작"]')
    if (await start.count()) { await start.first().click(); await page.waitForTimeout(800) }
  }
  await open()
  // 누를 것 목록(화면 안 · 44px 이상 · 그 점의 맨 위가 자기 자신이거나 안쪽) — 매번 다시 찾는다(누른 뒤 화면이 바뀔 수 있다)
  const listTargets = () => page.evaluate((sel: string) => {
    const seen = new Set<Element>()
    const out: { key: string; x: number; y: number; label: string }[] = []
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect()
      if (r.width < 44 || r.height < 44 || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) continue
      if (r.width * r.height > innerWidth * innerHeight * 0.5) continue
      const x = r.left + r.width / 2, y = r.top + r.height / 2
      const top = document.elementFromPoint(x, y)
      if (!top || !(el === top || el.contains(top))) continue
      const owner = top.closest(sel)
      if (owner !== el || seen.has(el)) continue
      seen.add(el)
      const label = (el.getAttribute('aria-label') ?? el.getAttribute('data-react') ?? el.getAttribute('data-game-layer') ?? el.className.toString()).slice(0, 26)
      out.push({ key: `${Math.round(x)}:${Math.round(y)}:${label}`, x, y, label })
    }
    return out
  }, PRESSABLE)
  const done = new Set<string>()
  for (let guard = 0; guard < 80; guard++) {
    const targets = ((await listTargets()) as { key: string; x: number; y: number; label: string }[]).filter(t => !done.has(t.key))
    if (!targets.length) break
    const t = targets[0]
    done.add(t.key)
    await page.evaluate(([x, y]: [number, number]) => {
      const w = window as any
      w.__pr = null
      const el = document.elementFromPoint(x, y)
      const target = (el?.closest('button, a[href], [data-react], [data-reacts], [role=button]') ?? el) as HTMLElement | null
      const before = new Set(document.getAnimations())
      const scaleBefore = target ? getComputedStyle(target).scale + '|' + getComputedStyle(target).transform : ''
      const snd0 = (w.__snd as number[]).length
      const onDown = () => {
        const t0 = performance.now()
        const check = (now: number) => {
          const fresh = document.getAnimations().filter(a => !before.has(a))
          const tgt = target ? getComputedStyle(target).scale + '|' + getComputedStyle(target).transform : ''
          const started = fresh.length > 0 || tgt !== scaleBefore
          if (started || now - t0 > 300) {
            // 소리는 누름 뒤 0.3초 안에 시작된 것 중 첫째
            setTimeout(() => {
              const hits = (w.__snd as number[]).slice(snd0).filter(v => v >= t0 - 5 && v <= t0 + 300); const s = hits.length ? Math.min(...hits) : undefined
              w.__pr = { ms: started ? +(now - t0).toFixed(1) : null, started, soundOffsetMs: started && s !== undefined ? +Math.abs(s - now).toFixed(1) : null }
            }, 320)
            return
          }
          requestAnimationFrame(check)
        }
        requestAnimationFrame(check)
      }
      window.addEventListener('pointerdown', onDown, { capture: true, once: true })
    }, [t.x, t.y])
    await page.mouse.move(t.x, t.y)
    await page.mouse.down()
    await page.waitForFunction(() => (window as any).__pr !== null, null, { timeout: 3000 }).catch(() => undefined)
    // 손을 떼기 전에 화면 밖 쪽으로 빼서 누름이 화면을 옮기지 않게(한 화면의 누를 것을 다 잰다)
    await page.mouse.move(2, 830)
    await page.mouse.up()
    const r = await page.evaluate(() => (window as any).__pr)
    pressAll.push({ scene, target: t.label, ms: r?.ms ?? null, started: !!r?.started, soundOffsetMs: r?.soundOffsetMs ?? null })
    // 효과음은 1초에 4개까지만 난다(sfx shapeSfx — 아이가 마구 눌러도 시끄럽지 않게). 누름마다 1.1초를 두어 그 누름의 소리를 잰다
    await page.waitForTimeout(1100)
    // 화면이 바뀌었으면 다시 연다
    const still = await page.evaluate((s: string) => !!document.querySelector(s === 'island' ? '[data-map-view=island]' : s === 'map' ? '[data-map-view=sea]' : '.pc-root'), scene)
    if (!still) await open()
  }
  await ctx.close()
}

// ── 고르기 맞음·틀림: 누른 보기의 움직임 시작 ↔ 그 소리 · 틀림 뒤 핍 갸웃(look) · 맞음 뒤 환호(cheer) ──
// 정답은 화면에 드러나지 않으므로 보기를 차례로 누르고 바뀐 상태(out = 틀림 · solved = 맞음)로 가른다.
type Av = { motionMs: number; soundOffsetMs: number | null; state: string | null; pose: string | null; poseLater: string | null; runs?: string }
const chooseAvOnce = async (seed: number) => {
  const got: { wrong: Av | null; right: Av | null } = { wrong: null, right: null }
  for (let attempt = seed; attempt < seed + 3 && !(got.wrong && got.right); attempt++) {
    const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
    await ctx.addInitScript(AUDIO_HOOK)
    await servePublicAudio(ctx)
    const page = await ctx.newPage()
    await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on&n=${attempt}#player`)
    await page.waitForTimeout(2500)
    const start = page.locator('button[aria-label="안내 듣고 활동 시작"]')
    if (await start.count()) await start.first().click()
    await page.locator('.pc-choice .pc-standee').first().waitFor({ timeout: 20000 })
    // 안내 소리(약 9초)와 그 뒤 처음 낱말(r5 §3 — 안내가 끝나고 0.35초 뒤 한 번)이 끝나길 기다린다 — 고르기 소리와 섞이지 않게
    await page.waitForTimeout(12000)
    const cards = page.locator('.pc-choice .pc-standee')
    const n = await cards.count()
    // 시도마다 다른 보기부터(마지막 → 첫째 순으로 돌린다)
    const order = Array.from({ length: n }, (_, i) => (n - 1 - i + attempt) % n)
    for (const idx of order) {
      if (got.wrong && got.right) break
      const card = cards.nth(idx)
      if (await card.isDisabled()) continue
      const box = await card.boundingBox()
      if (!box) continue
      await page.evaluate(() => {
        const w = window as any; w.__cv = null
        const before = new Set(document.getAnimations()); const snd0 = (w.__snd as number[]).length
        window.addEventListener('pointerdown', () => {
          const t0 = performance.now()
          const check = (now: number) => {
            const fresh = document.getAnimations().filter(a => !before.has(a))
            if (fresh.length || now - t0 > 400) {
              setTimeout(() => {
                const hits = (w.__snd as number[]).slice(snd0).filter(v => v >= t0 - 5); const s = hits.length ? Math.min(...hits) : undefined
                w.__cv = { motionMs: +(now - t0).toFixed(1), soundOffsetMs: s !== undefined ? +Math.abs(s - now).toFixed(1) : null }
              }, 450)
              return
            }
            requestAnimationFrame(check)
          }
          requestAnimationFrame(check)
        }, { capture: true, once: true })
      })
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await page.waitForFunction(() => (window as any).__cv !== null, null, { timeout: 3000 }).catch(() => undefined)
      const cv = await page.evaluate(() => (window as any).__cv)
      const state = await card.getAttribute('data-choice-state')
      const poseOf = () => page.evaluate(() => document.querySelector('.pc-choice-pip [data-pip-state]')?.getAttribute('data-pip-state') ?? null)
      const pose = await poseOf()
      await page.waitForTimeout(700)
      const poseLater = await poseOf()
      const row: Av = { motionMs: cv?.motionMs ?? -1, soundOffsetMs: cv?.soundOffsetMs ?? null, state, pose, poseLater }
      if (state === 'out' && !got.wrong) got.wrong = row
      else if (state === 'solved' && !got.right) got.right = row
      if (state === 'solved') break
      await page.waitForTimeout(900)
    }
    await ctx.close()
  }
  return got
}
// 소리 어긋남은 3번 돌려 중앙값(r5 §5). 핍 자세는 첫 회 값.
const chooseAv = await (async () => {
  const all = [] as { wrong: Av | null; right: Av | null }[]
  for (let run = 0; run < 3; run++) all.push(await chooseAvOnce(run * 3))
  const mid = (k: 'wrong' | 'right'): Av | null => {
    const rows = all.map(g => g[k]).filter((r): r is Av => !!r)
    if (!rows.length) return null
    const offs = rows.map(r => r.soundOffsetMs).filter((v): v is number => v !== null)
    return { ...rows[0], motionMs: median(rows.map(r => r.motionMs)), soundOffsetMs: offs.length ? median(offs) : null, runs: rows.map(r => `${r.motionMs}/${r.soundOffsetMs ?? '—'}`).join(' · ') }
  }
  return { wrong: mid('wrong'), right: mid('right') }
})()

// ── 섬 열림 소리 큐(구름 걷힘 · 열림) ↔ 같은 시계의 움직임 ──
const islandOpenAv = await (async () => {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
  await ctx.addInitScript(() => { try { localStorage.setItem('everyen-play-sea-seen-ready', '0') } catch { /* 없음 */ } })
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#map`)
  await page.waitForTimeout(6000)
  const cues = await page.evaluate(() => (window as any).__pcCues?.['island-open'] ?? []) as { id: string; at: number; firedMs: number }[]
  await ctx.close()
  const offs = cues.map(c => ({ id: c.id, ms: Math.round(c.firedMs - c.at * 1000) }))
  return { cues: offs, maxMs: offs.length ? Math.max(...offs.map(o => Math.abs(o.ms))) : null }
})()

const dom = [] as Awaited<ReturnType<typeof domAmbient>>[]
for (const scene of ['home', 'map', 'island', 'player', 'complete', 'book', 'tree']) for (const r of [false, true]) dom.push(await domAmbient(scene, r))
await browser.close()

const pass = (b: boolean) => (b ? 'PASS' : 'FAIL')
/** frames.md 줄 요약(r10): 빈·밝기 뜀·사라짐·크림 0 판정 + 하루 마침 들어가기 판정(줄마다) + 100ms+ 멈춤 수. 칸: 1 방식 · 2 구간 · 4 빈 · 7 사라짐 · 8 밝기 뜀 · 10 멈춤 · 11 비고 */
function framesSummary(rows: string[]): string[] {
  const cells = rows.map(r => r.split('|').map(x => x.trim()))
  const zero = cells.every(c => [4, 7, 8].every(k => c[k] === '—' || /^(크림 드러남 )?0\b/.test(c[k] ?? '')))
  const enter = cells.filter(c => (c[2] ?? '').startsWith('하루 마침 들어가기')).map(c => {
    const v = /판정 불가[^·]*|FAIL\(뜀\)|PASS/.exec(c[11] ?? '')?.[0] ?? '판정 없음'
    return `${c[1]} ${c[2].replace('하루 마침 들어가기 ', '')} ${v.trim()}`
  })
  const enterPass = enter.length > 0 && enter.every(e => / PASS$/.test(e))
  const stalls = cells.map(c => ({ seg: `${c[1]} ${c[2]}`, n: Number(/^(\d+)/.exec(c[10] ?? '')?.[1] ?? 0) })).filter(x => x.n > 0)
  const stallTotal = stalls.reduce((a, x) => a + x.n, 0)
  return [
    `- 핍 밝기 뜀 0 · 핍 사라짐 0 · 바다→섬 빈 프레임 0 · 섬 카메라 크림 드러남 0: ${pass(zero)}`,
    `- 하루 마침 들어가기(한 프레임 최대 변화 몫 ≤0.4): ${enter.join(' · ') || '줄 없음'} · ${enter.length ? (enterPass ? 'PASS' : 'FAIL(판정 불가·뜀 포함)') : 'FAIL(미실행)'}`,
    `- 100ms+ 멈춤(합성기가 새 프레임을 내지 않은 틈): 모두 ${stallTotal}회${stalls.length ? ` — ${stalls.map(x => `${x.seg} ${x.n}`).join(' · ')}` : ''} · ${stallTotal === 0 ? 'PASS' : 'FAIL'}`,
  ]
}
const result = { dom, at: new Date().toISOString(), pixi: 'pixi.js 8.23.0', gpu: 'headless chromium · ANGLE D3D11 · Intel Iris Xe(노트북 내장 GPU — 기준 패드 실기기 아님)', bundleKB, runs, press, listening, reduced, hidden, fallback, sea, reward, avSync, chooseListen, heavy, pressAll, chooseAv, islandOpenAv, islandOpenSkip, framesMd }
writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(result, null, 2))
const lines = [
  '# 모션 측정 — 섬 안 지도 장면 층(Pixi)', '',
  `- React 묶음: ${REACT_MODE}${REACT_MODE === 'production' ? '(학습자가 받는 것과 같음)' : '(개발판 — 검사·경고로 실제보다 무겁다)'}`, '',
  `- ${result.at} · ${result.pixi} · ${result.gpu}`,
  `- 묶음: pixi.js 지연 묶음 ${bundleKB.minKB}KB min · ${bundleKB.gzipKB}KB gzip (지도 화면에 들어갈 때만 받는다)`, '',
  '| 크기 | CPU | 평균 fps | 최저(1초 창) | 하위 5% | 렌더러 | 자동으로 끈 것 | 늘 움직임 | 준비 ms | JS 힙 MB |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...runs.map(r => `| ${r.viewport} | ×${r.cpu} | ${r.avgFps} | ${r.minFps} | ${r.p5Fps} | ${r.renderer} | ${r.shed.join('→') || '—'} | ${r.ambient.length} | ${r.initMs} | ${r.heapMB ?? '—'} |`), '',
  `- 프레임 기준(평균 55 · 최저 45): ${runs.map(r => `${r.viewport}×${r.cpu} ${pass(r.avgFps >= 55 && r.minFps >= 45)}`).join(' · ')}`,
  `- 누름 → 눌림 시작(다음 그린 프레임까지): ${press.samplesMs.join(', ')} ms · 최대 ${press.maxMs} ms · ${pass(press.maxMs <= 100 && press.sceneReceived >= 6)} (장면이 받은 누름 ${press.sceneReceived}/6)`,
  `- 늘 움직이는 것: ${runs[0].ambient.length} (${runs[0].ambient.join(', ')}) + DOM 깃발 흔들림 · ${pass(runs[0].ambient.length >= 5)}`,
  `- 듣는 동안 배경 움직임 크기: ${listening} · ${pass(listening <= 0.5)}`,
  `- 움직임 줄이기: 늘 움직임 ${reduced.ambient.length} · 누른 뒤 입자 ${reduced.particles} · 크기 ${reduced.ambientScale} · 자리 단추 ${reduced.nodeButtons} · ${pass(reduced.ambient.length === 0 && reduced.particles === 0 && reduced.nodeButtons === 30)}`,
  `- 가려졌을 때: 가려진 1.5초 동안 그린 프레임 ${hidden.framesWhileHidden} · running=${hidden.running} · ${pass(hidden.framesWhileHidden === 0 && !hidden.running)}`,
  '', '## 바다 지도 장면 층(1194×834)', '', '| CPU | 평균 fps | 최저(1초 창) | 하위 5% | 렌더러 | 늘 움직임 |', '| --- | --- | --- | --- | --- | --- |',
  ...sea.map(r => `| ×${r.cpu} | ${r.avgFps} | ${r.minFps} | ${r.p5Fps} | ${r.renderer} | ${r.ambient.join(', ')} |`), '',
  `- 바다 프레임 기준: ${sea.map(r => `×${r.cpu} ${pass(r.avgFps >= 55 && r.minFps >= 45)}`).join(' · ')}`,
  `- 보상 길이(책·도장·쿵·별): 마지막 보상 움직임 끝 ${reward.endMs} ms · ${pass(reward.endMs <= 2500)}${reward.other ? ` · 보상 밖 한 번 움직임 중 가장 늦은 것 ${Math.round(reward.other.end)} ms(${reward.other.name} · ${reward.other.cls})` : ''} · 누른 뒤 끝 상태까지 ${reward.skips.join(', ')} ms(3회 · 최대 ${reward.skipMs}) · ${pass(reward.skipMs <= 150)}`,
  `- 소리·움직임 어긋남(보상 소리 큐 ${avSync.cues.length}개): ${avSync.cues.map(c => `${c.id} ${c.ms}ms`).join(', ') || '없음'} · 최대 ${avSync.maxMs ?? '—'} ms · ${pass(avSync.maxMs !== null && avSync.maxMs <= 50)}`,
  '', '## 임시 SVG 화면(DOM·CSS 움직임) — 늘 움직이는 것', '', '| 화면 | 움직임 줄이기 | 그림 | 종류 수 | 요소 수 | 종류 |', '| --- | --- | --- | --- | --- | --- |',
  ...dom.map(d => `| ${d.scene} | ${d.reduced ? '켬' : '끔'} | ${d.artOn ?? '—'} | ${d.kinds.length} | ${d.elements} | ${d.kinds.join(', ')} |`), '',
  `- 늘 움직이는 것 ≥5(홈·고르기·마침, 움직임 줄이기 끔): ${['home', 'player', 'complete'].map(n => { const d = dom.find(x => x.scene === n && !x.reduced)!; return `${n} ${d.elements} ${pass(d.elements >= 5)}` }).join(' · ')}`,
  `- 움직임 줄이기에서 홈 「지금」 고리 멈춤: ${(() => { const d = dom.find(x => x.scene === 'home' && x.reduced)!; const ring = d.kinds.filter((k: string) => /ring/i.test(k)); return `${ring.join(', ') || '고리 반복 없음'} · ${pass(ring.length === 0)}` })()}`,
  `- 고르기 듣는 중(실제 소리 재생 중): ${chooseListen.during ? `재생 ${chooseListen.during.audio.join(', ')} · data-listening=${chooseListen.during.listening} · 배경 반복 돌아감 ${chooseListen.during.bgRunning} / 멈춤 ${chooseListen.during.bgPaused} · ${pass(chooseListen.during.listening && chooseListen.during.bgRunning === 0)}` : '재생 중인 소리를 잡지 못함 · FAIL'} · 소리 뒤: 돌아감 ${chooseListen.after.bgRunning} / 멈춤 ${chooseListen.after.bgPaused}`,
  '', '## 무거운 구간 프레임(바다→섬 당기기 · 핍 걷기 · 보상)', '', '| 구간 | CPU | 프레임 | 구간 평균 fps | 하위 5% | 가장 긴 프레임 ms | 비고 |', '| --- | --- | --- | --- | --- | --- | --- |',
  ...heavy.map(h => `| ${h.seg} | ×${h.cpu} | ${h.frames} | ${h.avgFps} | ${h.p5Fps} | ${h.worstMs} | ${h.note} |`), '',
  `- 무거운 구간 기준(구간 평균 55 · 하위 5% 45 · 참고 행 제외): ${heavy.filter(h => !h.seg.includes('참고')).map(h => `${h.seg.split('(')[0]}×${h.cpu} ${pass(h.avgFps >= 55 && h.p5Fps >= 45 && !h.note.includes('FAIL'))}`).join(' · ')}`,
  '', '## 모든 화면 누를 것 — 실제 마우스 누름', '', '| 화면 | 누른 것 | 눌림 시작 ms | 움직임 | 소리 어긋남 ms |', '| --- | --- | --- | --- | --- |',
  ...pressAll.map(p => `| ${p.scene} | ${p.target} | ${p.ms ?? '—'} | ${p.started ? '예' : '아니오'} | ${p.soundOffsetMs ?? '—'} |`), '',
  `- 누름 기준(전부 ≤100ms · 움직임 시작): ${pressAll.filter(p => p.started && (p.ms ?? 999) <= 100).length}/${pressAll.length} · ${pass(pressAll.length >= 7 && pressAll.every(p => p.started && (p.ms ?? 999) <= 100))}`,
  `- 누름 소리 어긋남(소리 있는 누름 ${pressAll.filter(p => p.soundOffsetMs !== null).length}개): 최대 ${Math.max(0, ...pressAll.filter(p => p.soundOffsetMs !== null).map(p => p.soundOffsetMs as number))} ms · ${pass(pressAll.every(p => p.soundOffsetMs === null || p.soundOffsetMs <= 50))}`,
  `- 고르기 틀림(3회 중앙값 · 각 회 움직임/어긋남 ${chooseAv.wrong?.runs ?? '—'}): 움직임 ${chooseAv.wrong?.motionMs ?? '—'} ms · 소리 어긋남 ${chooseAv.wrong?.soundOffsetMs ?? '—'} ms · 핍 ${chooseAv.wrong?.pose ?? '—'}→${chooseAv.wrong?.poseLater ?? '—'} · ${pass(!!chooseAv.wrong && (chooseAv.wrong.soundOffsetMs ?? 999) <= 50)}`,
  `- 고르기 맞음(3회 중앙값 · 각 회 움직임/어긋남 ${chooseAv.right?.runs ?? '—'}): 움직임 ${chooseAv.right?.motionMs ?? '—'} ms · 소리 어긋남 ${chooseAv.right?.soundOffsetMs ?? '—'} ms · 핍 ${chooseAv.right?.pose ?? '—'}→${chooseAv.right?.poseLater ?? '—'} · ${pass(!!chooseAv.right && (chooseAv.right.soundOffsetMs ?? 999) <= 50)}`,
  `- 섬 열림 소리 큐: ${islandOpenAv.cues.map(c => `${c.id} ${c.ms}ms`).join(', ') || '잡지 못함'} · 최대 ${islandOpenAv.maxMs ?? '—'} ms · ${pass(islandOpenAv.maxMs !== null && islandOpenAv.maxMs <= 50)}`,
  `- 섬 열림 건너뛰기(열림 중 누름 → 끝 상태): ${islandOpenSkip.skips.join(', ') || '잡지 못함'} ms(3회 중 잡음 ${islandOpenSkip.skips.length} · 누르기 전 이미 끝남 ${islandOpenSkip.late} · 열림 안 뜸 ${islandOpenSkip.noOpen} · 2초 뒤에도 열림 중 ${islandOpenSkip.stuck}) · 최대 ${islandOpenSkip.maxMs ?? '—'} ms · ${pass(islandOpenSkip.maxMs !== null && islandOpenSkip.maxMs <= 150)}`,
  ...(framesMd ? ['', `## 핍 사라짐·밝기 뜀 · 바다→섬 빈 프레임(합성기 프레임 · play-motion.frames.ts · ${framesMd.at})`, '', '| 방식 | 구간 | 프레임 | 빈(한 색) 프레임 | 튀었다 돌아온 프레임 | 넓은 바다로 되돌아감 | 핍 사라짐 | 핍 밝기 뜀 | 곧은 가장자리 판 | 100ms+ 멈춤 | 비고 |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |', ...framesMd.rows, '', ...framesSummary(framesMd.rows), ''] : ['- 핍 밝기 뜀: play-motion.frames.ts 결과 없음(미실행) · FAIL']),
  `- WebGL 없음: renderer=${fallback.renderer} · data-canvas=${fallback.canvas} · DOM 배경 ${fallback.domBgVisible} · ${pass(fallback.renderer === 'fallback' && fallback.domBgVisible === 'visible')}`,
]
writeFileSync(path.join(OUT, 'measure.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
