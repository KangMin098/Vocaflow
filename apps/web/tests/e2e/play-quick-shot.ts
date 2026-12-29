// apps/web/tests/e2e/play-quick-shot.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 확인 전용 스크립트: Playwright·esbuild 원시 객체를 그대로 다룬다 */
// 고정 화면(DB·로그인 없음)을 빨리 찍어 보는 도구 — 고치는 동안 눈으로 확인하는 용도(판정은 play-papercut.check.ts).
// 실행: cd apps/web && node tests/e2e/play-quick-shot.ts <scene> [--size 1194x834] [--wait ms] [--book-line] [--start] [--click css] [--at ms,ms] [--name x] [--probe x,y] [--eval js]
//   scene: home · map · island · player · complete · book · tree · motion-sea   (개발 서버 3100 의 주소만 빌린다)
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const BASE = process.env.PLAY_SHOT_BASE ?? 'http://localhost:3100'
const OUT = path.join(root, 'output/play-papercut/quick')
mkdirSync(OUT, { recursive: true })
const argv = process.argv.slice(2)
const scene = argv[0] ?? 'home'
const opt = (k: string) => { const i = argv.indexOf(k); return i > 0 ? argv[i + 1] : undefined }
const [w, h] = (opt('--size') ?? '1194x834').split('x').map(Number)
const waitMs = Number(opt('--wait') ?? 2500)
const at = (opt('--at') ?? '').split(',').filter(Boolean).map(Number)
const name = opt('--name') ?? scene

const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(n => [`@/app/kids/_data/${n}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-papercut-entry.tsx')], outfile: 'p.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: { width: w, height: h } })
// 개발 서버가 소리 파일에 500 을 내면 화면에 소리 오류 표시가 뜬다 — 소리는 public/ 에서 바로 내준다
const AUDIO_TYPES: Record<string, string> = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' }
await ctx.route((url: URL) => /[.](wav|mp3|m4a|ogg)$/.test(url.pathname), (route: any) => {
  const file = path.join(web, 'public', decodeURIComponent(new URL(route.request().url()).pathname))
  if (!existsSync(file)) return route.fulfill({ status: 404, body: '' })
  return route.fulfill({ status: 200, contentType: AUDIO_TYPES[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
})
const page = await ctx.newPage()
await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#${scene === 'island' ? 'map' : scene}`)
await page.waitForTimeout(1500)
if (scene === 'island') {
  await page.locator('.pm-island[data-island-no="1"][data-ready=true]').first().click()
  await page.locator('[data-map-view=island]').waitFor({ timeout: 15000 })
}
if (argv.includes('--start')) {
  const s = page.locator('button[aria-label="안내 듣고 활동 시작"]')
  if (await s.count()) await s.first().click()
}
if (argv.includes('--book-line')) {
  const s = page.locator('button[aria-label="안내 듣고 활동 시작"]')
  if (await s.count()) { await s.first().click(); await page.waitForTimeout(1500) }
  for (let i = 0; i < 4 && !(await page.locator('.pb-line').count()); i++) {
    const next = page.locator('.pb-tools .kids-next').first()
    if (!await next.count()) break
    await next.click().catch(() => {})
    await page.waitForTimeout(1200)
  }
}
// --click 선택자: --wait 만큼 기다린 뒤 누르고, --at 시각은 누른 때부터 잰다
const clickSel = opt('--click')
if (clickSel) { await page.waitForTimeout(waitMs); await page.locator(clickSel).first().click() }
const t0 = Date.now()
if (at.length) {
  for (const ms of at) {
    await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)))
    await page.screenshot({ path: path.join(OUT, `${name}-${ms}.png`) })
  }
} else {
  await page.waitForTimeout(waitMs)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
  await page.screenshot({ path: path.join(OUT, `${name}.png`) })
}
const probe = opt('--probe')
if (probe) { const [px, py] = probe.split(',').map(Number); console.log('probe', await page.evaluate(([x, y]: number[]) => { const out: string[] = []; for (let el = document.elementFromPoint(x, y); el; el = el.parentElement) out.push(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : '')); return out.slice(0, 6).join(' < ') }, [px, py])) }
const evalExpr = opt('--eval')
if (evalExpr) console.log('eval', JSON.stringify(await page.evaluate(evalExpr)))
console.log('shot', OUT, name)
await browser.close()
