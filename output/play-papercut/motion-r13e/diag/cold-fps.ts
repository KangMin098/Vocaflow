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
const OUT = process.argv[2] ?? 'cold.json'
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


const segOf = (dts: number[]) => { const sorted = [...dts].sort((a, b) => b - a); const avg = dts.length ? 1000 / (dts.reduce((a, b) => a + b, 0) / dts.length) : 0; return { frames: dts.length, avgFps: +avg.toFixed(1), p5Fps: dts.length ? +(1000 / sorted[Math.floor(sorted.length * 0.05)]).toFixed(1) : 0, worstMs: dts.length ? +sorted[0].toFixed(1) : 0 } }
const RUNS = Number(process.env.PROBE_RUNS ?? 5)
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] })
const rows: any[] = []
try {
  for (const v of [{ name: '홈 → 바다 → 바로 누름', slow: false, q: '' }, { name: '홈 → 바다 → 바로 누름 · 처음부터 느림', slow: true, q: '' }, { name: '홈 → 바다 → 바로 누름 · 낮은 단계 고정', slow: false, q: '&play_motion_tier=low' }]) {
    for (let run = 0; run < RUNS; run++) {
      const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
      const page = await ctx.newPage()
      const errs: string[] = []; page.on('pageerror', (e: any) => errs.push(String(e).slice(0, 160)))
      await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
      const cdp = await ctx.newCDPSession(page)
      if (v.slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })
      await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on${v.q}#home`)
      await page.waitForTimeout(3000)
      await page.evaluate(() => (window as any).__fixtureScene?.('island'))
      const island1 = page.locator('.pm-island[data-island-no="1"][data-ready=true]')
      await island1.first().waitFor({ timeout: 30000 })
      if (!v.slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })
      const box = await island1.first().boundingBox()
      await page.evaluate(() => { (window as any).__coldP = new Promise(resolve => {
        const dts: number[] = []; let last = 0; let t0 = 0; let zoomMs: number | null = null; let insideMs: number | null = null
        window.addEventListener('pointerdown', () => { t0 = performance.now() }, { capture: true, once: true })
        const loop = (t: number) => {
          if (t0 && t > t0) {
            if (last) dts.push(t - last)
            if (zoomMs === null && document.querySelector('.gm-zoom-in')) zoomMs = Math.round(t - t0)
            if (insideMs === null && document.querySelector('[data-map-view="island"]')) insideMs = Math.round(t - t0)
            if (t - t0 > 3000) return resolve({ dts, zoomMs, insideMs })
          }
          last = t; requestAnimationFrame(loop)
        }
        requestAnimationFrame(loop)
      }) })
      await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
      const cold = await page.evaluate(() => (window as any).__coldP) as any
      const pt = await page.evaluate(() => ({ pool: (window as any).__pcPool?.island1?.state ?? null, tier: (window as any).__pcTier?.tier ?? null }))
      rows.push({ variant: v.name, run, ...segOf(cold.dts), zoomMs: cold.zoomMs, insideMs: cold.insideMs, ...pt, errs })
      await ctx.close()
    }
  }
} finally { await browser.close() }
writeFileSync(OUT, JSON.stringify({ react: process.env.PROBE_PROD ? 'production' : 'development', cpu: CPU, rows }, null, 1))
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
for (const name of [...new Set(rows.map(r => r.variant))]) {
  const rs = rows.filter(r => r.variant === name)
  console.log(`${name} ×${CPU} [${process.env.PROBE_PROD ? 'production' : 'development'}] 중앙값 평균 ${med(rs.map(r => r.avgFps))} · 하위5% ${med(rs.map(r => r.p5Fps))} · 최악 ${med(rs.map(r => r.worstMs))}ms | 각 회 ${rs.map(r => `${r.avgFps}/${r.p5Fps}(${r.tier},${r.pool},z${r.zoomMs})`).join(' · ')}${rs.some(r => r.errs.length) ? ' | 오류 ' + rs.flatMap(r => r.errs)[0] : ''}`)
}
