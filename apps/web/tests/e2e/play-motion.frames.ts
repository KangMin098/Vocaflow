// apps/web/tests/e2e/play-motion.frames.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- 측정 전용 스크립트: Playwright·CDP 원시 객체를 그대로 다룬다 */
// 두 결함(r3 모션 채점)이 녹화에서만 나는지 실제 크롬 창에서도 나는지 가른다 — 같은 고정 화면을 두 방식으로 연다.
//   headless : 녹화·측정에 쓰던 방식(화면 없는 크롬)
//   headed   : 실제 크롬 창(화면에 뜨는 창 · GPU 합성)
// 프레임은 CDP Page.startScreencast(합성기가 실제로 내보낸 프레임)로 받는다 — 동영상 인코딩을 거치지 않는다.
//   1) 바다→섬 당기기: 섬 1 을 누른 때부터 1.6초 — 크림 빈 프레임(거의 한 색) · 넓은 바다로 되돌아감(앞 프레임보다 크게 바뀌었다가 되돌아감)
//   2) 고르기 핍 말하기: 안내 소리 동안 8초 — 핍 자리의 분홍(핍 몸) 비율이 중앙값의 40% 아래로 떨어진 프레임 = 핍 사라짐 · 밝기 뜀
//   3) 섬 카메라(r5 §2·§6): 섬 꽃 피기 7초 — 장면 층 카메라가 움직이는 동안 크림 빈 바탕 비율 · 깃발 줄이 섬 그림 밖(크림 위)에 있는 프레임
//   4) 고르기 틀림→맞음(r5 §3·§6): 자세가 바뀌는 순간(듣기·갸웃·환호)에 핍 사라짐 · 밝기 뜀
//   5) 활동 시작 전환(r6 §1 — r5 채점 「도구에 없는 구간」): 「안내 듣고 활동 시작」 누름부터 2초 · 고르기 두 화면 — 크림·한 색 프레임, 화면 안 핍(분홍) 사라짐, 위 하트 띠 가려짐
//   6) 차가운 길 바다→섬(r6 §1): 홈 → 바다 고정 화면 교체 직후(섬 화면을 데우기 전) 섬 1 누름 1.8초 — 다 그려진 섬(마지막 프레임)보다 크림이 넓은 프레임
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

