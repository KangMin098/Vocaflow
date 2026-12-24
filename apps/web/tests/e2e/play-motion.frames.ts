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
// 그림·소리 주소를 빌릴 서버(기본 개발 서버 3100 · PLAY_MOTION_BASE 로 바꾼다 — 다른 세션이 3100 을 쓸 때)
const BASE = process.env.PLAY_MOTION_BASE ?? 'http://localhost:3100'
// --ref <커밋>: 종이 공예 화면 소스(components/kids/papercut)만 그 커밋 것으로 읽는다 — 고치기 전·후를 같은 잣대로
const argv = process.argv.slice(2)
const ref = argv.includes('--ref') ? argv[argv.indexOf('--ref') + 1] : null
// --only dive,start,complete,cold,camera: 그 구간만(빠른 되풀이 · 결과는 같은 frames.md 에 그 줄만)
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1]!.split(',') : null
const want = (seg: string) => !only || only.includes(seg)
// --out <dir>: 결과 폴더(measure.ts 가 매번 새로 재어 싣는다 — r9)
const OUT = argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]!) : path.join(root, 'output/play-papercut/motion/frames', ref ? `ref-${ref}` : 'now')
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

// r14: 진단 스크립트 방식 — 모드마다 브라우저 하나를 띄우고 구간마다 새 맥락(newContext)만 연다. 구간마다 브라우저를 새로 띄우면
//   첫 브라우저가 가끔 멈췄다(r13: goto·reload·waitFor 시간 초과, 페이지 오류 없음 · headed 5회 중 4회). 진단 스크립트(같은 브라우저 · 새 맥락)는 12/12 열렸다.
const shared: Record<string, any> = {}
async function open(headless: boolean) {
  const key = headless ? 'headless' : 'headed'
  // r13: 실제 창(headed)이 다른 창 뒤로 가려지면 크롬이 숨은 창으로 보고 rAF·타이머를 늦춰 섬 준비가 20초 안에 끝나지 않았다 — 가림·배경 늦춤을 끈다
  const keepAwake = headless ? [] : ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling']
  shared[key] ??= await chromium.launch({ headless, args: [...keepAwake, '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', `--window-size=${VIEW.width + 16},${VIEW.height + 140}`] })
  const ctx = await shared[key].newContext({ viewport: VIEW })
  await ctx.route((url: URL) => /[.](wav|mp3|m4a|ogg)$/.test(url.pathname), (route: any) => {
    const file = path.join(web, 'public', decodeURIComponent(new URL(route.request().url()).pathname))
    if (!existsSync(file)) return route.fulfill({ status: 404, body: '' })
    return route.fulfill({ status: 200, contentType: AUDIO_TYPES[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e: any) => console.log('페이지 오류', String(e).slice(0, 300)))
  page.on('crash', () => console.log('페이지 멈춤(crash)'))
  await page.route(`${BASE}/__motion*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
  // 부르는 쪽의 browser.close() 는 이 맥락만 닫는다(브라우저는 모드가 끝날 때 closeShared)
  return { browser: { close: () => ctx.close() }, page }
}
async function closeShared() { for (const k of Object.keys(shared)) { await shared[k].close().catch(() => undefined); delete shared[k] } }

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

/**
 * 나팔새 이어 옮기기 판정(r8) — 첫 자리에서 끝 자리까지 거리 D, 프레임 사이 가장 큰 걸음 S, 끝 자리까지 거리가 앞 프레임보다 10px 넘게 늘어난 횟수(되돌아감).
 * S ≤ 0.5·D(한 번에 절반 넘게 뛰지 않음) · 되돌아감 0 · 높이 변화가 처음·끝 높이 범위 밖 15% 를 넘지 않음(커진 채 날기 없음)이면 PASS. 움직임이 없으면(D < 8) 해당 없음.
 */
function birdVerdict(track: { x: number; y: number; h: number }[]): string {
  if (track.length < 3) return '새 기록 없음'
  const a = track[0]!, z = track[track.length - 1]!
  const dist = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y)
  const D = dist(a, z)
  if (D < 8) return `새 이동 없음(${Math.round(D)}px)`
  let S = 0, back = 0
  for (let i = 1; i < track.length; i++) {
    S = Math.max(S, dist(track[i]!, track[i - 1]!))
    if (dist(track[i]!, z) > dist(track[i - 1]!, z) + 10) back++
  }
  const lo = Math.min(a.h, z.h), hi = Math.max(a.h, z.h)
  const over = Math.max(...track.map(p => p.h)) > hi * 1.15 || Math.min(...track.map(p => p.h)) < lo * 0.85
  const ok = S <= D * 0.5 && back === 0 && !over
  return `새 거리 ${Math.round(D)}px · 최대 한 걸음 ${Math.round(S)}px(${(S / D).toFixed(2)}) · 되돌아감 ${back} · 높이 ${Math.round(a.h)}→${Math.round(z.h)} 범위 밖 ${over ? '있음' : '없음'} → 새 ${ok ? 'PASS' : 'FAIL'}`
}

// r11: 바쁜 PC 에서 섬 준비가 20초를 넘기면 도구가 통째로 죽어 앞 회차 결과까지 잃었다 — 한 회는 세 번까지 다시 열고, 그래도 안 되면 실패 행을 남긴다(PASS 가 아니다)
async function tries(label: string, run: () => Promise<void>): Promise<void> {
  for (let n = 1; ; n++) {
    try { await run(); return } catch (e) {
      if (n >= 3) { rows.push({ mode: label.split(' ')[0]!, seg: 'failed', dir: '', note: `${label} — 3번 열어 모두 실패: ${String((e as Error)?.message ?? e).split('\n')[0]}` }); return }
    }
  }
}

// r13: 섬 1 준비 기다리기 — 20초 안에 서지 않으면 한 번 다시 읽고 25초 더 기다린다(바쁜 PC 에서 가끔 처음 읽기가 서지 않았다 · 다시 읽은 수는 결과에 남긴다)
let readyReloads = 0
async function readyIsland(page: any) {
  const loc = page.locator('.pm-island[data-island-no="1"][data-ready=true]').first()
  try { await loc.waitFor({ timeout: 20000 }) } catch {
    readyReloads++
    await page.reload({ waitUntil: 'domcontentloaded' })
    await loc.waitFor({ timeout: 25000 })
  }
  return loc
}

const rows: { mode: string; seg: string; dir: string; box?: number[]; note?: string; spots?: number[][]; pip?: number[]; changed?: boolean; slow?: boolean; shownAt?: number }[] = []
for (const mode of ['headless', 'headed'] as const) {
  if (want('dive')) {
  const { browser, page } = await open(mode === 'headless')
  // 1) 바다→섬
  await page.goto(`${BASE}/__motion?play_art=default&play_gameart=on#map`, { waitUntil: 'domcontentloaded' })
  const island1 = await readyIsland(page)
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
  }
  // 5) 활동 시작 전환 — 고르기 두 화면(시작 화면을 2.5초 둔 뒤 누른다)
  if (want('start')) for (const scene of ['player', 'player2']) {
    const { browser: b3, page: p3 } = await open(mode === 'headless')
    await p3.goto(`${BASE}/__motion?play_art=default&play_gameart=on#map`, { waitUntil: 'domcontentloaded' })
    await readyIsland(p3)
    await p3.evaluate((s: string) => (window as any).__fixtureScene?.(s), scene)
    const go = p3.locator('button[aria-label="안내 듣고 활동 시작"]').first()
    await go.waitFor({ timeout: 20000 })
    await p3.waitForTimeout(2500)
    const header = await p3.locator('.kids-course-header .pc-trail').first().boundingBox().catch(() => null)
    // r7: 핍 사라짐은 화면 전체 분홍이 아니라 핍 상자(누르기 전 핍 ∪ 다 선 뒤 핍) 안 분홍으로 잰다 — 화면 분홍의 53~62%가 하트 띠·하늘이었다(r6 모션 채점)
    const pipBox = () => p3.evaluate(() => {
      let best: number[] | null = null
      let area = 0
      for (const el of document.querySelectorAll('[data-papercut-art="PipFigure"]')) {
        const r = el.getBoundingClientRect()
        if (r.width * r.height > area && r.width > 8 && getComputedStyle(el).visibility !== 'hidden') { area = r.width * r.height; best = [r.x, r.y, r.width, r.height] }
      }
      return best
    })
    const before = await pipBox()
    const startDir = path.join(OUT, mode, `start-${scene}`)
    // r8 나팔새 이어 옮기기: 프레임마다 보이는 새(붙잡은 장면이 있으면 그 새, 없으면 새 장면의 새) 가운데·높이를 rAF 로 적는다
    const birdP = p3.evaluate(() => new Promise<{ t: number; x: number; y: number; h: number; held: boolean }[]>(resolve => {
      const out: { t: number; x: number; y: number; h: number; held: boolean }[] = []
      const end = performance.now() + 2600
      // 읽기는 그 프레임 rAF 들이 다 돈 뒤(작업 하나 뒤) — 같은 프레임의 옮김 시계 보정(stallSafe)보다 먼저 읽으면 그려지지 않은 자리를 적는다
      const read = () => {
        const birds = [...document.querySelectorAll('[data-papercut-art="HornBird"]')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 8 && getComputedStyle(e).visibility !== 'hidden' })
        const heldB = birds.filter(e => e.closest('[data-pc-held]'))
        const live = birds.filter(e => !e.closest('[data-pc-held]'))
        const pick = (list: Element[]) => list.map(e => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]
        const r = heldB.length ? pick(heldB) : pick(live)
        if (r) out.push({ t: performance.now(), x: r.left + r.width / 2, y: r.bottom, h: r.height, held: heldB.length > 0 })
        if (performance.now() < end) requestAnimationFrame(loop); else resolve(out)
      }
      const loop = () => { setTimeout(read, 0) }
      requestAnimationFrame(loop)
    }))
    await screencast(p3, startDir, 2700, async () => { await go.click() })
    const birdTrack = await birdP
    writeFileSync(path.join(startDir, 'bird.json'), JSON.stringify(birdTrack))
    const after = await pipBox()
    const union = before && after
      ? [Math.min(before[0], after[0]), Math.min(before[1], after[1]), Math.max(before[0] + before[2], after[0] + after[2]) - Math.min(before[0], after[0]), Math.max(before[1] + before[3], after[1] + after[3]) - Math.min(before[1], after[1])]
      : (before ?? after)
    const hold = await p3.evaluate(() => (window as any).__pcHold ?? null)
    rows.push({ mode, seg: 'start', dir: startDir, box: header ? [header.x, header.y, header.width, header.height] : undefined, pip: union ?? undefined, note: `${scene} · 붙잡기 ${hold ? `${hold.held}회·마지막 ${hold.lastMs}ms · 새 옮김 ${hold.birdFlips ?? 0}회` : '—'} · ${birdVerdict(birdTrack)}` })
    await b3.close()
  }
  // 5b) 하루 마침 들어가기(r7) — 고르기 화면에서 마침 화면으로 바꿀 때 큰 핍이 작은 핍 자리로 옮겨 가는가(r6 그림 채점: 3프레임 크기 뜀)
  // r9: 실제 창(headed)은 3회(r8 모션 채점 — 래스터 멈춤은 3회 중 2회 나왔다)
  // r10: 끝에 「느린 그림」 한 회 더 — 지도가 선 뒤부터 마침 바탕 그림(home1-far·mid·front) 응답을 3초 늦춘다(고르기의 미리 받기도 늦는다 · r9 채점 2/2 뜀)
  // r11: 실제 창은 보통 3회 + 느린 그림 3회(headless 는 1+1) · r13: 5회씩
  const normalReps = mode === 'headed' ? 5 : 1
  const completeReps = normalReps * 2
  if (want('complete')) for (let rep = 0; rep < completeReps; rep++) await tries(`${mode} 하루 마침 들어가기 ${rep + 1}회`, async () => {
    const slow = rep >= normalReps
    const { browser: b5, page: p5 } = await open(mode === 'headless')
    try {
    await p5.goto(`${BASE}/__motion?play_art=default&play_gameart=on#map`, { waitUntil: 'domcontentloaded' }) // r10: load 는 미리 받기 그림까지 기다려 바쁜 PC 에서 30초를 넘겼다 — 다음 줄이 섬 준비를 기다린다
    await readyIsland(p5)
    if (slow) await p5.route((u: URL) => /home1-(far|mid|front)/.test(u.pathname), async (route: any) => { await new Promise(r => setTimeout(r, 3000)); await route.continue().catch(() => undefined) })
    await p5.evaluate(() => (window as any).__fixtureScene?.('player'))
    const go5 = p5.locator('button[aria-label="안내 듣고 활동 시작"]').first()
    await go5.waitFor({ timeout: 20000 })
    await go5.click()
    await p5.waitForTimeout(2500)
    const box5 = () => p5.evaluate(() => {
      let best: number[] | null = null
      let area = 0
      for (const el of document.querySelectorAll('[data-papercut-art="PipFigure"]')) {
        const r = el.getBoundingClientRect()
        if (r.width * r.height > area && r.width > 8 && getComputedStyle(el).visibility !== 'hidden') { area = r.width * r.height; best = [r.x, r.y, r.width, r.height] }
      }
      return best
    })
    const before5 = await box5()
    const dir5 = path.join(OUT, mode, slow ? `complete-enter-slow${rep - normalReps ? `-${rep - normalReps + 1}` : ''}` : rep ? `complete-enter-${rep + 1}` : 'complete-enter')
    // r9: 창 3초(r8 모션 채점 — 1.6초 창 안에 마침 화면이 아예 오지 않아도 PASS 를 냈다). 마침 화면이 서고 붙잡기가 걷힌 때를 쪽에서 잰다.
    const released0 = await p5.evaluate(() => (window as any).__pcHold?.released ?? 0)
    await p5.evaluate(() => {
      const w = window as any
      w.__cEnter = { asked: performance.now(), shown: 0 }
      new MutationObserver(() => { if (!w.__cEnter.shown && document.querySelector('[data-art-scene="complete"]') && !document.querySelector('[data-pc-held="true"]')) w.__cEnter.shown = performance.now() })
        .observe(document.body, { subtree: true, childList: true, attributes: true })
      // r13 — 옮김 시계 기록(r11 독립 채점 다음 걸음 1): rAF 마다 붙잡기 통계와 스크립트 옮김(WAAPI · CSS 움직임 제외)의 시계·상태를 적는다.
      // 화면 프레임이 멈춘 사이 시계가 흘렀는지를 frames.py 가 프레임 시각과 맞대어 본다.
      w.__clk = { origin: performance.timeOrigin, log: [] as unknown[] }
      const end = performance.now() + 3600
      const loop = (t: number) => {
        const h = w.__pcHold
        const anims = document.getAnimations().filter(a => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition))
          .map(a => [a.playState, typeof a.currentTime === 'number' ? Math.round(a.currentTime) : null, Number(a.effect?.getTiming().duration) || 0])
        w.__clk.log.push([Math.round(t * 10) / 10, h?.fresh ?? 0, h?.regated ?? 0, h?.dropped ?? 0, h?.released ?? 0, anims])
        if (t < end) requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
    })
    await screencast(p5, dir5, 3000, async () => { await p5.evaluate(() => (window as any).__fixtureScene?.('complete')) })
    const enter5 = await p5.evaluate(() => { const c = (window as any).__cEnter; return { changed: !!document.querySelector('[data-art-scene="complete"]'), shownMs: c?.shown ? Math.round(c.shown - c.asked) : null, released: (window as any).__pcHold?.released ?? 0 } })
    const after5 = await box5()
    const union5 = before5 && after5
      ? [Math.min(before5[0], after5[0]), Math.min(before5[1], after5[1]), Math.max(before5[0] + before5[2], after5[0] + after5[2]) - Math.min(before5[0], after5[0]), Math.max(before5[1] + before5[3], after5[1] + after5[3]) - Math.min(before5[1], after5[1])]
      : (before5 ?? after5)
    const hold5 = await p5.evaluate(() => (window as any).__pcHold ?? null)
    const clk = await p5.evaluate(() => { const w = window as any; return { origin: w.__clk?.origin ?? 0, shown: w.__cEnter?.shown ?? 0, log: w.__clk?.log ?? [] } })
    writeFileSync(path.join(dir5, 'clock.json'), JSON.stringify(clk))
    // 새 장면이 처음 선(붙잡기가 걷힌) 때 — 화면 프레임 시각(초 · 기원 시각 기준)과 같은 축
    const shownAt = clk.shown ? (clk.origin + clk.shown) / 1000 : undefined
      rows.push({ mode, seg: 'complete-enter', slow, dir: dir5, shownAt, pip: union5 ?? undefined, changed: enter5.changed && enter5.released > released0, note: `${slow ? '느린 그림(바탕 3초 늦게) · ' : ''}핍 높이 ${before5 ? Math.round(before5[3]) : '?'}→${after5 ? Math.round(after5[3]) : '?'}px · 옮김 ${hold5?.flips ?? 0}회 · 상한 떨어짐 ${hold5?.dropped ?? 0}회 · 늦은 그림 ${hold5?.lateIn ?? 0}장(되감기 ${hold5?.regated ?? 0}) · 막 도착한 그림 기다림(fresh) ${hold5?.fresh ?? 0}회 · 마침 화면 ${enter5.changed ? `섬(붙잡기 걷힘 ${enter5.shownMs ?? '?'}ms)` : '안 옴'}` })
    } finally { await b5.close().catch(() => undefined) }
  })
  // 6) 차가운 길 바다→섬 — 홈에서 바다로 고정 화면을 바꾼 직후(데우기 전) 섬 1 누름
  // r11: 실제 창은 3회(headless 1회) · r13: 5회
  if (want('cold')) for (let rep = 0; rep < (mode === 'headed' ? 5 : 1); rep++) await tries(`${mode} 차가운 길 ${rep + 1}회`, async () => {
    const { browser: b4, page: p4 } = await open(mode === 'headless')
    try {
    await p4.goto(`${BASE}/__motion?play_art=default&play_gameart=on#home`, { waitUntil: 'domcontentloaded' })
    await p4.waitForTimeout(3000)
    await p4.evaluate(() => (window as any).__fixtureScene?.('island'))
    const isl = p4.locator('.pm-island[data-island-no="1"][data-ready=true]').first()
    await isl.waitFor({ timeout: 20000 })
    const warm = await p4.evaluate(() => !!document.querySelector('[data-map-view="island-warm"]'))
    const ib = await isl.boundingBox()
    const coldDir = path.join(OUT, mode, rep ? `cold-dive-${rep + 1}` : 'cold-dive')
    // r7: 창 3.5초(누름 → 섬 다 섬까지 2~3초 걸렸다 · r6 모션 채점) · 누름부터 당기기 시작·섬 안 화면까지 걸린 시간을 쪽에서 잰다
    await p4.evaluate(() => {
      const w = window as any
      w.__cold = { tap: 0, zoom: 0, inside: 0 }
      new MutationObserver(() => {
        const t = performance.now()
        if (!w.__cold.zoom && document.querySelector('.pm-inside.gm-zoom-in')) w.__cold.zoom = t
        if (!w.__cold.inside && document.querySelector('[data-map-view="island"]')) w.__cold.inside = t
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'data-map-view'] })
      document.addEventListener('pointerdown', () => { if (!w.__cold.tap) w.__cold.tap = performance.now() }, { capture: true })
    })
    await screencast(p4, coldDir, 3500, async () => { await p4.mouse.click(ib.x + ib.width / 2, ib.y + ib.height / 2) })
    const c = await p4.evaluate(() => (window as any).__cold)
    const ms = (t: number) => (t && c.tap ? `${Math.round(t - c.tap)}ms` : '—')
    rows.push({ mode, seg: 'cold-dive', dir: coldDir, note: `누를 때 섬 화면 데워짐 ${warm} · 누름→당기기 시작 ${ms(c.zoom)} · 누름→섬 안 화면 ${ms(c.inside)}` })
    } finally { await b4.close().catch(() => undefined) }
  })
  // 3) 섬 카메라: 새로 마친 자리 5개로 꽃 피기(카메라 당김·돌아옴)를 일으킨다
  if (want('camera')) {
    const { browser: b2, page: p2 } = await open(mode === 'headless')
    await p2.addInitScript(() => { try { window.localStorage.setItem('everyen-play-island1-seen-done', JSON.stringify(['m0', 'm1', 'm2', 'm3', 'm4'])) } catch { /* 없음 */ } })
    const camDir = path.join(OUT, mode, 'island-camera')
    await p2.goto(`${BASE}/__motion?play_art=default&play_gameart=on#motion-island`, { waitUntil: 'domcontentloaded' })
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
  await closeShared()
}

console.log(`섬 준비 다시 읽기 ${readyReloads}회`)
writeFileSync(path.join(OUT, 'ready-reloads.json'), JSON.stringify({ readyReloads }))
writeFileSync(path.join(OUT, 'rows.json'), JSON.stringify(rows, null, 1))
const py = spawnSync('python', [path.join(import.meta.dirname, 'play-motion.frames.py'), path.join(OUT, 'rows.json'), path.join(OUT, 'frames.md')], { encoding: 'utf8' })
process.stdout.write(py.stdout ?? '')
process.stderr.write(py.stderr ?? '')
