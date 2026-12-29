// apps/web/tests/e2e/play-motion.ab.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
// r14 같은 조건 앞뒤 비교 — 진단 스크립트 방식(브라우저 하나 · 회마다 새 맥락). 데운 길(바다에서 섬 데워진 뒤 누름)과
// 차가운 길(홈 3초 → 바다 → 섬 준비되자마자 누름)을 CPU ×N 에서 N회 재고, 회마다 누른 뒤 3초 CPU 프로파일(.cpuprofile) 원본을 남긴다.
// 사용(apps/web 에서): node --experimental-strip-types tests/e2e/play-motion.ab.ts --ref <git ref|WORK> --out <dir> [--runs 5] [--cpu 4] [--only warm,cold] [--no-profile]
//   --ref 가 커밋이면 그 커밋의 apps/web/src · tests/e2e/fixtures · design-tokens 를 임시 폴더로 꺼내 묶는다(작업 트리를 건드리지 않는다).
//   정적 서버(PLAY_MOTION_BASE, 기본 http://127.0.0.1:3107 — apps/web/public)가 떠 있어야 한다.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const arg = (k: string, d?: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const has = (k: string) => process.argv.includes(k)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const realWeb = path.resolve(HERE, '../..')
const realRoot = path.resolve(realWeb, '../..')
const REF = arg('--ref', 'WORK')!
const OUT = path.resolve(arg('--out', path.join(realRoot, 'output/play-papercut/motion-ab'))!)
const RUNS = Number(arg('--runs', '5'))
const CPU = Number(arg('--cpu', '4'))
const ONLY = new Set((arg('--only', 'warm,cold')!).split(','))
const PROFILE = !has('--no-profile')
const BASE = process.env.PLAY_MOTION_BASE ?? 'http://127.0.0.1:3107'
mkdirSync(OUT, { recursive: true })

// 묶을 소스 뿌리: 작업 트리 또는 커밋에서 꺼낸 임시 폴더
let srcRoot = realRoot
let sha = 'WORK'
let tmp: string | null = null
if (REF !== 'WORK') {
  sha = execSync(`git rev-parse --short=9 ${REF}`, { cwd: realRoot }).toString().trim()
  tmp = path.join(os.tmpdir(), `vf-ab-${sha}`)
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true })
  execSync(`git archive ${sha} apps/web/src apps/web/tests/e2e/fixtures packages/design-tokens/src | tar -x -C "${tmp.replace(/\\/g, '/')}"`, { cwd: realRoot, shell: 'bash' })
  srcRoot = tmp
} else {
  sha = `WORK@${execSync('git rev-parse --short=9 HEAD', { cwd: realRoot }).toString().trim()}${execSync('git status --porcelain apps/web/src', { cwd: realRoot }).toString().trim() ? '+dirty' : ''}`
}
const web = path.join(srcRoot, 'apps/web')
const e2e = path.join(web, 'tests/e2e')
const requireWeb = createRequire(path.join(realWeb, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(realRoot, 'node_modules/.pnpm/node_modules')] }))

