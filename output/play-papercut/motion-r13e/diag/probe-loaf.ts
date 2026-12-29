/* eslint-disable @typescript-eslint/no-explicit-any */
// r13 진단: 차가운 길(홈 → 바다 → 바로 누름, CPU ×4)에서 누른 뒤 3초의 긴 애니메이션 프레임(LoAF)을 원인별로 가른다.
// 쓰는 것: measure 도구와 같은 고정 화면 묶음. 결과: 프레임마다 스크립트 / 스타일·배치 / 그리기 시간과 스크립트가 속한 소스 파일.
import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const web = 'D:/workspace/Vocaflow-play-papercut/apps/web'
const root = 'D:/workspace/Vocaflow-play-papercut'
const e2e = path.join(web, 'tests/e2e')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const BASE = process.env.PLAY_MOTION_BASE ?? 'http://127.0.0.1:3107'
const OUT = process.argv[2] ?? 'loaf.json'
const CPU = Number(process.argv[3] ?? 4)
const QUERY = process.argv[4] ?? ''

const shim = path.join(e2e, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(name => [`@/app/kids/_data/${name}-actions`, path.join(e2e, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(e2e, 'fixtures/play-papercut-entry.tsx')], outfile: 'p.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': process.env.PROBE_PROD ? '"production"' : '"development"' }, minify: !!process.env.PROBE_PROD && false, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js: string = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
// 묶음 글자 위치 → 소스 파일(esbuild 가 남기는 「// path」 머리 주석)
const marks: [number, string][] = []
for (const m of js.matchAll(/^\s*\/\/ (\.\.\/|src\/|node_modules\/|tests\/)[^\n]*$/gm)) marks.push([m.index!, m[0].trim().slice(3)])
// <script> 안 js 의 시작 위치(문서 안 글자 위치로 들어온다)
const pre = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'${process.env.PROBE_PROD ? 'production' : 'development'}'}}</script><script>`
const body = js.replace(/<\/script/g, '<\\/script')
const html = `${pre}${body}</script></body></html>`
const fileAt = (pos: number) => { const p = pos - pre.length; let lo = 0, hi = marks.length - 1, ans = '?'; while (lo <= hi) { const mid = (lo + hi) >> 1; if (marks[mid][0] <= p) { ans = marks[mid][1]; lo = mid + 1 } else hi = mid - 1 } return ans.replace(/^.*node_modules\/(\.pnpm\/[^/]+\/node_modules\/)?/, 'nm:') }

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] })
const runs: any[] = []
const profiles: any[] = []
try {
  for (let run = 0; run < Number(process.env.PROBE_RUNS ?? 3); run++) {
    const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
    const page = await ctx.newPage(); page.on('pageerror', (e: any) => console.log('PAGEERR', String(e).slice(0, 300))); page.on('console', (m: any) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)) })
    await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on${QUERY}#home`)
    await page.waitForTimeout(3000)
    await page.evaluate(() => (window as any).__fixtureScene?.('island'))
    const island1 = page.locator('.pm-island[data-island-no="1"][data-ready=true]')
    await island1.first().waitFor({ timeout: 20000 })
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })
    const box = await island1.first().boundingBox()
    await page.evaluate(() => {
      const w = window as any
      w.__loaf = []; w.__tap = 0; w.__marks = {}
      window.addEventListener('pointerdown', () => { w.__tap = performance.now() }, { capture: true, once: true })
      new PerformanceObserver(l => { for (const e of l.getEntries() as any[]) w.__loaf.push({ start: e.startTime, dur: e.duration, block: e.blockingDuration, rs: e.renderStart, ss: e.styleAndLayoutStart, scripts: (e.scripts || []).map((s: any) => ({ dur: s.duration, fwd: s.forcedStyleAndLayoutDuration, inv: s.invoker, type: s.invokerType, fn: s.sourceFunctionName, url: s.sourceURL, pos: s.sourceCharPosition })) }) }).observe({ type: 'long-animation-frame', buffered: false })
      const mo = new MutationObserver(() => {
        const now = performance.now()
        if (!w.__marks.zoom && document.querySelector('.gm-zoom-in')) w.__marks.zoom = now
        if (!w.__marks.inside && document.querySelector('[data-map-view="island"]')) w.__marks.inside = now
      })
      mo.observe(document.body, { subtree: true, childList: true, attributes: true })
    })
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start')
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
    await page.waitForTimeout(3000)
    const { profile } = await cdp.send('Profiler.stop')
    profiles.push(profile)
    await page.waitForTimeout(500)
    const r = await page.evaluate(() => { const w = window as any; return { tap: w.__tap, marks: w.__marks, loaf: w.__loaf, tier: w.__pcTier ?? null, pool: w.__pcPool ?? null } })
    const t = r.tap
    const frames = r.loaf.filter((e: any) => e.start + e.dur > t && e.start < t + 3000).map((e: any) => {
      const script = e.scripts.reduce((a: number, s: any) => a + s.dur, 0)
      const layout = e.rs && e.ss ? Math.max(0, e.start + e.dur - e.ss) : 0
      const files: Record<string, number> = {}
      for (const s of e.scripts) { const k = `${s.type}:${s.inv}${s.fn ? `→${s.fn}` : ''} @ ${s.pos >= 0 ? fileAt(s.pos) : s.url || '?'}`; files[k] = Math.round((files[k] ?? 0) + s.dur) }
      return { at: Math.round(e.start - t), dur: Math.round(e.dur), block: Math.round(e.block), script: Math.round(script), styleLayoutPaint: Math.round(layout), forced: Math.round(e.scripts.reduce((a: number, s: any) => a + (s.fwd || 0), 0)), top: Object.entries(files).sort((a, b) => b[1] - a[1]).slice(0, 4) }
    })
    runs.push({ run, zoomMs: r.marks.zoom ? Math.round(r.marks.zoom - t) : null, insideMs: r.marks.inside ? Math.round(r.marks.inside - t) : null, tier: r.tier, pool: r.pool, frames })
    await ctx.close()
  }
} finally { await browser.close() }
writeFileSync(OUT, JSON.stringify(runs, null, 1))
// 프로파일: 자기 시간(self)을 소스 파일 · 함수별로 모은다
const lineStart: number[] = [0]; for (let i = 0; i < html.length; i++) if (html.charCodeAt(i) === 10) lineStart.push(i + 1)
const byFile: Record<string, number> = {}, byFn: Record<string, number> = {}
for (const p of profiles) {
  const dt: Record<number, number> = {}
  for (let i = 0; i < p.samples.length; i++) dt[p.samples[i]] = (dt[p.samples[i]] ?? 0) + (p.timeDeltas[i + 1] ?? 0) / 1000
  for (const n of p.nodes) {
    const ms = dt[n.id] ?? 0; if (!ms) continue
    const cf = n.callFrame
    const file = cf.url.includes('__motion') && cf.lineNumber >= 0 ? fileAt(lineStart[cf.lineNumber] + cf.columnNumber) : (cf.url ? cf.url.replace(/^.*\//, '') : `(${cf.functionName || 'native'})`)
    byFile[file] = (byFile[file] ?? 0) + ms
    const k = `${cf.functionName || '(anon)'} @ ${file}`; byFn[k] = (byFn[k] ?? 0) + ms
  }
}
const top = (o: Record<string, number>, n: number) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / profiles.length).toFixed(1).padStart(7)}ms  ${k}`).join(String.fromCharCode(10))
console.log(['== 누른 뒤 3초 자기 시간(회당 평균) — 파일', top(byFile, 25), '== 함수', top(byFn, 30)].join(String.fromCharCode(10)))
for (const r of runs) {
  console.log(`run ${r.run} zoom ${r.zoomMs} inside ${r.insideMs} tier ${r.tier?.tier} pool ${JSON.stringify(r.pool)}`)
  for (const f of r.frames) console.log(`  @${f.at} ${f.dur}ms script ${f.script} layout+paint ${f.styleLayoutPaint} forced ${f.forced} | ${f.top.map(([k, v]: any) => `${v} ${k}`).join(' ; ')}`)
}
