// apps/web/tests/e2e/play-motion.video.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 촬영 전용 스크립트: Playwright·esbuild 원시 객체를 그대로 다룬다 */
// 모션 동영상(정본 PLAY_GAME_MOTION_DESIGN §6 · 모션 지시 §5) — 고정 화면(DB·로그인 없음)을 1194×834 가로 패드 크기로 찍는다.
//   화면마다 20초(가만히 + 몇 번 누름) · 흐름 한 편(홈 → 바다 → 섬 1 → 듣고 고르기 → 하루 마침) · 움직임 줄이기로 같은 흐름 한 편.
//   화면 단위 그림 스위치(scenes.ts)는 제품 경로 그대로 — 그림이 모자란 화면은 임시 SVG 로 찍힌다(파일 이름에 그대로 남긴다).
//   바다는 그림이 다 모이기 전까지 제품 경로에서 임시 SVG 이므로, 장면 층만 따로 찍는다(motion-sea, 측정 전용 화면).
// 실행: cd apps/web && node --experimental-strip-types tests/e2e/play-motion.video.ts [--out <dir>]   (개발 서버 3100 — 주소만 빌린다)
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const BASE = 'http://localhost:3100'
const outArg = process.argv.indexOf('--out')
const OUT = outArg > 0 ? path.resolve(process.argv[outArg + 1]) : path.join(root, 'output/play-papercut/motion/video')
mkdirSync(OUT, { recursive: true })

