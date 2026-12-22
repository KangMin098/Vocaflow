// apps/web/tests/e2e/play-motion.measure.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 측정 전용 스크립트: Playwright·esbuild 원시 객체를 그대로 다룬다 */
// 모션 측정(정본 PLAY_GAME_MOTION_DESIGN §6) — 고정 화면(#motion-island, DB·로그인 없음)에서 장면 층(Pixi)을 잰다.
// 실행: cd apps/web && node tests/e2e/play-motion.measure.ts [--out <dir>]   (개발 서버 3100 이 떠 있어야 한다 — 주소만 빌린다)
// 잰다: 프레임(1194×834 · 1024×768, CPU 보통 · 4배 느리게), 누름→눌림 시작, 메모리, 늘 움직이는 것의 수, 듣는 동안 크기,
//       움직임 줄이기(입자·카메라 0), 가려졌을 때 멈춤, 묶음 크기(pixi.js 지연 묶음 min+gzip).
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const BASE = 'http://localhost:3100'
const outArg = process.argv.indexOf('--out')
const OUT = outArg > 0 ? path.resolve(process.argv[outArg + 1]) : path.join(root, 'output/play-papercut/motion')
mkdirSync(OUT, { recursive: true })

const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(name => [`@/app/kids/_data/${name}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-papercut-entry.tsx')], outfile: 'p.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

// 묶음 크기: pixi.js 를 따로 묶었을 때(지연 import 로 지도 화면에서만 받는다)
const pixiOnly = await build({ stdin: { contents: "export * from 'pixi.js'", resolveDir: web }, bundle: true, minify: true, write: false, format: 'esm', logLevel: 'silent', platform: 'browser' })
const pixiBytes = pixiOnly.outputFiles[0].contents
const bundleKB = { minKB: Math.round(pixiBytes.length / 1024), gzipKB: Math.round(gzipSync(pixiBytes).length / 1024) }

// 개발 서버 미들웨어가 소리 파일(.wav 등)에 Supabase 환경값이 없어 500 을 낸다 — 소리는 public/ 에서 바로 내준다(측정 전용)
const AUDIO_TYPES: Record<string, string> = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' }
const servePublicAudio = (ctx: any) => ctx.route((url: URL) => url.pathname.startsWith("/kids/") && /[.](wav|mp3|m4a|ogg)$/.test(url.pathname), (route: any) => {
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
// 3차 §5: 화면마다 누름 → 다음 그린 프레임까지(눌림 움직임이 시작되었는지 함께)
const pressScreens = [] as { scene: string; target: string; ms: number; started: boolean }[]
for (const [scene, sel] of [['home', '.pc-root button, .pc-root a'], ['player', '.pc-choice button.pc-choice-card, .pc-choice button'], ['complete', '.pc-complete button, .pc-complete a'], ['map', '.gm-node, .pc-root button'], ['tree', '.gt-house, .pc-root button']] as const) {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#${scene}`)
  await page.waitForTimeout(2500)
  const start = page.locator('button[aria-label="안내 듣고 활동 시작"]')
  if (scene === 'player' && await start.count()) { await start.first().click(); await page.waitForTimeout(1500) }
  const v = await page.evaluate((selector: string) => new Promise<{ target: string; ms: number; started: boolean } | null>(resolve => {
    const el = [...document.querySelectorAll<HTMLElement>(selector)].find(e => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight })
    if (!el) return resolve(null)
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
    const before = new Set(document.getAnimations())
    const t0 = performance.now()
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }))
    requestAnimationFrame(() => requestAnimationFrame(t => {
      const fresh = document.getAnimations().filter(a => !before.has(a))
      const transform = getComputedStyle(el).transform !== 'none' || getComputedStyle(el).scale !== 'none'
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x, clientY: y }))
      resolve({ target: (el.getAttribute('aria-label') ?? el.className.toString()).slice(0, 28), ms: +(t - t0).toFixed(1), started: fresh.length > 0 || transform })
    }))
  }), sel)
  if (v) pressScreens.push({ scene, ...v })
  await ctx.close()
}
const dom = [] as Awaited<ReturnType<typeof domAmbient>>[]
for (const scene of ['home', 'map', 'island', 'player', 'complete', 'book', 'tree']) for (const r of [false, true]) dom.push(await domAmbient(scene, r))
await browser.close()

const pass = (b: boolean) => (b ? 'PASS' : 'FAIL')
const result = { dom, at: new Date().toISOString(), pixi: 'pixi.js 8.23.0', gpu: 'headless chromium · ANGLE D3D11 · Intel Iris Xe(노트북 내장 GPU — 기준 패드 실기기 아님)', bundleKB, runs, press, listening, reduced, hidden, fallback, sea, reward, avSync, chooseListen, pressScreens }
writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(result, null, 2))
const lines = [
  '# 모션 측정 — 섬 안 지도 장면 층(Pixi)', '',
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
  '', '## 화면마다 누름 → 다음 그린 프레임', '', '| 화면 | 누른 것 | ms | 눌림 움직임 시작 |', '| --- | --- | --- | --- |',
  ...pressScreens.map(p => `| ${p.scene} | ${p.target} | ${p.ms} | ${p.started ? '예' : '아니오'} |`), '',
  `- 화면 누름 기준(≤100ms): ${pass(pressScreens.length >= 4 && pressScreens.every(p => p.ms <= 100))}`,
  `- WebGL 없음: renderer=${fallback.renderer} · data-canvas=${fallback.canvas} · DOM 배경 ${fallback.domBgVisible} · ${pass(fallback.renderer === 'fallback' && fallback.domBgVisible === 'visible')}`,
]
writeFileSync(path.join(OUT, 'measure.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
