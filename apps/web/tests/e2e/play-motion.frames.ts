// apps/web/tests/e2e/play-motion.frames.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 측정 전용 스크립트: Playwright·CDP 원시 객체를 그대로 다룬다 */
// 두 결함(r3 모션 채점)이 녹화에서만 나는지 실제 크롬 창에서도 나는지 가른다 — 같은 고정 화면을 두 방식으로 연다.
//   headless : 녹화·측정에 쓰던 방식(화면 없는 크롬)
//   headed   : 실제 크롬 창(화면에 뜨는 창 · GPU 합성)
// 프레임은 CDP Page.startScreencast(합성기가 실제로 내보낸 프레임)로 받는다 — 동영상 인코딩을 거치지 않는다.
//   1) 바다→섬 당기기: 섬 1 을 누른 때부터 1.6초 — 크림 빈 프레임(거의 한 색) · 넓은 바다로 되돌아감(앞 프레임보다 크게 바뀌었다가 되돌아감)
//   2) 고르기 핍 말하기: 안내 소리 동안 8초 — 핍 자리의 분홍(핍 몸) 비율이 중앙값의 40% 아래로 떨어진 프레임 = 핍 사라짐 · 밝기 뜀
// 판정 숫자는 scripts 아래 python 이 계산한다(프레임 jpg 를 읽어 픽셀을 센다).
// 실행: cd apps/web && node tests/e2e/play-motion.frames.ts [--ref <커밋>]   (개발 서버 3100 주소만 빌린다 · DB·로그인 없음)
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const BASE = 'http://localhost:3100'
// --ref <커밋>: 종이 공예 화면 소스(components/kids/papercut)만 그 커밋 것으로 읽는다 — 고치기 전·후를 같은 잣대로
const argv = process.argv.slice(2)
const ref = argv.includes('--ref') ? argv[argv.indexOf('--ref') + 1] : null
const OUT = path.join(root, 'output/play-papercut/motion/frames', ref ? `ref-${ref}` : 'now')
const fromRef = ref ? [{
  name: 'papercut-at-ref',
  setup(b: any) {
    b.onLoad({ filter: /components[\\/]kids[\\/]papercut[\\/].*[.](tsx?|css)$/ }, (args: any) => {
      const rel = path.relative(root, args.path).split(path.sep).join('/')
      const got = spawnSync('git', ['-C', root, 'show', `${ref}:${rel}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      if (got.status !== 0) return undefined
      const ext = path.extname(args.path).slice(1)
      return { contents: got.stdout, resolveDir: path.dirname(args.path), loader: ext === 'css' ? 'css' : ext }
    })
  },
}] : []
const VIEW = { width: 1194, height: 834 }

const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(n => [`@/app/kids/_data/${n}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-papercut-entry.tsx')], outfile: 'p.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, plugins: fromRef, logLevel: 'silent' })
const kidsCss = ['kids.css', 'kids-tablet.css', 'play-motion.css'].map(n => path.join(web, 'src/components/kids', n)).filter(existsSync).map(f => readFileSync(f, 'utf8')).join('\n')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const AUDIO_TYPES: Record<string, string> = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' }

async function open(headless: boolean) {
  const browser = await chromium.launch({ headless, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', `--window-size=${VIEW.width + 16},${VIEW.height + 140}`] })
  const ctx = await browser.newContext({ viewport: VIEW })
  await ctx.route((url: URL) => /[.](wav|mp3|m4a|ogg)$/.test(url.pathname), (route: any) => {
    const file = path.join(web, 'public', decodeURIComponent(new URL(route.request().url()).pathname))
    if (!existsSync(file)) return route.fulfill({ status: 404, body: '' })
    return route.fulfill({ status: 200, contentType: AUDIO_TYPES[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
  })
  const page = await ctx.newPage()
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  return { browser, page }
}

/** fn 을 하는 동안 합성기 프레임을 받아 dir 에 jpg 로 둔다. 프레임 시각(초)을 돌려준다 */
async function screencast(page: any, dir: string, ms: number, fn: () => Promise<void>) {
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  const cdp = await page.context().newCDPSession(page)
  const times: number[] = []
  cdp.on('Page.screencastFrame', async (f: any) => {
    const i = times.length
    times.push(f.metadata.timestamp)
    writeFileSync(path.join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(f.data, 'base64'))
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined)
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: VIEW.width, maxHeight: VIEW.height, everyNthFrame: 1 })
  await new Promise(r => setTimeout(r, 120))
  const t0 = Date.now()
  await fn()
  await new Promise(r => setTimeout(r, Math.max(0, ms - (Date.now() - t0))))
  await cdp.send('Page.stopScreencast')
  await cdp.detach().catch(() => undefined)
  writeFileSync(path.join(dir, 'times.json'), JSON.stringify(times))
  return times
}

const rows: { mode: string; seg: string; dir: string; box?: number[] }[] = []
for (const mode of ['headless', 'headed'] as const) {
  const { browser, page } = await open(mode === 'headless')
  // 1) 바다→섬
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#map`)
  const island1 = page.locator('.pm-island[data-island-no="1"][data-ready=true]').first()
  await island1.waitFor({ timeout: 20000 })
  await page.waitForTimeout(2500)
  const box = await island1.boundingBox()
  const diveDir = path.join(OUT, mode, 'dive')
  await screencast(page, diveDir, 1600, async () => { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2) })
  rows.push({ mode, seg: 'dive', dir: diveDir })
  // 2) 고르기 핍 말하기(안내 소리 동안)
  await page.evaluate(() => (window as any).__fixtureScene?.('player'))
  await page.waitForTimeout(1500)
  const start = page.locator('button[aria-label="안내 듣고 활동 시작"]')
  if (await start.count()) await start.first().click()
  await page.locator('.pc-choice-pip').first().waitFor({ timeout: 20000 })
  await page.waitForTimeout(900)
  const pipBox = await page.locator('.pc-choice-pip svg').first().boundingBox()
  const talkDir = path.join(OUT, mode, 'pip-talk')
  await screencast(page, talkDir, 8000, async () => undefined)
  const talking = await page.evaluate(() => document.querySelector('.pc-choice-pip [data-pip-pose]')?.getAttribute('data-pip-pose') ?? null)
  rows.push({ mode, seg: 'pip-talk', dir: talkDir, box: pipBox ? [pipBox.x, pipBox.y, pipBox.width, pipBox.height] : undefined })
  console.log(mode, 'pose at end', talking)
  await browser.close()
}

writeFileSync(path.join(OUT, 'rows.json'), JSON.stringify(rows, null, 1))
const py = spawnSync('python', [path.join(import.meta.dirname, 'play-motion.frames.py'), path.join(OUT, 'rows.json'), path.join(OUT, 'frames.md')], { encoding: 'utf8' })
process.stdout.write(py.stdout ?? '')
process.stderr.write(py.stderr ?? '')