const shim = path.join(e2e, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(name => [`@/app/kids/_data/${name}-actions`, path.join(e2e, 'fixtures/play-server-actions.ts')]))
const bundle = await build({
  entryPoints: [path.join(e2e, 'fixtures/play-papercut-entry.tsx')], outfile: 'p.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic',
  loader: { '.woff2': 'dataurl', '.woff': 'dataurl' },
  alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim },
  nodePaths: [path.join(realWeb, 'node_modules'), path.join(realRoot, 'node_modules'), path.join(realRoot, 'node_modules/.pnpm/node_modules')],
  define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent',
})
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(srcRoot, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js: string = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const segOf = (dts: number[]) => {
  const sorted = [...dts].sort((a, b) => b - a)
  const avg = dts.length ? 1000 / (dts.reduce((a, b) => a + b, 0) / dts.length) : 0
  return { frames: dts.length, avgFps: +avg.toFixed(1), p5Fps: dts.length ? +(1000 / sorted[Math.floor(sorted.length * 0.05)]).toFixed(1) : 0, worstMs: dts.length ? +sorted[0].toFixed(1) : 0 }
}
const pass = (s: { avgFps: number; p5Fps: number }) => s.avgFps >= 55 && s.p5Fps >= 45

// 누른 뒤 3초 rAF 간격 — 당기기(0~0.72초)와 그 뒤를 나눠 받는다
const armFrames = () => {
  ;(window as any).__abP = new Promise(resolve => {
    const dive: number[] = []; const after: number[] = []; let last = 0; let t0 = 0; let zoomMs: number | null = null; let insideMs: number | null = null
    window.addEventListener('pointerdown', () => { t0 = performance.now() }, { capture: true, once: true })
    const loop = (t: number) => {
      if (t0 && t > t0) {
        if (last) (t - t0 <= 720 ? dive : after).push(t - last)
        if (zoomMs === null && document.querySelector('.gm-zoom-in')) zoomMs = Math.round(t - t0)
        if (insideMs === null && document.querySelector('[data-map-view="island"]')) insideMs = Math.round(t - t0)
        if (t - t0 > 3000) return resolve({ dive, after, zoomMs, insideMs })
      }
      last = t; requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  })
}

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] })
const rows: any[] = []
const t0 = Date.now()
try {
  for (const path_ of ['warm', 'cold'].filter(x => ONLY.has(x))) {
    for (let run = 0; run < RUNS; run++) {
      const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
      const page = await ctx.newPage()
      const errs: string[] = []
      page.on('pageerror', (e: any) => errs.push(String(e?.message ?? e).slice(0, 160)))
      page.on('crash', () => errs.push('crash'))
      await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
      const island1 = page.locator('.pm-island[data-island-no="1"][data-ready=true]')
      let warmAtTap = false
      try {
        if (path_ === 'warm') {
          await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#island`, { waitUntil: 'domcontentloaded' })
          await island1.first().waitFor({ timeout: 20000 })
          await page.waitForFunction(() => ((window as any).__pcMotion?.sea?.frames ?? 0) > 20, null, { timeout: 30000 }).catch(() => undefined)
          await page.waitForFunction(() => !!document.querySelector('[data-map-view="island-warm"]') && (((window as any).__pcMotion?.island1?.initMs ?? 0) > 0 || (window as any).__pcMotion?.island1?.renderer === 'fallback'), null, { timeout: 15000 }).catch(() => undefined)
          await page.waitForTimeout(3000)
        } else {
          await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#home`, { waitUntil: 'domcontentloaded' })
          await page.waitForTimeout(3000)
          await page.evaluate(() => (window as any).__fixtureScene?.('island'))
          await island1.first().waitFor({ timeout: 20000 })
        }
        warmAtTap = await page.evaluate(() => !!document.querySelector('[data-map-view="island-warm"]'))
        const cdp = await ctx.newCDPSession(page)
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })
        const box = await island1.first().boundingBox()
        await page.evaluate(armFrames)
        if (PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start') }
        await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
        const r = await page.evaluate(() => (window as any).__abP) as any
        if (PROFILE) {
          const { profile } = await cdp.send('Profiler.stop')
          writeFileSync(path.join(OUT, `${path_}-r${run + 1}.cpuprofile`), JSON.stringify(profile))
        }
        await page.waitForTimeout(1500)
        const ctxInfo = await page.evaluate(() => ({ canvases: document.querySelectorAll('canvas[data-pixi-scene]').length, scenes: Object.keys((window as any).__pcMotion ?? {}).join(','), engine: (window as any).__pcEngine ?? null }))
        rows.push({ path: path_, run: run + 1, dive: segOf(r.dive), after: segOf(r.after), whole: segOf([...r.dive, ...r.after]), zoomMs: r.zoomMs, insideMs: r.insideMs, warmAtTap, ...ctxInfo, errs })
      } catch (e) {
        rows.push({ path: path_, run: run + 1, failed: String((e as Error).message).slice(0, 200), errs })
      }
      await ctx.close()
    }
  }
} finally { await browser.close(); if (tmp) rmSync(tmp, { recursive: true, force: true }) }

const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN }
const lines: string[] = [`# 모션 앞뒤 비교 — ${sha}`, '', `- ${new Date().toISOString()} · headless chromium · ANGLE D3D11 · 진단 스크립트 방식(브라우저 하나 · 회마다 새 맥락) · CPU ×${CPU} · ${RUNS}회 · development React · ${Math.round((Date.now() - t0) / 1000)}초`, `- 기준: 평균 ≥ 55fps · 하위 5% ≥ 45fps(회별 판정, 중앙값으로 행 판정)`, '', '| 길 | 구간 | 중앙값 평균 / 하위5% / 최악 | 판정 | 각 회 평균/하위5% |', '|---|---|---|---|---|']
for (const p of ['warm', 'cold'].filter(x => ONLY.has(x))) {
  const rs = rows.filter(r => r.path === p && !r.failed)
  for (const k of ['dive', 'after', 'whole'] as const) {
    const m = { avgFps: med(rs.map(r => r[k].avgFps)), p5Fps: med(rs.map(r => r[k].p5Fps)), worstMs: med(rs.map(r => r[k].worstMs)) }
    lines.push(`| ${p === 'warm' ? '데운 길' : '차가운 길'} | ${{ dive: '당기기 0~0.72초', after: '자리 잡기 0.72~3초', whole: '누른 뒤 3초' }[k]} | ${m.avgFps} / ${m.p5Fps} / ${m.worstMs}ms | ${pass(m) ? 'PASS' : 'FAIL'} | ${rs.map(r => `${r[k].avgFps}/${r[k].p5Fps}`).join(' · ')} |`)
  }
  const failed = rows.filter(r => r.path === p && r.failed)
  lines.push(`| ${p === 'warm' ? '데운 길' : '차가운 길'} | 기타 | 누를 때 섬 데워짐 ${rs.map(r => r.warmAtTap ? 'y' : 'n').join('')} · 섬 안 ${med(rs.map(r => r.insideMs ?? NaN))}ms · 캔버스(누른 뒤 4.5초) ${rs.map(r => r.canvases).join('')} · 맥락 만든/잃은 수 ${rs.map(r => r.engine ? `${r.engine.contexts}/${r.engine.lost}` : '-').join(' ')} · 오류 ${rs.reduce((a, r) => a + r.errs.length, 0)} · 실패 회 ${failed.length}${failed.length ? ` (${failed[0].failed})` : ''} | | |`)
}
writeFileSync(path.join(OUT, 'ab.json'), JSON.stringify({ ref: REF, sha, cpu: CPU, runs: RUNS, rows }, null, 1))
writeFileSync(path.join(OUT, 'ab.md'), lines.join('\n') + '\n')
console.log(lines.join('\n'))