const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(name => [`@/app/kids/_data/${name}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-papercut-entry.tsx')], outfile: 'p.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`

// 개발 서버 미들웨어가 소리 파일(.wav 등)에 Supabase 환경값이 없어 500 을 낸다 — 소리는 public/ 에서 바로 내준다(측정 전용)
const AUDIO_TYPES: Record<string, string> = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' }
const servePublicAudio = (ctx: any) => ctx.route((url: URL) => url.pathname.startsWith("/kids/") && /[.](wav|mp3|m4a|ogg)$/.test(url.pathname), (route: any) => {
  const rel = decodeURIComponent(new URL(route.request().url()).pathname)
  const file = path.join(web, 'public', rel)
  if (!existsSync(file)) return route.fulfill({ status: 404, body: '' })
  return route.fulfill({ status: 200, contentType: AUDIO_TYPES[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
})
const VIEW = { width: 1194, height: 834 }
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const log: string[] = []

async function recorder(name: string, reduced: boolean) {
  const dir = path.join(OUT, `.tmp-${name}`)
  rmSync(dir, { recursive: true, force: true })
  const ctx = await browser.newContext({ viewport: VIEW, reducedMotion: reduced ? 'reduce' : 'no-preference', recordVideo: { dir, size: VIEW } })
  await servePublicAudio(ctx)
  await ctx.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  const page = await ctx.newPage()
  const born = Date.now()
  let readyAt: number | null = null
  /** 첫 화면이 실제로 그려진 때 — 녹화 앞의 빈 페이지(about:blank·첫 읽기) 구간은 영상에서 잘라 낸다(r3: 시작 단색 프레임) */
  const ready = () => { if (readyAt === null) readyAt = Date.now() }
  const finish = async () => {
    const video = page.video()
    await ctx.close()
    const src = video ? await video.path() : null
    if (!src) return
    const dst = path.join(OUT, `${name}.webm`)
    const cut = readyAt === null ? 0 : Math.max(0, (readyAt - born) / 1000 - 0.05)
    const trimmed = cut > 0.05 && spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', cut.toFixed(2), '-i', src, '-c:v', 'libvpx', '-b:v', '3M', '-deadline', 'realtime', '-cpu-used', '6', '-an', dst]).status === 0
    if (!trimmed) renameSync(src, dst)
    rmSync(dir, { recursive: true, force: true })
  }
  return { page, finish, ready }
}

const go = async (page: any, scene: string) => {
  const swapped = await page.evaluate((name: string) => { const f = (window as any).__fixtureScene; if (typeof f !== 'function') return false; f(name); return true }, scene).catch(() => false)
  if (!swapped) await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on&n=${Date.now()}#${scene}`)
}

/** 화면에 들어가 실제로 그려진 상태가 될 때까지. 섬은 아이처럼 섬 1 을 눌러 들어간다. 무엇이 찍혔는지 돌려준다. */
async function enter(page: any, scene: string, onReady?: () => void): Promise<string> {
  if (scene === 'island') {
    await go(page, 'island')
    const island1 = page.locator('.pm-island[data-island-no="1"][data-ready=true]')
    await island1.first().waitFor({ timeout: 15000 })
    await island1.first().click()
    await page.locator('[data-map-view=island][data-island-no="1"]').waitFor({ timeout: 15000 })
  } else {
    await go(page, scene)
    await page.locator(`.kids-root[data-fixture-scene="${scene}"]`).waitFor({ timeout: 15000 })
  }
  await page.locator('[data-art-scene], .kids-root *').first().waitFor({ timeout: 15000 }).catch(() => undefined)
  onReady?.()
  await wait(600)
  // 활동 화면은 시작 안내(초대)가 먼저 뜬다 — 아이처럼 시작을 눌러 실제 듣고 고르기 장면을 찍는다
  if (scene.startsWith('player') || scene === 'book') {
    const start = page.locator('button[aria-label="안내 듣고 활동 시작"]')
    if (await start.count()) { await start.first().click(); await wait(1800) }
  }
  return page.evaluate(() => {
    const s = document.querySelector('[data-art-scene]')
    const canvas = document.querySelector('canvas') ? ' · canvas' : ''
    return s ? `${s.getAttribute('data-art-scene')} art=${s.getAttribute('data-art-on')}${canvas}` : `no art scene${canvas}`
  })
}

/** 화면 가운데 근처 그림을 몇 번 누른다(누름 반응·입자를 보이게) — 이동하는 단추는 누르지 않는다 */
async function pokes(page: any, n: number, gapMs: number) {
  const pts = [[0.3, 0.55], [0.62, 0.42], [0.48, 0.7], [0.78, 0.6], [0.2, 0.35]]
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i % pts.length]
    await page.mouse.move(VIEW.width * x, VIEW.height * y, { steps: 8 })
    const hit = await page.evaluate(([px, py]: number[]) => { const el = document.elementFromPoint(px, py); return !el || !el.closest('a[href], button[type=submit], [data-destination]') }, [VIEW.width * x, VIEW.height * y])
    if (hit) await page.mouse.click(VIEW.width * x, VIEW.height * y)
    await wait(gapMs)
  }
}

/** 고르기: 틀린 보기 → 정답 순서로 눌러 틀림·맞음 연기가 둘 다 영상에 남게(3차 §5). 고정 화면이 정답·오답 뜻을 data-fixture-* 로 알려 준다 */
async function wrongThenRight(page: any, gapMs: number): Promise<string> {
  const { answer, wrong } = await page.evaluate(() => { const k = document.querySelector('.kids-root'); return { answer: k?.getAttribute('data-fixture-answer') ?? '', wrong: k?.getAttribute('data-fixture-wrong') ?? '' } })
  const done: string[] = []
  for (const [kind, label] of [['틀림', wrong], ['맞음', answer]] as const) {
    if (!label) { done.push(`${kind} 보기 없음`); continue }
    const card = page.locator(`[data-choice-state][aria-label="${label}"]`).first()
    // 조용히 넘기지 않는다 — 누르지 못했으면 영상 목록에 그대로 남긴다(r2: 틀림 장면이 영상에 없었다)
    const ok = await card.click({ timeout: 4000 }).then(() => true, () => false)
    const state = ok ? await card.getAttribute('data-choice-state').catch(() => null) : null
    done.push(`${kind} ${ok ? `누름→${state}` : '누르지 못함'}`)
    await wait(gapMs)
  }
  return done.join(' · ')
}

// 1) 화면마다 20초
const SCREENS: { name: string; scene: string }[] = [
  { name: 'home', scene: 'home' },
  { name: 'sea-layer', scene: 'motion-sea' },
  { name: 'map', scene: 'map' },
  { name: 'island', scene: 'island' },
  { name: 'choose', scene: 'player' },
  // 다른 낱말의 맞힘(r3 모션 채점) — 낱말 연기가 있고 맞히면 꽃이 피는 낱말
  { name: 'choose-2', scene: 'player2' },
  { name: 'complete', scene: 'complete' },
  { name: 'book', scene: 'book' },
]
for (const s of SCREENS) {
  const r = await recorder(s.name, false)
  const t0 = Date.now()
  const what = await enter(r.page, s.scene, r.ready).catch((e: Error) => `ERROR ${e.message.split('\n')[0]}`)
  // 고르기는 안내 소리(약 9초) 동안 보기를 누를 수 없다 — 그 뒤에 누른다(보기는 듣는 동안에도 무대에 서 있다)
  await wait(s.scene.startsWith('player') ? 10500 : 8000)
  let acted = ''
  if (s.scene.startsWith('player')) {
    // 고르기: 틀린 보기 → 정답 순서로 눌러 틀림(핍 갸웃)·맞음(환호) 연기가 영상에 남게
    acted = await wrongThenRight(r.page, 3200)
  } else await pokes(r.page, 4, 1500)
  await wait(Math.max(0, 20000 - (Date.now() - t0)))
  await r.finish()
  log.push(`| ${s.name}.webm | ${s.scene} | ${what}${acted ? ` · ${acted}` : ''} | 20s |`)
}

// 1b) 섬 열림(새로 열린 섬이 있을 때 바다 지도에서 한 번 — 구름 걷힘 → 햇빛 → 섬이 솟으며 인사, 5초 이하). 본 섬 수를 0 으로 두고 들어간다
{
  const r = await recorder('island-open', false)
  await r.page.addInitScript(() => { try { window.localStorage.setItem('everyen-play-sea-seen-ready', '0') } catch { /* 없음 */ } })
  const what = await enter(r.page, 'map', r.ready).catch((e: Error) => `ERROR ${e.message.split('\n')[0]}`)
  await wait(9000)
  await r.finish()
  log.push(`| island-open.webm | map(새로 열린 섬) | ${what} | 약 10s |`)
}

// 1c) 섬 1 꽃 피기·깃발 꽂기 — 새로 마친 자리 둘(기기 기억에 앞 다섯만 본 것으로 둔다)
{
  const r = await recorder('island-bloom', false)
  await r.page.addInitScript(() => { try { window.localStorage.setItem('everyen-play-island1-seen-done', JSON.stringify(['m0', 'm1', 'm2', 'm3', 'm4'])) } catch { /* 없음 */ } })
  const what = await enter(r.page, 'motion-island', r.ready).catch((e: Error) => `ERROR ${e.message.split('\n')[0]}`)
  const fresh = await r.page.evaluate(() => document.querySelectorAll('.gm-node-spot[data-fresh]').length).catch(() => -1)
  await wait(7000)
  await r.finish()
  log.push(`| island-bloom.webm | motion-island(새로 마친 자리 ${fresh}) | ${what} | 약 8s |`)
}

// 2) 흐름 한 편 + 3) 움직임 줄이기로 같은 흐름
for (const reduced of [false, true]) {
  const name = reduced ? 'flow-reduced' : 'flow'
  const r = await recorder(name, reduced)
  const steps: string[] = []
  for (const scene of ['home', 'map', 'island', 'player', 'complete']) {
    const what = await enter(r.page, scene, r.ready).catch((e: Error) => `ERROR ${e.message.split('\n')[0]}`)
    steps.push(`${scene}(${what})`)
    await wait(2500)
    if (scene === 'player') {
      await wrongThenRight(r.page, 1600)
    } else await pokes(r.page, 2, 900)
    await wait(scene === 'complete' ? 3500 : 1200)
  }
  await r.finish()
  log.push(`| ${name}.webm | ${reduced ? '움직임 줄이기' : '보통'} | ${steps.join(' → ')} | — |`)
}

await browser.close()
const md = ['# 모션 동영상', '', `- ${new Date().toISOString()} · 1194×834 · headless chromium(ANGLE D3D11) · 고정 화면(DB·로그인 없음)`, '', '| 파일 | 화면 | 찍힌 것(그림 스위치 상태) | 길이 |', '| --- | --- | --- | --- |', ...log, ''].join('\n')
writeFileSync(path.join(OUT, 'videos.md'), md)
console.log(md)
