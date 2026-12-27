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



const browser = await chromium.launch({ headless: !process.env.HEADED, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] })
try {
  for (let i = 0; i < Number(process.env.PROBE_RUNS ?? 8); i++) {
    const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 } })
    const page = await ctx.newPage()
    const errs: string[] = []; page.on('pageerror', (e: any) => errs.push(String(e).slice(0, 200))); page.on('console', (m: any) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)) })
    const pending = new Set<string>(); page.on('request', (r: any) => pending.add(r.url())); page.on('requestfinished', (r: any) => pending.delete(r.url())); page.on('requestfailed', (r: any) => { pending.delete(r.url()); errs.push('failed ' + r.url().slice(-80)) })
    await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    const t0 = Date.now()
    await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#map`, { waitUntil: 'domcontentloaded' })
    let ok = true
    await page.locator('.pm-island[data-island-no="1"][data-ready=true]').first().waitFor({ timeout: 20000 }).catch(() => { ok = false })
    const st = await page.evaluate(() => ({ islands: [...document.querySelectorAll('.pm-island')].map(e => `${(e as HTMLElement).dataset.islandNo}:${(e as HTMLElement).dataset.ready}`).join(','), view: document.querySelector('[data-map-view]')?.getAttribute('data-map-view') ?? null, hidden: document.visibilityState }))
    console.log(`#${i} ${ok ? 'ready' : 'TIMEOUT'} ${Date.now() - t0}ms islands[${st.islands}] view=${st.view} vis=${st.hidden} pending=${[...pending].map(u => u.replace(/^.*\/kids\//, '')).slice(0, 6).join(' ')} errs=${errs.slice(0, 3).join(' | ')}`)
    await ctx.close()
  }
} finally { await browser.close() }