const rows: { mode: string; seg: string; dir: string; box?: number[]; note?: string; spots?: number[][] }[] = []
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
  // 4) 고르기 틀림 → 맞음: 자세가 바뀌는 순간
  const { answer, wrong } = await page.evaluate(() => { const k = document.querySelector('.kids-root'); return { answer: k?.getAttribute('data-fixture-answer') ?? '', wrong: k?.getAttribute('data-fixture-wrong') ?? '' } })
  // 안내 소리와 처음 낱말이 끝나 보기가 열린 뒤에 누른다(measure 와 같이 시작부터 12초)
  await page.waitForTimeout(3500)
  const reactBox = await page.locator('.pc-choice-pip').first().boundingBox()
  const tapped: string[] = []
  const reactDir = path.join(OUT, mode, 'pip-react')
  const poses: string[] = []
  const posesP = page.evaluate(() => new Promise<string[]>(resolve => {
    const seen: string[] = []; const end = performance.now() + 5200
    const loop = () => { const p = document.querySelector('.pc-choice-pip [data-pip-state]')?.getAttribute('data-pip-state') ?? '—'; if (seen[seen.length - 1] !== p) seen.push(p); if (performance.now() < end) requestAnimationFrame(loop); else resolve(seen) }
    requestAnimationFrame(loop)
  }))
  await screencast(page, reactDir, 5000, async () => {
    for (const label of [wrong, answer]) {
      const card = page.locator(`[data-choice-state][aria-label="${label}"]`).first()
      const ok = label ? await card.click({ timeout: 4000 }).then(() => true, () => false) : false
      await page.waitForTimeout(150)
      tapped.push(ok ? (await card.getAttribute('data-choice-state').catch(() => null)) ?? '?' : '누르지 못함')
      await page.waitForTimeout(2050)
    }
  })
  poses.push(...await posesP)
  rows.push({ mode, seg: 'pip-react', dir: reactDir, box: reactBox ? [reactBox.x, reactBox.y, reactBox.width, reactBox.height] : undefined, note: `${poses.join('→')} · 누른 보기 ${tapped.join(', ')}` })
  await browser.close()
  // 5) 활동 시작 전환 — 고르기 두 화면(시작 화면을 2.5초 둔 뒤 누른다)
  for (const scene of ['player', 'player2']) {
    const { browser: b3, page: p3 } = await open(mode === 'headless')
    await p3.goto(`${BASE}/__motion?play_art=default&play_gameart=on#map`)
    await p3.locator('.pm-island[data-island-no="1"][data-ready=true]').first().waitFor({ timeout: 20000 })
    await p3.evaluate((s: string) => (window as any).__fixtureScene?.(s), scene)
    const go = p3.locator('button[aria-label="안내 듣고 활동 시작"]').first()
    await go.waitFor({ timeout: 20000 })
    await p3.waitForTimeout(2500)
    const header = await p3.locator('.kids-course-header .pc-trail').first().boundingBox().catch(() => null)
    const startDir = path.join(OUT, mode, `start-${scene}`)
    await screencast(p3, startDir, 2000, async () => { await go.click() })
    const hold = await p3.evaluate(() => (window as any).__pcHold ?? null)
    rows.push({ mode, seg: 'start', dir: startDir, box: header ? [header.x, header.y, header.width, header.height] : undefined, note: `${scene} · 붙잡기 ${hold ? `${hold.held}회·마지막 ${hold.lastMs}ms` : '—'}` })
    await b3.close()
  }
  // 6) 차가운 길 바다→섬 — 홈에서 바다로 고정 화면을 바꾼 직후(데우기 전) 섬 1 누름
  {
    const { browser: b4, page: p4 } = await open(mode === 'headless')
    await p4.goto(`${BASE}/__motion?play_art=default&play_gameart=on#home`)
    await p4.waitForTimeout(3000)
    await p4.evaluate(() => (window as any).__fixtureScene?.('island'))
    const isl = p4.locator('.pm-island[data-island-no="1"][data-ready=true]').first()
    await isl.waitFor({ timeout: 20000 })
    const warm = await p4.evaluate(() => !!document.querySelector('[data-map-view="island-warm"]'))
    const ib = await isl.boundingBox()
    const coldDir = path.join(OUT, mode, 'cold-dive')
    await screencast(p4, coldDir, 1800, async () => { await p4.mouse.click(ib.x + ib.width / 2, ib.y + ib.height / 2) })
    rows.push({ mode, seg: 'cold-dive', dir: coldDir, note: `누를 때 섬 화면 데워짐 ${warm}` })
    await b4.close()
  }
  // 3) 섬 카메라: 새로 마친 자리 5개로 꽃 피기(카메라 당김·돌아옴)를 일으킨다
  {
    const { browser: b2, page: p2 } = await open(mode === 'headless')
    await p2.addInitScript(() => { try { window.localStorage.setItem('everyen-play-island1-seen-done', JSON.stringify(['m0', 'm1', 'm2', 'm3', 'm4'])) } catch { /* 없음 */ } })
    const camDir = path.join(OUT, mode, 'island-camera')
    await p2.goto(`${BASE}/__motion?play_art=default&play_gameart=on#motion-island`)
    await p2.locator('[data-map-view="island"] .gm-cam').first().waitFor({ timeout: 20000 }).catch(() => undefined)
    // 깃발·자리 단추는 DOM 층(.gm-cam)이 장면 카메라 변수를 받는다 — 움직인 프레임 수를 같이 적는다(0 이면 카메라가 움직이지 않은 것)
    const camP = p2.evaluate(() => new Promise<{ moved: number; frames: number }>(resolve => {
      let moved = 0, frames = 0; let prev = ''; const end = performance.now() + 7000
      const loop = () => {
        const cam = document.querySelector<HTMLElement>('[data-map-view="island"] .gm-cam')
        if (cam) { frames++; const v = ['--gm-cam-s', '--gm-cam-x', '--gm-cam-y'].map(k => cam.style.getPropertyValue(k)).join(','); if (v !== prev) { moved++; prev = v } }
        if (performance.now() < end) requestAnimationFrame(loop); else resolve({ moved, frames })
      }
      requestAnimationFrame(loop)
    }))
    await screencast(p2, camDir, 7000, async () => undefined)
    const cam = await camP
    const spots = await p2.evaluate(() => [...document.querySelectorAll('[data-map-view="island"] .gm-node-spot')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height] }))
    rows.push({ mode, seg: 'island-camera', dir: camDir, spots, note: `DOM 층 카메라 값이 바뀐 프레임 ${cam.moved}/${cam.frames}` })
    await b2.close()
  }
}

writeFileSync(path.join(OUT, 'rows.json'), JSON.stringify(rows, null, 1))
const py = spawnSync('python', [path.join(import.meta.dirname, 'play-motion.frames.py'), path.join(OUT, 'rows.json'), path.join(OUT, 'frames.md')], { encoding: 'utf8' })
process.stdout.write(py.stdout ?? '')
process.stderr.write(py.stderr ?? '')
