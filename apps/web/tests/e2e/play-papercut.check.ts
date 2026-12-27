// apps/web/tests/e2e/play-papercut.check.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- CLI harness: Playwright/sharp are loaded via createRequire (untyped) and page.evaluate payloads are dynamic JSON. */
// 「펼치는 책 세상」(papercut) 자동 검사 + 캡처 — CLAUDE_CODE_PLAY_ART_DIRECTION_INSTRUCTION.md 「검사」 표.
//
// 실행(apps/web 에서, 개발 서버가 이미 떠 있어야 한다 — 이 스크립트는 서버를 켜거나 끄지 않는다):
//   node tests/e2e/play-papercut.check.ts                       # 검사 + 캡처 + 동영상
//   node tests/e2e/play-papercut.check.ts --skip-video --skip-taps
//   환경: PAPERCUT_BASE(기본 http://localhost:3100) · PAPERCUT_OUT(기본 <worktree>/output/play-papercut)
//
// 로그인(값은 출력·기록하지 않는다): KIDS_QA_ACCOUNT_FILE(JSON {email,password}) → KIDS_QA_EMAIL/KIDS_QA_PASSWORD →
//   개발 검수 계정 설정(dev-mode.json development_account_configurations: PAPERCUT_DEV_ACCOUNT_ENV 파일 · PAPERCUT_DEV_ACCOUNT_PREFIX 접두어).
// 아이 고르기: PAPERCUT_CHILD_STATE(기존 Playwright storageState 의 everyen-play-child 쿠키만 가져온다) → 없으면 보호자 문 → 프로필(PAPERCUT_CHILD_NAME 또는 첫 아이).
// 읽기 전용: 로그인·프로필 고르기(쿠키만 쓰는 서버 액션) 뒤에는 같은 출처의 GET 이 아닌 요청(서버 액션 · 분석 이벤트 · 사용 시간)을 모두 막는다.
//   그래서 코스 시작(beginCourse 기록)은 실패하고, 듣고 고르기의 보기 단계는 실제 경로로 닿지 못하면 「fixture」 로 표시한다.
// 결과: checks.json · checks.md · <screen>-<w>x<h>.png · compare-<screen>.png · compare3-<화면>.png(옛|1차|2차) · states/ · flow.webm
//   단계만: --only=home,map,activity,complete,activity-fixture,complete-fixture,map-fixture,states,sound · 1차 사진: PAPERCUT_ROUND1(기본 <OUT>/round1)
//
// 고정 화면만(로그인·실제 경로 없음 — 개발 서버는 미디어 GET 용으로만 필요):
//   node tests/e2e/play-papercut.check.ts --fixtures-only --gameart on    → <OUT>/gameart-on/
//   node tests/e2e/play-papercut.check.ts --fixtures-only --gameart off   → <OUT>/gameart-off/
//   일곱 화면: home · map · island · activity(player) · complete · book · tree(<screen>-fixture). 상태 캡처·소리·세로·동영상은 실제 경로라 건너뛴다.
//   --gameart on|off(기본 on): 고정 화면 주소에 &play_gameart=<v> 를 붙인다. 이 플래그(또는 --fixtures-only)가 있으면 결과는 <OUT>/gameart-<v>/,
//   두 실행이 모두 끝나 있으면 <OUT>/compare-gameart-<화면>.png(왼쪽 on | 오른쪽 off)를 만든다.
// 원화 일치(art consistency): 화면의 래스터(svg.pc-art-raster[data-raster] · img[data-game-layer])가 GAME_ASSETS 에 있고
//   art-src/game/ledger.json 에서 verdict "pass" 인지, 아직 임시 SVG 인 자리(svg.pc-art[data-papercut-art]:not(.pc-art-raster))는 몇인지.
import { createRequire } from 'node:module'
import { parseEnv } from 'node:util'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, rmSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const sharp = requireWeb('sharp')

const BASE = process.env.PAPERCUT_BASE ?? 'http://localhost:3100'
const argv = process.argv.slice(2)
const args = new Set(argv)
const FIXTURES_ONLY = args.has('--fixtures-only')
/** --gameart on|off 또는 --gameart=on|off (기본 on) */
const gameartArg = (() => {
  const eq = argv.find(a => a.startsWith('--gameart='))?.slice(10)
  const at = argv.indexOf('--gameart')
  return eq ?? (at >= 0 ? argv[at + 1] : undefined)
})()
if (gameartArg !== undefined && gameartArg !== 'on' && gameartArg !== 'off') throw new Error(`--gameart must be on or off (got ${gameartArg})`)
const GAMEART: 'on' | 'off' = gameartArg ?? 'on'
const OUT_ROOT = process.env.PAPERCUT_OUT ?? path.resolve(web, '../../output/play-papercut')
const OUT = gameartArg !== undefined || FIXTURES_ONLY ? path.join(OUT_ROOT, `gameart-${GAMEART}`) : OUT_ROOT
const SCREENS = ['home', 'map', 'activity', 'complete'] as const
type Screen = typeof SCREENS[number]
const VIEWPORTS = [{ width: 1194, height: 834 }, { width: 1024, height: 768 }, { width: 1366, height: 1024 }, { width: 960, height: 600 }]
const PORTRAITS = [{ width: 834, height: 1194 }, { width: 390, height: 844 }]
const T0 = Date.now()
const log = (step: string) => process.stderr.write(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${step}
`)
const ALLOWED_FONTS = /^(Baloo 2|Andika)\b/i
mkdirSync(OUT, { recursive: true })

function credentials(): { email: string; password: string } {
  const file = process.env.KIDS_QA_ACCOUNT_FILE
  if (file) return JSON.parse(readFileSync(file, 'utf8'))
  if (process.env.KIDS_QA_EMAIL && process.env.KIDS_QA_PASSWORD) return { email: process.env.KIDS_QA_EMAIL, password: process.env.KIDS_QA_PASSWORD }
  const envFile = process.env.PAPERCUT_DEV_ACCOUNT_ENV ?? 'D:/workspace/Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local'
  const prefix = process.env.PAPERCUT_DEV_ACCOUNT_PREFIX ?? 'VFC_STORY_DEV_LEARNER_A'
  if (!existsSync(envFile)) throw new Error('No QA account configured (KIDS_QA_ACCOUNT_FILE / KIDS_QA_EMAIL / PAPERCUT_DEV_ACCOUNT_ENV)')
  const env = parseEnv(readFileSync(envFile, 'utf8'))
  const email = env[`${prefix}_EMAIL`], password = env[`${prefix}_PASSWORD`]
  if (!email || !password) throw new Error(`Dev account prefix ${prefix} is incomplete in the configured file`)
  return { email, password }
}

const KO_DIGITS: Record<string, number> = { '영': 0, '하나': 1, '둘': 2, '셋': 3, '넷': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9 }
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** 같은 출처의 GET/HEAD 가 아닌 요청을 막는다(DB 기록 방지). 막은 수를 센다. */
async function readOnly(context: any, blocked: string[]) {
  await context.route('**/*', (route: any) => {
    const request = route.request(), url = new URL(request.url())
    if (url.origin === new URL(BASE).origin && !['GET', 'HEAD'].includes(request.method())) {
      blocked.push(`${request.method()} ${url.pathname}${request.headers()['next-action'] ? ' (server action)' : ''}`)
      return route.abort('blockedbyclient')
    }
    return route.continue()
  })
}

async function settle(page: any, ms = 1800) {
  await page.waitForLoadState('load').catch(() => {})
  await page.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {})
  await wait(ms)
}

async function login(browser: any): Promise<{ state: any; notes: string[] }> {
  const notes: string[] = []
  const context = await browser.newContext({ viewport: VIEWPORTS[0], hasTouch: true })
  const page = await context.newPage()
  page.setDefaultTimeout(120_000)
  const { email, password } = credentials()
  await page.goto(`${BASE}/login?next=%2Fkids`, { timeout: 300_000 })
  await settle(page, 4000) // 느린 개발 서버의 하이드레이션
  await page.locator('input[type=email]').fill(email)
  await page.locator('input[type=password]').fill(password)
  await page.locator('button[type=submit]').click()
  await page.waitForURL((url: URL) => url.pathname !== '/login', { timeout: 300_000 })
  const childState = process.env.PAPERCUT_CHILD_STATE
  if (childState && existsSync(childState)) {
    const cookie = (JSON.parse(readFileSync(childState, 'utf8')).cookies ?? []).find((c: any) => c.name === 'everyen-play-child')
    if (cookie) { await context.addCookies([{ name: cookie.name, value: cookie.value, url: BASE }]); notes.push('child: cookie from PAPERCUT_CHILD_STATE') }
  }
  const door = page.locator('[data-destination=adult], button[aria-label="보호자와 프로필 보기"]').first()
  // 다른 에이전트가 고치는 중인 개발 서버는 다시 컴파일하며 빈 화면·청크 오류를 낼 수 있다 — 보호자 문이 보일 때까지 몇 번 다시 연다.
  for (let attempt = 0; attempt < 5; attempt++) {
    await page.goto(`${BASE}/kids`, { timeout: 300_000 }).catch(() => {})
    await settle(page, 4000)
    if (await door.waitFor({ timeout: 45_000 }).then(() => true, () => false)) break
    log(`login: /kids not ready, retry ${attempt + 1}`)
    await wait(8000)
  }
  const hasChild = await page.evaluate(() => document.cookie !== null && !!document.querySelector('[data-papercut-screen=home] .ph-stones li, .kids-journey-node'))
  if (!hasChild) {
    // 보호자 문 → 숫자 순서 → 프로필 고르기(쿠키만 쓰는 서버 액션)
    await door.click()
    const instruction = await page.getByTestId('kids-gate-instruction').innerText()
    for (const word of instruction.split(' 순서로')[0].split(', ')) await page.getByRole('button', { name: `숫자 ${KO_DIGITS[word]}`, exact: true }).click()
    const list = page.locator('.kids-profile-list button')
    await list.first().waitFor({ timeout: 60_000 })
    const name = process.env.PAPERCUT_CHILD_NAME
    await (name ? list.filter({ hasText: name }).first() : list.first()).click()
    await wait(4000)
    notes.push(`child: selected via guardian door (${name ? 'named' : 'first profile'})`)
  }
  const state = await context.storageState()
  await context.close()
  return { state, notes }
}

/** 화면 루트까지 간다. 닿지 못하면 이유를 돌려준다. */
/** FIXTURE: 실제 KidsCoursePlayer(onCourseBegin 없음)를 esbuild 로 묶어 같은 출처의 가짜 주소에 띄운다. 미디어는 개발 서버(GET). */
let fixtureHtml: string | null = null
async function fixtureBundle(): Promise<string> {
  if (fixtureHtml) return fixtureHtml
  const root = path.resolve(web, '../..')
  const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
  const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
  const aliases = Object.fromEntries(['guide', 'scope', 'output-confirmation', 'monthly-collection', 'today-book'].map(name => [`@/app/kids/_data/${name}-actions`, path.join(import.meta.dirname, 'fixtures/play-server-actions.ts')]))
  const result = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-papercut-entry.tsx')], outfile: 'play-papercut-fixture.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...aliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
  const kidsCss = ['kids.css', 'kids-tablet.css', 'kids-guardian.css', 'kids-delight.css', 'kids-world.css', 'play-board.css', 'kids-course-trail.css', 'kids-home-dock.css', 'play-screens.css', 'play-landscape.css', 'play-motion.css', 'play-rotate.css']
    .map(name => path.join(web, 'src/components/kids', name)).filter(existsSync).map(file => readFileSync(file, 'utf8')).join('\n')
  const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + kidsCss + result.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
  const js = result.outputFiles.find((f: any) => f.path.endsWith('.js')).text
  fixtureHtml = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>papercut fixture</title><style>${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}}</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
  return fixtureHtml
}
const FIXTURE_PATH = '/__play-papercut-fixture'
type Fixture = 'activity-fixture' | 'complete-fixture' | 'map-fixture' | 'home-fixture' | 'island-fixture' | 'book-fixture' | 'tree-fixture'
/** --fixtures-only 의 일곱 화면(순서 = 표 순서) */
const FIXTURES_ONLY_RUN: Fixture[] = ['home-fixture', 'map-fixture', 'island-fixture', 'activity-fixture', 'complete-fixture', 'book-fixture', 'tree-fixture']
/** 화면 이름 → 그 화면을 감싸는 [data-papercut-screen] 값(섬 안은 지도 루트 · 책은 활동 루트 · 나무는 홈 위 장) */
const ROOT_OF: Record<string, string> = { island: 'map', book: 'activity', tree: 'home' }
const rootOf = (screen: string) => { const base = screen.replace(/-fixture$/, ''); return ROOT_OF[base] ?? base }
/** 고정 화면 → 입구 파일의 장면(#hash) */
const fixtureScene = (screen: string) => screen === 'activity-fixture' ? 'player' : screen.replace(/-fixture$/, '')
/** 같은 문서 안 #hash 이동은 다시 읽지 않는다 — 고정 화면은 매번 새로 읽도록 주소에 번호를 붙인다. */
let fixtureLoads = 0
const fixtureUrl = (scene: string, art: 'classic' | 'default') => `${BASE}${FIXTURE_PATH}?play_art=${art}&play_gameart=${GAMEART}&scene=${scene}&n=${++fixtureLoads}#${scene}`

async function reach(page: any, screen: Screen | 'island' | Fixture, classic = false): Promise<string | null> {
  if (screen.endsWith('-fixture')) {
    const html = await fixtureBundle()
    await page.route(`${BASE}${FIXTURE_PATH}*`, (route: any) => route.fulfill({ status: 200, contentType: 'text/html', body: html }))
    const scene = fixtureScene(screen)
    await page.goto(fixtureUrl(scene, classic ? 'classic' : 'default'), { timeout: 120_000 })
    await settle(page, 1500)
    if (classic && (scene === 'player' || scene === 'book')) { await page.locator('button[aria-label="안내 듣고 활동 시작"]').first().click().catch(() => {}); await settle(page, 2000) }
    if (classic) return null
    const root = rootOf(screen)
    if (scene === 'island') {
      // 섬 안은 아이처럼 섬 1 을 눌러 들어간다(PaperMap 의 inside 는 누름으로만 열린다).
      if (!await page.locator('[data-papercut-screen=map]').count()) return 'fixture: no [data-papercut-screen=map]'
      const island1 = page.locator('[data-papercut-screen=map] .pm-island[data-island-no="1"][data-ready=true]')
      if (!await island1.count()) return 'fixture: island 1 not ready on the sea map'
      await island1.first().click()
      await page.locator('[data-map-view=island]').waitFor({ timeout: 15_000 }).catch(() => {})
      await settle(page, 1500)
      if (!await page.locator('[data-map-view=island][data-island-no="1"]').count()) return 'fixture: tapping island 1 did not open [data-map-view=island]'
      return null
    }
    // 게임 그림 켬이면 종이 공예 나무(.gt-root), 끔이면 옛 나무 시트(.pc-sheet)
    if (scene === 'tree') return await page.locator('[data-papercut-screen=home] .pc-sheet, [data-papercut-screen=home] .gt-root').count() ? null : 'fixture: no [data-papercut-screen=home] .pc-sheet / .gt-root'
    if (scene === 'book') {
      // 책은 활동 안내(시작 단추)가 있으면 듣고 고르기와 같이 눌러 연다.
      const start = page.locator('[data-papercut-screen=activity] button[aria-label="안내 듣고 활동 시작"]')
      if (await start.count()) { await start.first().click(); await settle(page, 2000) }
      return await page.locator('[data-papercut-screen=activity]').count() ? null : 'fixture: no [data-papercut-screen=activity]'
    }
    if (scene !== 'player') return await page.locator(`[data-papercut-screen=${root}]`).count() ? null : `fixture: no [data-papercut-screen=${root}]`
    const start = page.locator('[data-papercut-screen=activity] button[aria-label="안내 듣고 활동 시작"]')
    if (!await start.count()) return 'fixture: no start button'
    await start.first().click()
    await settle(page, 2000)
    return await page.locator('[data-papercut-screen=activity]').count() ? null : 'fixture: no [data-papercut-screen=activity]'
  }
  const q = classic ? '?play_art=classic' : ''
  const route = screen === 'activity' ? '/kids/course' : screen === 'complete' ? '/kids/complete' : '/kids'
  const root = page.locator(`[data-papercut-screen=${screen === 'island' || screen === 'map' ? 'home' : screen}]`)
  // 다른 에이전트가 고치는 중인 개발 서버는 다시 컴파일하며 청크 오류를 낼 수 있다 — 몇 번 다시 연다.
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.goto(`${BASE}${route}${q}`, { timeout: 300_000 }).catch(() => {})
    await settle(page, classic ? 3000 : 1500)
    const broken = await page.getByText(/Loading chunk|문제가 발생했어요|Unhandled Runtime Error/).count().catch(() => 0)
    if (!broken && (classic || await root.count())) break
    log(`reach ${screen}: retry ${attempt + 1}`)
    await wait(8000)
  }
  if (classic) return null
  if (!await root.count()) return `no [data-papercut-screen=${screen === 'island' || screen === 'map' ? 'home' : screen}] at ${new URL(page.url()).pathname}`
  if (screen === 'map' || screen === 'island') {
    const boat = page.locator('[data-papercut-screen=home] [data-destination=map]')
    if (!await boat.count()) return 'home has no [data-destination=map] (boat) — expansion islands missing?'
    await boat.first().click()
    await page.locator('[data-papercut-screen=map]').waitFor({ timeout: 30_000 }).catch(() => {})
    if (!await page.locator('[data-papercut-screen=map]').count()) return 'boat tap did not open [data-papercut-screen=map]'
    await settle(page, 1500)
    if (screen === 'island') {
      const island = page.locator('[data-papercut-screen=map] .pm-island[data-ready=true]')
      if (!await island.count()) return 'map has no ready island'
      await island.first().click()
      await settle(page, 1500)
    }
  }
  return null
}

/* ---------- 페이지 안 측정(직렬화되어 브라우저에서 실행된다) ---------- */
function domMeasure(screen: string) {
  const root = document.querySelector(`[data-papercut-screen=${screen}]`) as HTMLElement | null
  const vw = innerWidth, vh = innerHeight
  const inScope = (el: Element) => {
    if (el.closest('.play-rotate-gate, .kids-adult-dialog, .kids-parent-gate, [data-guardian]')) return false
    const owner = el.closest('[data-papercut-screen]')
    if (owner) return owner === root
    return !!root && !el.contains(root) && el !== document.body && el !== document.documentElement
  }
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.top >= vh || r.left >= vw) return false
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05) return false
      if (e.matches('.pc-sr, .kids-sr, .sr-only')) return false
    }
    return true
  }
  const label = (el: Element) => (el.getAttribute('aria-label') || el.getAttribute('data-papercut-art') || el.getAttribute('data-react') || (el.getAttribute('class') || '').toString().split(' ').slice(0, 2).join('.') || el.tagName.toLowerCase()).slice(0, 48)
  const alpha = (c: string) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return c === 'transparent' ? 0 : 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1 }
  const all = [...document.querySelectorAll('body *')].filter(inScope)

  // 1 직사각형 그릇 — 책·책장([data-papercut-book])과 그림 파일 자체(래스터 img·svg·image)는 뺀다. 그림을 감싼 그릇(단추·꼬리표·틀)은 그대로 잰다.
  const RASTER = 'img[data-game-layer], svg.pc-art-raster, image.pc-raster'
  const rects: any[] = []
  for (const el of all) {
    if (!(el instanceof HTMLElement) || el.closest('[data-papercut-book]') || el.matches(RASTER) || !visible(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width < 12 || r.height < 12 || r.width * r.height > vw * vh * 0.9) continue
    const s = getComputedStyle(el)
    const bg = alpha(s.backgroundColor) > 0.05 || s.backgroundImage !== 'none'
    const border = (['Top', 'Right', 'Bottom', 'Left'] as const).some(side => parseFloat((s as any)[`border${side}Width`]) > 0 && (s as any)[`border${side}Style`] !== 'none' && alpha((s as any)[`border${side}Color`]) > 0.05)
    if (!bg && !border) continue
    if (s.clipPath !== 'none' || (s as any).maskImage && (s as any).maskImage !== 'none' || (s as any).webkitMaskImage && (s as any).webkitMaskImage !== 'none') continue
    const radii = [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]
    if (radii.every(v => v === radii[0])) rects.push({ el: label(el), radius: radii[0], size: `${Math.round(r.width)}x${Math.round(r.height)}`, bg: bg ? s.backgroundColor : null, border })
  }
  // 2 lucide
  const lucide = all.filter(el => el.matches('svg.lucide') && visible(el)).map(label)
  // 3·4·6 글자(한글·숫자) + 글꼴 표식
  const hangul: string[] = [], numerals: string[] = []
  const textEls = new Set<Element>()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.textContent || '').trim(), parent = n.parentElement
    if (!text || !parent || !inScope(parent) || !visible(parent) || parent.closest('script, style, noscript, title')) continue
    textEls.add(parent)
    if (/[\u3131-\u318E\uAC00-\uD7A3]/.test(text)) hangul.push(text.slice(0, 30))
    for (const m of text.match(/\d+/g) ?? []) numerals.push(m)
  }
  document.querySelectorAll('[data-pcx]').forEach(el => el.removeAttribute('data-pcx'))
  const texts: any[] = []
  ;[...textEls].forEach((el, i) => {
    el.setAttribute('data-pcx', String(i))
    const s = getComputedStyle(el), r = el.getBoundingClientRect()
    const svgText = el instanceof SVGElement
    texts.push({ i, text: (el.textContent || '').trim().slice(0, 24), color: svgText ? s.fill : s.color, fontSize: parseFloat(s.fontSize), weight: parseInt(s.fontWeight, 10) || 400, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, family: s.fontFamily })
  })
  // 8 터치 대상
  const interactive = all.filter(el => el.matches('button, a[href], [role=button], [role=link], input, select, textarea, [tabindex]:not([tabindex="-1"])') && visible(el) && !(el as HTMLButtonElement).disabled)
  const small = interactive.map(el => { const r = el.getBoundingClientRect(); return { el: label(el), w: Math.round(r.width), h: Math.round(r.height) } }).filter(x => x.w < 64 || x.h < 64)
  // 5 그림 요소 후보(밖 svg/img, 24px 초과)
  const pics = all.filter(el => (el.matches('svg, img')) && visible(el) && !(el.parentElement && el.parentElement.closest('svg'))).filter(el => { const r = el.getBoundingClientRect(); return r.width > 24 && r.height > 24 && r.width * r.height < vw * vh * 0.25 && r.width < vw * 0.9 })
  const pictures = pics.map(el => { const r = el.getBoundingClientRect(); return { el: label(el), x: r.x + r.width / 2, y: r.y + r.height / 2, w: Math.round(r.width), h: Math.round(r.height) } })
  // 9 누름 단위(채도 비교용) — 보이는 button · a · [data-react] · [role=button] 의 상자(화면 안으로 자른 값)
  const pressables = all.filter(el => el.matches('button, a, [data-react], [role=button]') && visible(el)).map(el => {
    const r = el.getBoundingClientRect()
    const x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(vw, r.right), y1 = Math.min(vh, r.bottom)
    return { el: label(el), x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }).filter(b => b.w >= 2 && b.h >= 2)
  // 9b 채도 원인 나누기(r7 · r6 그림 채점 「PASS 가 그림을 고쳐서인가, 잰 대상을 바꿔서인가」) — 상자 묶음만 모은다
  const boxOf = (sel: string) => all.filter(el => el.matches(sel) && visible(el) && !el.closest('[data-map-view="island-warm"]')).map(el => {
    const r = el.getBoundingClientRect()
    const x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(vw, r.right), y1 = Math.min(vh, r.bottom)
    return { el: label(el), x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }).filter(b => b.w >= 2 && b.h >= 2)
  const satGroups = {
    // r6 에서 누름 단위에서 뺀 홈 앞풀(pointer-events:none 이라 실제로 누를 수 없었다) — 그대로 셌다면의 값
    formerFrontGrass: boxOf('.ph-game-front'),
    // 길 안내 순서: 지금·다음 자리 vs 잠긴 자리
    now: boxOf('.gm-node[data-node=now]'),
    next: boxOf('.gm-node[data-node=next]'),
    locked: boxOf('.gm-node[data-node=locked]'),
  }
  // 10 원화 일치 — 쓰는 래스터(이름표)와 아직 임시 SVG 인 자리
  const rasters: { key: string; kind: 'svg' | 'layer'; visible: boolean }[] = [
    ...[...document.querySelectorAll('svg.pc-art-raster[data-raster]')].map(el => ({ key: el.getAttribute('data-raster') ?? '', kind: 'svg' as const, visible: visible(el) })),
    ...[...document.querySelectorAll('img[data-game-layer]')].map(el => ({ key: el.getAttribute('data-game-layer') ?? '', kind: 'layer' as const, visible: visible(el) })),
  ]
  const tempSvgs = [...document.querySelectorAll('svg.pc-art[data-papercut-art]:not(.pc-art-raster)')].filter(el => { const r = el.getBoundingClientRect(); return r.width * r.height > 0 && visible(el) }).map(el => el.getAttribute('data-papercut-art') ?? '?')
  // 10b 평면 조각(3차 지시 §2) — 새 그림(래스터)이 아닌데 화면에 색 면을 칠하는 것: 인라인 svg 그림, 칠한 배경·테두리·그라데이션,
  //     옛 그림 파일(img · 배경 그림 중 /kids/papercut/ 밖). 책·책장([data-papercut-book])과 숨은 글·글자만 있는 줄은 뺀다.
  //     넓이가 화면의 0.15% 이상이고 화면 절반보다 작은 것만(바탕 판은 장면 그림이 덮는다).
  const inRaster = (el: Element) => !!el.closest('svg.pc-art-raster, img[data-game-layer], [data-papercut-book], .kids-sr')
  const area = (el: Element) => { const r = el.getBoundingClientRect(); const w = Math.max(0, Math.min(vw, r.right) - Math.max(0, r.left)), h = Math.max(0, Math.min(vh, r.bottom) - Math.max(0, r.top)); return w * h }
  const sized = (el: Element) => { const a = area(el); return a >= vw * vh * 0.0015 && a < vw * vh * 0.5 }
  const paints = (el: Element) => {
    const cs = getComputedStyle(el)
    const bg = cs.backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]
    const bgA = bg.length > 3 ? bg[3] : 1
    if (bgA > 0.3 && cs.backgroundColor !== 'transparent') return 'fill'
    const img = cs.backgroundImage
    if (img && img !== 'none') { if (/gradient\(/.test(img)) return 'gradient'; if (/url\(/.test(img) && !/\/kids\/papercut\//.test(img)) return 'old-art' }
    const bw = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderLeftWidth)
    if (bw >= 2 && !/rgba\([^)]*,\s*0\)/.test(cs.borderTopColor)) return 'border'
    return null
  }
  const flats: string[] = []
  for (const el of all) {
    if (!visible(el) || inRaster(el) || !sized(el)) continue
    if (el.matches('svg') && !el.matches('.pc-art-raster') && !(el.parentElement && el.parentElement.closest('svg'))) { if (el.getAttribute('data-paper') === 'matched') continue; const shapes = [...el.querySelectorAll('path, ellipse, circle, rect, polygon, line, polyline, image, text, use')]; if (shapes.length && shapes.every(sh => { const c = getComputedStyle(sh); return c.visibility === 'hidden' || c.display === 'none' || Number(c.opacity) === 0 })) continue; flats.push(`svg:${label(el)}`); continue }
    if (el.matches('img') && !el.matches('[data-game-layer]')) { flats.push(`old-img:${label(el)}`); continue }
    if (el.matches('svg *, canvas')) continue
    const why = paints(el)
    if (why) flats.push(`${why}:${label(el)}`)
  }
  return {
    present: !!root, parallax: root?.dataset.parallax ?? null,
    rects, lucide, hangul, numerals, texts, pictures, pressables, satGroups, rasters, tempSvgs, flats,
    touch: { total: interactive.length, small },
    tabbable: interactive.filter(el => (el as HTMLElement).tabIndex >= 0).length,
  }
}

function focusSignature() {
  const sig = (el: Element) => {
    const parts: string[] = []
    const add = (s: CSSStyleDeclaration) => parts.push([s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.filter, s.stroke, s.strokeWidth, s.borderColor, s.content, s.opacity].join('|'))
    add(getComputedStyle(el)); add(getComputedStyle(el, '::before')); add(getComputedStyle(el, '::after'))
    el.querySelectorAll('*').forEach((d, i) => { if (i < 40) { const s = getComputedStyle(d); parts.push([s.outlineStyle, s.outlineWidth, s.boxShadow, s.filter, s.stroke, s.strokeWidth, s.fill].join('|')) } })
    return parts.join('#')
  }
  return sig
}

function reducedAnimations() {
  const out: any[] = []
  for (const a of document.getAnimations()) {
    if (a.playState !== 'running') continue
    const effect = a.effect as KeyframeEffect | null
    const target = effect?.target as Element | null
    if (!target || !target.isConnected) continue
    if (target.closest('.play-rotate-gate')) continue
    const props = new Set<string>()
    for (const k of effect!.getKeyframes()) for (const key of Object.keys(k)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(key)) props.add(key)
    const onlyOpacity = [...props].every(p => p === 'opacity')
    if (!onlyOpacity) out.push({ target: (target.getAttribute('class') || target.tagName).toString().slice(0, 50), name: (a as any).animationName ?? (a as any).transitionProperty ?? 'waapi', props: [...props].slice(0, 6) })
  }
  return out
}

/* ---------- Node 측 측정 ---------- */
async function platformFonts(page: any, client: any) {
  await client.send('DOM.enable'); await client.send('CSS.enable')
  const { root } = await client.send('DOM.getDocument', { depth: -1, pierce: false })
  const { nodeIds } = await client.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-pcx]' })
  const used = new Map<string, number>(), bad: { text: string; font: string }[] = []
  const results = await Promise.all((nodeIds as number[]).map(nodeId => client.send('CSS.getPlatformFontsForNode', { nodeId }).catch(() => ({ fonts: [] }))))
  const texts: string[] = await page.evaluate(() => [...document.querySelectorAll('[data-pcx]')].map(el => (el.textContent || '').trim().slice(0, 24)))
  results.forEach(({ fonts }: any, k: number) => {
    for (const f of fonts as { familyName: string; glyphCount: number }[]) {
      used.set(f.familyName, (used.get(f.familyName) ?? 0) + f.glyphCount)
      if (!ALLOWED_FONTS.test(f.familyName)) bad.push({ text: texts[k] ?? '?', font: f.familyName })
    }
  })
  return { used: Object.fromEntries(used), bad }
}

async function rawShot(page: any) {
  const png = await page.screenshot({ animations: 'disabled' })
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return { png, data, width: info.width, height: info.height }
}

function dominantColors(shot: { data: Buffer; width: number; height: number }) {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>()
  const total = shot.width * shot.height
  for (let i = 0; i < shot.data.length; i += 3) {
    const r = shot.data[i], g = shot.data[i + 1], b = shot.data[i + 2]
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 }
    bin.n++; bin.r += r; bin.g += g; bin.b += b; bins.set(key, bin)
  }
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0')
  return [...bins.values()].filter(b => b.n / total >= 0.05).sort((a, b) => b.n - a.n).map(b => ({ color: `#${hex(b.r / b.n)}${hex(b.g / b.n)}${hex(b.b / b.n)}`, share: +(b.n / total).toFixed(3) }))
}

/**
 * 누름 단위가 배경보다 채도가 높은가 — 보이는 누름 상자들(겹침은 한 번만) 안 평균 HSL 채도 vs 화면 전체 평균 채도.
 * 화면 절반을 넘는 상자(화면을 덮는 누름 틀)는 배경과 같아 비교가 무의미하므로 빼고 그 수를 남긴다. 누름 상자가 없으면 판정하지 않는다(null).
 */
/** 상자 묶음 안 평균 채도(누름 채도와 같은 식) — 원인 나누기용 */
function groupSaturation(shot: { data: Buffer; width: number; height: number }, boxes: { x: number; y: number; w: number; h: number }[]) {
  if (!boxes.length) return null
  const r = pressableSaturation(shot, boxes as any)
  return r.pressable
}

/**
 * 밝기 띄움(r8 · r7 그림 채점 「다음 자리 돌이 크림 길과 밝기가 같아 묻힌다」) — 자리마다 돌 안쪽(상자 가운데 50%×40%)의 평균 L*(CIE)와
 * 같은 높이 양옆 길 띠(상자 밖 좌우 0.35~0.85 상자 너비 · 가운데 높이 ±15%)의 평균 L* 를 재고, 자리별 |차|를 평균한다.
 * 돌·길 평균 L* 와 밝기 차 ΔL* 를 돌려준다. 상자가 없으면 null.
 */
function groupLuma(shot: { data: Buffer; width: number; height: number }, boxes: { x: number; y: number; w: number; h: number }[]) {
  if (!boxes.length) return null
  const W = shot.width, H = shot.height
  const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  const lstar = (i: number) => {
    const Y = 0.2126 * lin(shot.data[i]!) + 0.7152 * lin(shot.data[i + 1]!) + 0.0722 * lin(shot.data[i + 2]!)
    return Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : (24389 / 27) * Y
  }
  const mean = (x0: number, y0: number, x1: number, y1: number) => {
    let t = 0, n = 0
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) { t += lstar((y * W + x) * 3); n++ }
    return n ? t / n : null
  }
  let st = 0, pa = 0, d = 0, n = 0
  for (const b of boxes) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2
    const stone = mean(cx - b.w * 0.25, cy - b.h * 0.2, cx + b.w * 0.25, cy + b.h * 0.2)
    // 돌 그림(테 포함)은 누름 상자보다 넓다(상자 68px · 그림 ~1.45배) — 길 띠는 상자 가장자리에서 0.35~0.85 상자 너비 밖
    const left = mean(b.x - b.w * 0.85, cy - b.h * 0.15, b.x - b.w * 0.35, cy + b.h * 0.15)
    const right = mean(b.x + b.w * 1.35, cy - b.h * 0.15, b.x + b.w * 1.85, cy + b.h * 0.15)
    const sides = [left, right].filter((v): v is number => v !== null)
    if (stone === null || !sides.length) continue
    const path = sides.reduce((a, c) => a + c, 0) / sides.length
    st += stone; pa += path; d += Math.abs(stone - path); n++
  }
  if (!n) return null
  return { stone: +(st / n).toFixed(1), path: +(pa / n).toFixed(1), dL: +(d / n).toFixed(1), boxes: n, boxW: Math.round(boxes[0]!.w), boxH: Math.round(boxes[0]!.h) }
}

function pressableSaturation(shot: { data: Buffer; width: number; height: number }, boxes: { el: string; x: number; y: number; w: number; h: number }[]) {
  const sat = (i: number) => {
    const r = shot.data[i]! / 255, g = shot.data[i + 1]! / 255, b = shot.data[i + 2]! / 255
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
    if (d === 0) return 0
    const l = (max + min) / 2
    return d / (1 - Math.abs(2 * l - 1))
  }
  const W = shot.width, H = shot.height, STEP = 2
  const big = boxes.filter(b => b.w * b.h > W * H * 0.5)
  const used = boxes.filter(b => b.w * b.h <= W * H * 0.5)
  const mask = new Uint8Array(W * H)
  for (const b of used) {
    const x0 = Math.max(0, Math.floor(b.x)), y0 = Math.max(0, Math.floor(b.y)), x1 = Math.min(W, Math.ceil(b.x + b.w)), y1 = Math.min(H, Math.ceil(b.y + b.h))
    for (let y = y0; y < y1; y++) mask.fill(1, y * W + x0, y * W + x1)
  }
  let all = 0, allN = 0, press = 0, pressN = 0
  for (let y = 0; y < H; y += STEP) for (let x = 0; x < W; x += STEP) {
    const s = sat((y * W + x) * 3)
    all += s; allN++
    if (mask[y * W + x]) { press += s; pressN++ }
  }
  const background = allN ? all / allN : 0
  const pressable = pressN ? press / pressN : null
  return {
    pressable: pressable === null ? null : +pressable.toFixed(3), background: +background.toFixed(3),
    boxes: used.length, skippedLarge: big.map(b => b.el).slice(0, 4), sampledPixels: pressN,
    pass: pressable === null ? null : pressable > background,
  }
}

/* ---------- 원화 일치: GAME_ASSETS(생성물) · art-src/game/ledger.json(판정 원장) ---------- */
const ASSETS_FILE = path.join(web, 'src/components/kids/papercut/game-art/assets.generated.ts')
const LEDGER_FILE = path.resolve(web, '../../art-src/game/ledger.json')
const WORDS_JUDGE_FILE = path.resolve(web, '../../art-src/game/W/words-judge.json')
const WORDS_WEBP_DIR = path.join(web, 'public/kids/papercut/words')
function loadArtSources(): { assetKeys: Set<string>; assetsNote: string | null; ledger: Map<string, string> | null; ledgerNote: string | null } {
  let assetKeys = new Set<string>(), assetsNote: string | null = null
  try {
    const text = readFileSync(ASSETS_FILE, 'utf8')
    const block = /GAME_ASSETS\s*=\s*\{([\s\S]*?)\n\}\s*as const/.exec(text)?.[1]
    if (block === undefined) assetsNote = 'GAME_ASSETS block not found'
    else assetKeys = new Set([...block.matchAll(/^\s*(?:'([^']+)'|"([^"]+)"|([\w$-]+))\s*:\s*\{/gm)].map(m => m[1] ?? m[2] ?? m[3]!))
  } catch (error) { assetsNote = `assets file unreadable: ${String((error as Error).message).slice(0, 80)}` }
  if (!existsSync(LEDGER_FILE)) return { assetKeys, assetsNote, ledger: null, ledgerNote: 'ledger missing' }
  try {
    const raw = JSON.parse(readFileSync(LEDGER_FILE, 'utf8'))
    // 형태: { entries: [{ id, verdict }] } · [{ id, verdict }] · { <id>: { verdict } }
    const list: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.entries) ? raw.entries : Object.entries(raw ?? {}).filter(([, v]) => v && typeof v === 'object').map(([id, v]: [string, any]) => ({ id, ...v }))
    const ledger = new Map<string, string>()
    for (const e of list) if (e && typeof e.id === 'string') ledger.set(e.id, String(e.verdict ?? 'unknown'))
    // 3차 §1 낱말 그림: 판정은 W/words-judge.json(일곱 가지 + 헷갈림), 앱 파일은 public/kids/papercut/words/<낱말>.webp — 키 word-<낱말>
    if (existsSync(WORDS_JUDGE_FILE)) {
      const words = JSON.parse(readFileSync(WORDS_JUDGE_FILE, 'utf8')) as Record<string, any>
      for (const [word, v] of Object.entries(words)) {
        if (word === '_meta' || !v || typeof v !== 'object') continue
        ledger.set(`word-${word}`, v.verdict === 'pass' && v.confusable === 'no' ? 'pass' : String(v.verdict ?? 'unknown'))
        if (existsSync(path.join(WORDS_WEBP_DIR, `${word}.webp`))) assetKeys.add(`word-${word}`)
      }
    }
    return { assetKeys, assetsNote, ledger, ledgerNote: null }
  } catch (error) { return { assetKeys, assetsNote, ledger: null, ledgerNote: `ledger unreadable: ${String((error as Error).message).slice(0, 80)}` } }
}
const ART = loadArtSources()
/** 화면 하나의 원화 일치: 래스터마다 GAME_ASSETS 에 있는가 · 원장 판정이 pass 인가 + 임시 SVG 자리 */
function artConsistency(rasters: { key: string; kind: string; visible: boolean }[], tempSvgs: string[], flats: string[] = []) {
  const byKey = new Map<string, { key: string; kinds: Set<string>; count: number; visible: number }>()
  for (const r of rasters) {
    const row = byKey.get(r.key) ?? { key: r.key, kinds: new Set<string>(), count: 0, visible: 0 }
    row.kinds.add(r.kind); row.count++; if (r.visible) row.visible++
    byKey.set(r.key, row)
  }
  const list = [...byKey.values()].map(row => {
    const inAssets = ART.assetKeys.has(row.key)
    const verdict = ART.ledger ? ART.ledger.get(row.key) ?? 'not in ledger' : null
    return { key: row.key, kinds: [...row.kinds].join('+'), count: row.count, visible: row.visible, inAssets, verdict, pass: inAssets && verdict === 'pass' }
  })
  const temp: Record<string, number> = {}
  for (const name of tempSvgs) temp[name] = (temp[name] ?? 0) + 1
  const notInAssets = list.filter(r => !r.inAssets).map(r => r.key)
  const notPass = ART.ledger ? list.filter(r => r.verdict !== 'pass').map(r => `${r.key} (${r.verdict})`) : []
  // 원장이 없으면 「pass」 확인을 못 한다 — GAME_ASSETS 에 없는 래스터가 있으면 FAIL, 아니면 판정 없음(—)
  const pass0 = notInAssets.length ? false : ART.ledger ? notPass.length === 0 : (list.length ? null : true)
  // 스타일 섞임(그림 보완 §1): 보이는 새 그림과 보이는 임시 SVG가 한 화면에 함께 있으면 실패 — 화면은 한 가지 출처로만 그린다
  const visibleRasters = list.reduce((n, r) => n + r.visible, 0)
  // 평면 조각(3차 §2)도 섞임으로 센다 — 새 그림 화면 안에 남은 CSS 면·인라인 svg·옛 그림
  const mixed = visibleRasters > 0 && (tempSvgs.length > 0 || flats.length > 0)
  // 그림이 켜진 실행에서 새 그림이 하나도 없는 화면은 「섞임 없음」이 아니라 아직 안 바뀐 화면 — 통과로 세지 않는다(독립 채점 r1: 영어 나무의 빈 통과)
  const pass = mixed ? false : visibleRasters === 0 && GAMEART === 'on' ? false : pass0
  return {
    pass, mixed, visibleRasters, rasters: list, rasterCount: list.length, notInAssets, notPass,
    ledger: ART.ledgerNote ?? `${ART.ledger!.size} entries`, assets: ART.assetsNote ?? `${ART.assetKeys.size} keys`,
    tempSvgCount: tempSvgs.length, tempSvgs: temp, flatCount: flats.length, flats: flats.slice(0, 40),
  }
}

const lum = (rgb: number[]) => { const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
function parseColor(c: string): { rgb: number[]; a: number } | null {
  const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return null
  const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
  return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }
}

async function contrast(page: any, texts: any[]) {
  const hide = await page.addStyleTag({ content: '[data-pcx],[data-pcx] *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;-webkit-text-stroke-color:transparent!important}svg text[data-pcx],svg [data-pcx] tspan,text[data-pcx]{fill:transparent!important;stroke:transparent!important}' })
  await wait(150)
  const shot = await rawShot(page)
  await hide.evaluate((el: Element) => el.remove())
  const fails: any[] = []
  let checked = 0
  for (const t of texts) {
    const color = parseColor(t.color); if (!color || color.a < 0.05) continue
    const x0 = Math.max(0, Math.floor(t.rect.x)), y0 = Math.max(0, Math.floor(t.rect.y))
    const x1 = Math.min(shot.width, Math.ceil(t.rect.x + t.rect.w)), y1 = Math.min(shot.height, Math.ceil(t.rect.y + t.rect.h))
    if (x1 - x0 < 2 || y1 - y0 < 2) continue
    let r = 0, g = 0, b = 0, n = 0
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * shot.width + x) * 3; r += shot.data[i]; g += shot.data[i + 1]; b += shot.data[i + 2]; n++ }
    const bg = [r / n, g / n, b / n]
    const fg = color.rgb.map((v, k) => v * color.a + bg[k] * (1 - color.a))
    const value = ratio(fg, bg), large = t.fontSize >= 24 || (t.fontSize >= 18.66 && t.weight >= 700)
    checked++
    if (value < (large ? 3 : 4.5)) fails.push({ text: t.text, ratio: +value.toFixed(2), need: large ? 3 : 4.5 })
  }
  return { checked, fails }
}

async function focusCheck(page: any, screen: string) {
  // 기준 모양(포커스 없음) → Tab 으로 하나씩 → 모양이 바뀌는지
  const baseline = await page.evaluate(({ screen, sigSrc }: { screen: string; sigSrc: string }) => {
    const sig = (0, eval)(`(${sigSrc})`)()
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    const root = document.querySelector(`[data-papercut-screen=${screen}]`)
    const els = [...(root?.querySelectorAll('button, a[href], [role=button], [tabindex]:not([tabindex="-1"])') ?? [])].filter(el => (el as HTMLElement).tabIndex >= 0 && el.getBoundingClientRect().width > 1 && !el.closest('[inert]'))
    // [inert] 안(바다 뒤에 미리 세운 섬 화면 — r5 §5)은 초점을 받지 않는 것이 맞다 — 기준에서 뺀다
    els.forEach((el, i) => el.setAttribute('data-pcf', String(i)))
    return els.map(el => sig(el))
  }, { screen, sigSrc: focusSignature.toString() })
  const seen = new Map<number, boolean>()
  for (let step = 0; step < baseline.length + 8 && seen.size < baseline.length; step++) {
    await page.keyboard.press('Tab')
    await wait(120)
    const r = await page.evaluate((sigSrc: string) => {
      const sig = (0, eval)(`(${sigSrc})`)()
      const el = document.activeElement
      const idx = el?.getAttribute('data-pcf')
      return idx == null ? null : { idx: Number(idx), sig: sig(el), label: el!.getAttribute('aria-label') || el!.textContent?.trim().slice(0, 20) }
    }, focusSignature.toString())
    if (!r) continue
    if (seen.has(r.idx)) break
    seen.set(r.idx, r.sig !== baseline[r.idx])
  }
  const labels = await page.evaluate(() => [...document.querySelectorAll('[data-pcf]')].map(el => el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 20)))
  const noRing = [...seen.entries()].filter(([, v]) => !v).map(([i]) => labels[i])
  const unreached = baseline.map((_: string, i: number) => i).filter((i: number) => !seen.has(i)).map((i: number) => labels[i])
  return { tabbable: baseline.length, reached: seen.size, noRing, unreached }
}

async function tapCheck(page: any, screen: string, reachAgain: () => Promise<string | null>) {
  const install = async () => page.evaluate(() => {
    const w = window as any
    if (w.__pcx) return
    w.__pcx = { plays: 0 }
    const bump = () => { w.__pcx.plays++ }
    const media = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { bump(); return media.call(this) }
    for (const C of [(window as any).AudioBufferSourceNode, (window as any).OscillatorNode]) {
      if (!C) continue
      const start = C.prototype.start
      C.prototype.start = function (...a: any[]) { bump(); return start.apply(this, a) }
    }
  })
  await install()
  const list = (await page.evaluate(domMeasure, rootOf(screen))).pictures as any[]
  const results: any[] = []
  for (const pic of list) {
    const before = await page.evaluate(({ x, y }: { x: number; y: number }) => {
      const w = window as any
      w.__pcxMut = 0
      w.__pcxAnims = new Set(document.getAnimations())
      w.__pcxObs?.disconnect()
      const root = document.querySelector('[data-papercut-screen]')
      // 반응 구역: 누른 자리의 맨 바깥 그림과 그 그림을 감싼 누름 단위(button·a·[data-react]). 화면의 다른 곳 변화는 치지 않는다.
      const hit = document.elementFromPoint(x, y)
      let pic: Element | null = hit?.closest('svg, img') ?? null
      while (pic?.parentElement?.closest('svg')) pic = pic.parentElement.closest('svg')
      const zone = (pic ?? hit)?.closest('button, a, [role=button], [data-react], [data-reacts]') ?? pic ?? hit
      w.__pcxZone = zone
      const near = (n: Node) => !!zone && (zone.contains(n) || n.contains(zone))
      w.__pcxObs = new MutationObserver(records => {
        for (const r of records) {
          if (r.type === 'attributes' && r.attributeName === 'style' && r.target === root) continue // 시차(--pc-px) 는 반응으로 치지 않는다
          if (r.type === 'attributes' && r.attributeName === 'data-pcx') continue
          if (near(r.target)) w.__pcxMut++
        }
      })
      w.__pcxObs.observe(document.body, { attributes: true, childList: true, subtree: true, characterData: true })
      return { plays: w.__pcx.plays, url: location.href, dialogs: document.querySelectorAll('[role=dialog], dialog[open], [data-papercut-screen]').length, hit: hit ? (hit.closest('svg, img, button, a') as Element | null)?.getAttribute('aria-label') ?? hit.tagName : null }
    }, pic)
    await page.mouse.click(pic.x, pic.y)
    await wait(450)
    const after = await page.evaluate(() => {
      const w = window as any
      const zone = w.__pcxZone as Element | null
      const fresh = document.getAnimations().filter(a => { if (w.__pcxAnims.has(a)) return false; const t = (a.effect as KeyframeEffect | null)?.target as Element | null; return !!t && !!zone && (zone.contains(t) || t.contains(zone)) }).length
      w.__pcxObs?.disconnect()
      return { plays: w.__pcx?.plays ?? -1, url: location.href, mut: w.__pcxMut ?? 0, fresh, dialogs: document.querySelectorAll('[role=dialog], dialog[open], [data-papercut-screen]').length }
    }).catch(() => ({ plays: -1, url: 'navigated', mut: 0, fresh: 0, dialogs: -1 }))
    const navigated = after.url !== before.url
    const reacted = navigated || after.plays > before.plays || after.mut > 0 || after.fresh > 0 || after.dialogs !== before.dialogs
    results.push({ el: pic.el, size: `${pic.w}x${pic.h}`, reacted, how: navigated ? 'navigate' : [after.plays > before.plays && 'audio', after.fresh > 0 && 'animation', after.mut > 0 && 'dom', after.dialogs !== before.dialogs && 'overlay'].filter(Boolean).join('+') || 'none' })
    if (navigated || after.dialogs !== before.dialogs) {
      await page.keyboard.press('Escape').catch(() => {})
      const again = await reachAgain(); if (again) { results.push({ el: 'REACH-AGAIN-FAILED', reacted: false, how: again }); break }
      await install()
    }
  }
  const reacted = results.filter(r => r.reacted).length
  const how: Record<string, number> = {}
  for (const r of results) how[r.how] = (how[r.how] ?? 0) + 1
  return { total: results.length, reacted, ratio: results.length ? +(reacted / results.length).toFixed(2) : null, how, dead: results.filter(r => !r.reacted).map(r => `${r.el} ${r.size}`) }
}

/* ---------- 소리 검사(§9) — 소스 변경 없이 소리 층을 감싼다 ---------- */
/**
 * 페이지보다 먼저 실행된다. 합성음은 음마다 OscillatorNode 하나다(sfx.ts voice()): start(when)·stop(when + 0.02) 와
 * frequency.setValueAtTime(f) 첫 값으로 (파형·주파수·길이·시작 지연) 서명을 남긴다. 낱말 소리는 HTMLMediaElement.play.
 */
const SOUND_HOOK = () => {
  const w = window as any
  w.__pcxSound = []
  const first = new WeakMap<object, number>()
  const setAt = AudioParam.prototype.setValueAtTime
  AudioParam.prototype.setValueAtTime = function (this: AudioParam, value: number, when: number) { if (!first.has(this)) first.set(this, value); return setAt.call(this, value, when) }
  const start = OscillatorNode.prototype.start, stop = OscillatorNode.prototype.stop
  OscillatorNode.prototype.start = function (this: any, when = 0) { this.__pcxT0 = when; this.__pcxAt = when - this.context.currentTime; return start.call(this, when) }
  OscillatorNode.prototype.stop = function (this: any, when = 0) {
    const f = first.get(this.frequency)
    if (f !== undefined && this.__pcxT0 !== undefined) w.__pcxSound.push({ t: performance.now(), kind: 'osc', wave: this.type, f, d: when - this.__pcxT0 - 0.02, at: this.__pcxAt, state: this.context.state })
    return stop.call(this, when)
  }
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    w.__pcxSound.push({ t: performance.now(), kind: 'media', src: (this.currentSrc || this.src || '').split('/').pop()?.split('?')[0]?.slice(0, 40) ?? '' })
    return play.call(this).catch(() => {}) // headless 는 소리 장치가 없을 수 있다 — 호출 수만 센다
  }
}
/** 종이 소리 3종의 삼각파 음(sfx.ts SFX) — 길이·지연으로 이름을, 기준 주파수 대비 배율로 5음 사다리 칸을 읽는다. */
const PAPER_SIGNATURE: Record<string, { f: number; d: number; at: number }> = {
  'paper-swish': { f: 523, d: 0.09, at: 0.05 }, 'paper-tick': { f: 784, d: 0.08, at: 0 }, 'paper-flap': { f: 659, d: 0.12, at: 0.1 },
}
const LADDER = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]
/** 같은 이름 60ms 안 · 1초 창 4개 초과는 sfx.ts shapeSfx 가 버린다(정답·다시는 예외) */
const SFX_WINDOW_LIMIT = 4
function soundName(e: any): string | null {
  if (e.kind === 'media') return `word audio (${e.src || 'blob'})`
  if (e.wave !== 'triangle') return null
  for (const [name, p] of Object.entries(PAPER_SIGNATURE)) {
    // 길이(d)로 가른다 — 시작 지연(at)은 갓 깨운 소리 장치에서 currentTime 이 같은 작업 안에서도 움직여 흔들린다(-0.02 관측)
    if (Math.abs(e.d - p.d) > 0.003) continue
    const step = LADDER.findIndex(r => Math.abs(e.f / p.f / r - 1) < 0.01)
    if (step >= 0) return `${name}@${step}`
  }
  return null
}
const paperVoices = (events: any[]) => events.filter(e => soundName(e)?.startsWith('paper-'))
function maxPerWindow(events: any[], ms = 1000): number {
  const ts = events.map(e => e.t).sort((a, b) => a - b)
  let best = 0
  for (let i = 0, j = 0; i < ts.length; i++) { while (ts[i]! - ts[j]! >= ms) j++; best = Math.max(best, i - j + 1) }
  return best
}

async function soundCheck(newContext: (opts?: any) => Promise<any>) {
  const rows: { where: string; source: string; expect: string; sounds: Record<string, number>; count: number; pass: boolean | null; note?: string }[] = []
  const steps: Record<string, Set<number>> = {}
  const result: any = { rows, contextState: null as string | null, ladder: {}, overlap: [] as any[] }
  const open = async () => {
    const ctx = await newContext()
    await ctx.addInitScript(SOUND_HOOK)
    const page = await ctx.newPage()
    page.setDefaultTimeout(60_000)
    return { ctx, page }
  }
  const drain = (page: any): Promise<any[]> => page.evaluate(() => { const w = window as any; const out = w.__pcxSound ?? []; w.__pcxSound = []; return out }).catch(() => [])
  const tally = (events: any[]) => {
    const counts: Record<string, number> = {}
    for (const e of events) {
      const name = soundName(e)
      if (!name) { if (e.kind === 'osc' && e.wave === 'triangle') { const key = `unmatched triangle ${Math.round(e.f)}Hz ${e.d.toFixed(3)}s`; counts[key] = (counts[key] ?? 0) + 1 } continue }
      counts[name] = (counts[name] ?? 0) + 1
      const m = /^(paper-\w+)@(\d)$/.exec(name)
      if (m) (steps[m[1]!] ??= new Set()).add(Number(m[2]))
      if (e.state && !result.contextState) result.contextState = e.state
    }
    return counts
  }
  /** 한 번 눌러 보고 그 사이 난 소리를 센다. expect 는 「이름」(칸 무관) 또는 「이름@칸」. */
  const act = async (page: any, where: string, source: string, expect: string[], run: () => Promise<unknown>, settleMs = 500, note?: string) => {
    await drain(page)
    const ran = await run().then(() => true, (error: Error) => String(error.message).split('\n')[0]!.slice(0, 120))
    await wait(settleMs)
    const sounds = tally(await drain(page))
    const names = Object.keys(sounds)
    const heard = expect.every(x => names.some(n => n === x || n.startsWith(x.endsWith('-') ? x : `${x}@`) || n.startsWith(`${x} (`)))
    rows.push({ where, source, expect: expect.join(' + '), sounds, count: Object.values(sounds).reduce((a, b) => a + b, 0), pass: ran === true && heard, note: ran === true ? note : `not tapped: ${ran}` })
  }
  const missingRow = (where: string, source: string, note: string) => rows.push({ where, source, expect: '—', sounds: {}, count: 0, pass: null, note })
  /** 빠르게 연달아 누르기: 1초 창 안 종이 소리 수가 한도(4)를 넘지 않아야 한다 */
  const burst = async (page: any, where: string, source: string, points: { x: number; y: number }[], taps = 12, gapMs = 25) => {
    if (!points.length) { result.overlap.push({ where, source, taps: 0, pass: false, note: 'nothing to tap' }); return }
    await drain(page)
    for (let k = 0; k < taps; k++) { const p = points[k % points.length]!; await page.mouse.click(p.x, p.y); await wait(gapMs) }
    await wait(1200)
    const voices = paperVoices(await drain(page))
    const max = maxPerWindow(voices)
    result.overlap.push({ where, source, taps, voices: voices.length, maxPer1s: max, limit: SFX_WINDOW_LIMIT, pass: voices.length > 0 && max <= SFX_WINDOW_LIMIT && voices.length < taps })
  }
  // 자리를 옮기는 그림(data-destination · 링크)은 빼고 그 자리에서 반응만 하는 그림만 누른다
  const centers = (page: any, selector: string, cap = 12) => page.$$eval(selector, (els: Element[], cap: number) => els.filter(el => !el.closest('[data-destination], a[href]')).map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 8 && r.height > 8 && r.width < innerWidth * 0.9 && r.top >= 0 && r.bottom <= innerHeight + 2)
    .map(({ el, r }) => ({ el, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }))
    .filter(({ el, x, y }) => { const top = document.elementFromPoint(x, y); return !!top && el.contains(top) && !top.closest('[data-destination], a[href]') }) // 가운데가 다른 단추에 덮이면 뺀다
    .slice(0, cap).map(({ x, y }) => ({ x, y })), cap)

  // 홈(실제 경로): 장면 그림 → 5음 사다리를 한 칸씩 · 돌 위 물건 → 낱말 소리 + 똑 · 연달아 누르기
  {
    const { ctx, page } = await open()
    const missing = await reach(page, 'home')
    if (missing) missingRow('home', 'real', missing)
    else {
      const kinds: string[] = await page.$$eval('[data-papercut-screen=home] [data-react]', (els: Element[]) => els.map(el => el.getAttribute('data-react') ?? '?'))
      const pts = await centers(page, '[data-papercut-screen=home] [data-react]:not(.ph-stone-tap)')
      // 첫 입력 전(도착)에 낸 소리 — 1초 창을 미리 채우면 첫 누름이 조용해진다
      const arrival = tally(await drain(page))
      rows.push({ where: 'home on arrival (before any tap)', source: 'real', expect: '—', sounds: arrival, count: Object.values(arrival).reduce((a, b) => a + b, 0), pass: null, note: 'context only' })
      for (const [i, p] of pts.slice(0, 7).entries()) await act(page, `home tap #${i + 1} (scene picture)`, 'real', ['paper-'], () => page.mouse.click(p.x, p.y), 450)
      const stone = page.locator('[data-papercut-screen=home] .ph-stone-tap').first()
      if (!await page.locator('[data-papercut-screen=home] .ph-stone-tap').count()) await reach(page, 'home')
      if (await stone.count()) await act(page, 'home stone object (.ph-stone-tap)', 'real', ['paper-tick', 'word audio'], () => stone.click({ timeout: 5000, force: true }), 600)
      else missingRow('home stone object', 'real', 'no .ph-stone-tap')
      await wait(1200)
      const book = page.locator('[data-papercut-screen=home] [data-destination=today-book-scene]').first()
      if (await book.count()) await act(page, "home today's book", 'real', ['paper-swish@4'], () => book.click({ timeout: 5000, force: true, noWaitAfter: true }), 250, 'navigates after 520 ms')
      if (page.url().includes('/kids') && await page.locator('[data-papercut-screen=home]').count()) { await wait(1200); await burst(page, 'home scene pictures', 'real', pts) }
      else { await reach(page, 'home'); await wait(1200); await burst(page, 'home scene pictures', 'real', await centers(page, '[data-papercut-screen=home] [data-react]:not(.ph-stone-tap)')) }
      result.homeReactKinds = kinds
    }
    await ctx.close()
  }
  // 듣고 고르기(FIXTURE): 다시 듣기 · 틀림(똑 + 접힘 사각) · 맞음(똑 + 펄럭@4 + 글자 사다리) · 글자 누르기 사다리 · 연달아
  {
    const { ctx, page } = await open()
    const missing = await reach(page, 'activity-fixture')
    if (missing) missingRow('activity', 'FIXTURE', missing)
    else {
      await wait(1800)
      const root = page.locator('[data-fixture-only]')
      const wrong = await root.getAttribute('data-fixture-wrong'), right = await root.getAttribute('data-fixture-answer')
      const word = (await root.getAttribute('data-fixture-course')) ?? ''
      await act(page, 'activity HornBird replay (.pc-choice-replay)', 'FIXTURE', ['word audio'], () => page.locator('.pc-choice-replay').first().click({ timeout: 5000 }), 600)
      await wait(1500)
      if (wrong) await act(page, 'activity wrong choice', 'FIXTURE', ['paper-tick', 'paper-swish'], () => page.locator(`.pc-standee[aria-label="${wrong}"]`).first().click({ timeout: 5000 }), 700)
      else missingRow('activity wrong choice', 'FIXTURE', 'no wrong choice in fixture course')
      await wait(2000)
      if (right) {
        await act(page, 'activity right choice (scene change + letters stand)', 'FIXTURE', ['paper-tick', 'paper-tick@0', 'paper-tick@1', 'paper-tick@2'], () => page.locator(`.pc-standee[aria-label="${right}"]`).first().click({ timeout: 5000 }), 2200,
          `one tap tick, then one pentatonic tick per letter from 600ms, 260ms apart (stays under ${SFX_WINDOW_LIMIT}/s)`)
        const answer = await page.locator('.pc-word-tiles').first().getAttribute('data-word').catch(() => null)
        if (answer) rows[rows.length - 1]!.note = `answer "${answer}" (${answer.length} letters → up to ${answer.length} ticks); ${rows[rows.length - 1]!.note}`
        await wait(1500)
        const letters = page.locator('.pc-word-tiles .pc-cut')
        const n = Math.min(5, await letters.count())
        if (n) await act(page, `activity letter tiles × ${n} (350 ms apart)`, 'FIXTURE', ['paper-tick'], async () => { for (let i = 0; i < n; i++) { await letters.nth(i).dispatchEvent('pointerdown'); await wait(350) } }, 400, 'each letter = one ladder step (i % 5)')
        else missingRow('activity letter tiles', 'FIXTURE', 'no .pc-word-tiles .pc-cut after solve')
        await wait(1200)
        await burst(page, 'activity letter tiles', 'FIXTURE', await centers(page, '.pc-word-tiles .pc-cut'))
      } else missingRow('activity right choice', 'FIXTURE', 'no answer in fixture course')
      result.activityCourse = word
    }
    await ctx.close()
  }
  // 지도(FIXTURE): 잠긴 섬 → 펄럭 · 열린 섬 → 사각 · 깃발 → 똑
  {
    const { ctx, page } = await open()
    const missing = await reach(page, 'map-fixture')
    if (missing) missingRow('map', 'FIXTURE', missing)
    else {
      const locked = page.locator('[data-papercut-screen=map] .pm-island:not([data-ready=true])').first()
      if (await locked.count()) await act(page, 'map locked island', 'FIXTURE', ['paper-flap'], () => locked.click({ force: true, timeout: 5000 }), 500, 'sfx + wobble call flap twice within 60 ms → one voice')
      else missingRow('map locked island', 'FIXTURE', 'no locked island')
      await wait(1200)
      const ready = page.locator('[data-papercut-screen=map] .pm-island[data-ready=true]').first()
      if (await ready.count()) await act(page, 'map open island (enter)', 'FIXTURE', ['paper-swish'], () => ready.click({ timeout: 5000 }), 1500)
      else missingRow('map open island', 'FIXTURE', 'no ready island')
      await wait(1200)
      const flags = page.locator('[data-papercut-screen=map] button.pm-flag')
      if (await flags.count()) await act(page, 'island unit flag', 'FIXTURE', ['paper-tick'], () => flags.first().click({ timeout: 5000 }), 500, 'wobble + sfxStep call tick twice within 60 ms → one voice')
      else missingRow('island unit flag', 'FIXTURE', 'no button.pm-flag inside island')
    }
    await ctx.close()
  }
  // 하루 마침(FIXTURE): 핍 → 펄럭 + 인사 · 낱말 꼬리표 → 똑
  {
    const { ctx, page } = await open()
    const missing = await reach(page, 'complete-fixture')
    if (missing) missingRow('complete', 'FIXTURE', missing)
    else {
      await wait(1500)
      const pip = page.locator('[data-papercut-screen=complete] .pc-complete-pip').first()
      if (await pip.count()) await act(page, 'complete Pip (hello)', 'FIXTURE', ['paper-flap'], () => pip.click({ timeout: 5000 }), 700)
      else missingRow('complete Pip', 'FIXTURE', 'no .pc-complete-pip')
      await wait(1200)
      const tags = page.locator('[data-papercut-screen=complete] .pc-complete-met-word .pc-cutletter')
      if (await tags.count()) await act(page, 'complete word tag', 'FIXTURE', ['paper-'], () => tags.first().dispatchEvent('pointerdown'), 500)
      else missingRow('complete word tag', 'FIXTURE', 'no .pc-complete-met-word .pc-cutletter')
    }
    await ctx.close()
  }
  for (const [name, set] of Object.entries(steps)) result.ladder[name] = [...set].sort()
  result.ladderPass = Object.values(steps).some(set => [0, 1, 2, 3, 4].every(k => set.has(k)))
  return result
}

/* ---------- 상태 캡처(1194×834) — 정지 화면이 놓치는 움직임·상태를 독립 채점자가 보도록 ---------- */
/** 소리 대역: play() 는 바로 풀리고 1.5초 뒤 끝난다(headless 소리 장치와 무관하게 「말하는 중」 상태를 재현). */
const STUB_AUDIO = () => {
  const w = window as any
  w.__pcxPlays = []
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    w.__pcxPlays.push({ t: performance.now(), src: (this.currentSrc || this.src || '').split('/').pop()?.split('?')[0] ?? '' })
    window.setTimeout(() => { this.onended?.(new Event('ended')); this.dispatchEvent(new Event('ended')) }, 1500)
    return Promise.resolve()
  }
  HTMLMediaElement.prototype.pause = function () { /* 대역: 멈출 소리가 없다 */ }
}

/** 움직임 줄이기가 켜져 있지 않은지: html[data-reduced-motion] · 미디어 쿼리 · 저장된 설정(localStorage 의 motion/reduce 키) */
function motionProbe() {
  const stored: Record<string, string> = {}
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/motion|reduce|calm/i.test(k)) stored[k] = String(localStorage.getItem(k)).slice(0, 40) } } catch { /* 저장소를 못 읽으면 비워 둔다 */ }
  const attr = document.documentElement.getAttribute('data-reduced-motion')
  const media = matchMedia('(prefers-reduced-motion: reduce)').matches
  return { htmlDataReducedMotion: attr, prefersReduced: media, stored, ok: attr !== 'on' && !media && !Object.values(stored).some(v => /on|true|reduce/i.test(v)) }
}

/** 두 사진의 한 영역에서 달라진 픽셀 비율(%) — 채널 차이가 24 를 넘으면 다른 픽셀 */
async function regionDiff(a: string, b: string, box: { left: number; top: number; width: number; height: number }) {
  const read = (file: string) => sharp(file).extract(box).removeAlpha().raw().toBuffer()
  const [x, y] = await Promise.all([read(a), read(b)])
  let changed = 0
  for (let i = 0; i < x.length; i += 3) if (Math.abs(x[i]! - y[i]!) > 24 || Math.abs(x[i + 1]! - y[i + 1]!) > 24 || Math.abs(x[i + 2]! - y[i + 2]!) > 24) changed++
  return +(changed / (x.length / 3) * 100).toFixed(2)
}

async function captureStates(newContext: (opts?: any) => Promise<any>) {
  const dir = path.join(OUT, 'states')
  mkdirSync(dir, { recursive: true })
  const rows: { file: string; shows: string; source: string; ok: boolean; note?: string }[] = []
  let pipDiff: { box: any; percent: number } | null = null
  let motion: any = null
  const skip = (file: string, shows: string, source: string, note: string) => { rows.push({ file, shows, source, ok: false, note }) }
  const shot = async (page: any, file: string, shows: string, source: string, note?: string) => {
    await page.screenshot({ path: path.join(dir, file) })
    rows.push({ file, shows, source, ok: true, note })
  }
  const until = (page: any, selector: string, timeout: number) => page.waitForSelector(selector, { timeout, state: 'attached' }).then(() => true, () => false)
  const fresh = async () => {
    const ctx = await newContext()
    await ctx.addInitScript(STUB_AUDIO)
    const page = await ctx.newPage()
    page.setDefaultTimeout(60_000)
    return { ctx, page }
  }

  // 활동(FIXTURE): 가리키기 → 나팔새 말하기 → 틀림 접힘 → 맞음 장면 변화
  {
    const { ctx, page } = await fresh()
    const missing = await reach(page, 'activity-fixture')
    if (missing) skip('activity-*.png', 'activity states', 'FIXTURE', missing)
    else {
      const pointed = await until(page, '.pc-guide[data-pip=point]', 9000)
      if (pointed) await shot(page, 'activity-pointing.png', 'Pip points at the stump (start / idle prompt)', 'FIXTURE')
      else skip('activity-pointing.png', 'Pip pointing', 'FIXTURE', 'data-pip=point never set')
      await wait(1800) // 시작 안내 소리(대역 1.5초)가 끝나기를
      await page.locator('.pc-choice-replay').first().click()
      const speaking = await until(page, '.pc-choice-replay[data-speaking=true]', 3000)
      await wait(300)
      if (speaking) await shot(page, 'activity-speaking.png', 'HornBird sings (sound waves), Pip leans in to listen', 'FIXTURE + audio stub')
      else skip('activity-speaking.png', 'HornBird speaking', 'FIXTURE + audio stub', 'data-speaking never true')
      await wait(1600)
      const root = page.locator('[data-fixture-only]')
      const wrong = await root.getAttribute('data-fixture-wrong'), right = await root.getAttribute('data-fixture-answer')
      if (wrong) {
        await page.locator(`.pc-standee[aria-label="${wrong}"]`).first().click()
        await wait(180)
        const shaking = await until(page, '.pc-guide[data-pip=shake]', 300)
        await shot(page, 'activity-wrong.png', 'Wrong choice mid-fold, Pip shakes head', 'FIXTURE', shaking ? undefined : 'Pip not in shake state at capture time')
        await wait(1800)
      } else skip('activity-wrong.png', 'wrong choice', 'FIXTURE', 'fixture course has no wrong choice label')
      if (right) {
        await shot(page, 'activity-before-correct.png', 'Just before the right choice: choices standing, wrong one folded', 'FIXTURE')
        const clickedAt: number = await page.evaluate(() => performance.now())
        await page.locator(`.pc-standee[aria-label="${right}"]`).first().click()
        await wait(900)
        const cheer = await until(page, '.pc-guide[data-pip=cheer]', 300)
        const note = cheer ? undefined : 'Pip not in cheer state at capture time'
        await shot(page, 'activity-after-correct.png', '900 ms after the right choice: scene changes, letter tiles stand up, Pip cheers', 'FIXTURE', note)
        writeFileSync(path.join(dir, 'activity-correct.png'), readFileSync(path.join(dir, 'activity-after-correct.png')))
        rows.push({ file: 'activity-correct.png', shows: 'same as activity-after-correct.png (round-1 name)', source: 'FIXTURE', ok: true, note })
        // 글자가 다 선 뒤 낱말 소리 한 번 — 화면이 「말하는 중」 표식(data-speaking=true)을 켠 때를 기다려 250ms 뒤에 찍는다.
        const speaking = await page.waitForSelector('.pc-choice .pc-word-tiles[data-speaking="true"]', { timeout: 6000 }).then(() => true, () => false)
        if (speaking) {
          const at: number = await page.evaluate(() => performance.now())
          await wait(250)
          await shot(page, 'activity-word-speaking.png', 'After the right answer: cut letters act while the word audio plays (+250 ms)', 'FIXTURE + audio stub',
            `letters marked speaking ${Math.round(at - clickedAt)} ms after the tap`)
        } else skip('activity-word-speaking.png', 'word audio after letters stand', 'FIXTURE + audio stub', 'letters never marked data-speaking=true within 6 s after the right answer')
      } else skip('activity-correct.png', 'right choice', 'FIXTURE', 'fixture course has no answer label')
    }
    await ctx.close()
  }
  // 홈(실제 경로): 돌 위 물건 소리 · 오늘의 책 펄럭
  {
    const { ctx, page } = await fresh()
    const missing = await reach(page, 'home')
    if (missing) skip('home-*.png', 'home states', 'real-route', missing)
    else {
      // 누르지 않고 1.5초 간격 두 장 — 핍 영역 픽셀 차이로 「살아 있음」을 보인다
      await wait(1500)
      motion = await page.evaluate(motionProbe)
      await shot(page, 'home-idle-a.png', 'Home at rest, no tap (frame A)', 'real-route')
      await wait(1500)
      await shot(page, 'home-idle-b.png', 'Home at rest, no tap, 1.5 s after A (frame B)', 'real-route')
      const box = await page.evaluate(() => {
        const el = document.querySelector('[data-papercut-screen=home] .ph-pip, [data-papercut-screen=home] [data-pip-pose]')
        if (!el) return null
        const r = el.getBoundingClientRect()
        const left = Math.max(0, Math.floor(r.left)), top = Math.max(0, Math.floor(r.top))
        return { left, top, width: Math.min(innerWidth - left, Math.ceil(r.width)), height: Math.min(innerHeight - top, Math.ceil(r.height)) }
      })
      if (box && box.width > 4 && box.height > 4) {
        pipDiff = { box, percent: await regionDiff(path.join(dir, 'home-idle-a.png'), path.join(dir, 'home-idle-b.png'), box) }
        rows[rows.length - 1]!.note = `Pip region ${box.width}×${box.height} at (${box.left},${box.top}): ${pipDiff.percent}% pixels changed vs A`
      } else rows[rows.length - 1]!.note = 'no .ph-pip on home — Pip diff not measured'
      const stone = page.locator('[data-papercut-screen=home] .ph-stone-tap').first()
      if (await stone.count()) {
        await stone.click()
        await wait(300)
        const singing = await until(page, '[data-papercut-screen=home] [data-singing]', 300)
        await shot(page, 'home-pip-listen.png', 'Stone object sings while its sound plays (playingAudio set)', 'real-route + audio stub', singing ? undefined : 'no [data-singing] seen at capture time')
      } else skip('home-pip-listen.png', 'home playingAudio', 'real-route', 'no tappable stone (.ph-stone-tap) on this home')
      await wait(1800)
      const book = page.locator('[data-papercut-screen=home] [data-destination=today-book-scene]').first()
      if (await book.count()) {
        const url = page.url()
        await book.click()
        await wait(150)
        if (page.url() === url) await shot(page, 'book-open.png', "Today's book mid-tap flutter on home", 'real-route')
        else skip('book-open.png', "today's book flutter", 'real-route', 'tap navigates')
      } else skip('book-open.png', "today's book flutter", 'real-route', 'no [data-destination=today-book-scene] on home')
    }
    await ctx.close()
  }
  // 마침(실제 경로, 오늘 마친 것 없음)
  {
    const src = path.join(OUT, 'complete-1194x834.png')
    if (existsSync(src)) {
      writeFileSync(path.join(dir, 'complete-empty.png'), readFileSync(src))
      rows.push({ file: 'complete-empty.png', shows: '/kids/complete with nothing completed', source: 'real-route (copy of complete-1194x834.png)', ok: true })
    } else {
      const { ctx, page } = await fresh()
      const missing = await reach(page, 'complete')
      if (missing) skip('complete-empty.png', '/kids/complete empty', 'real-route', missing)
      else await shot(page, 'complete-empty.png', '/kids/complete with nothing completed', 'real-route')
      await ctx.close()
    }
  }
  // 지도(FIXTURE): 잠긴 섬 엿보기 · 섬 안
  {
    const { ctx, page } = await fresh()
    const missing = await reach(page, 'map-fixture')
    if (missing) skip('map-*.png', 'map states', 'FIXTURE', missing)
    else {
      const locked = page.locator('[data-papercut-screen=map] .pm-island:not([data-ready=true])').first()
      if (await locked.count()) {
        await locked.click({ force: true })
        await wait(400)
        await shot(page, 'map-peek.png', 'Locked island tapped: peeks out of its cloud', 'FIXTURE')
      } else skip('map-peek.png', 'locked island peek', 'FIXTURE', 'no locked island')
      await wait(1200)
      const ready = page.locator('[data-papercut-screen=map] .pm-island[data-ready=true]').first()
      if (await ready.count()) {
        await ready.click()
        await settle(page, 1500)
        await shot(page, 'island.png', 'Island interior: mountain path with unit flags', 'FIXTURE')
      } else skip('island.png', 'island interior', 'FIXTURE', 'no ready island')
    }
    await ctx.close()
  }
  const md = [
    '# Play papercut — state captures (1194×834)', '',
    'Still shots at rest miss motion and state, so each file here is captured mid-state.',
    'FIXTURE = real components with local data (no auth, no DB). "audio stub" = HTMLMediaElement.play resolves at once and ends after 1.5 s, so the speaking state shows without a sound device.',
    'The read-only guard stays on: every same-origin request that is not GET/HEAD is blocked.', '',
    `Pip lives: ${pipDiff ? `${pipDiff.percent}% of the Pip region (${pipDiff.box.width}×${pipDiff.box.height}) changed between home-idle-a.png and home-idle-b.png (1.5 s apart, no tap; a pixel counts when any channel moves > 24)` : 'not measured'}.`,
    `Reduced motion in this context: ${motion ? `${motion.ok ? 'off' : 'ON'} (html[data-reduced-motion]=${motion.htmlDataReducedMotion ?? 'none'}, prefers-reduced-motion=${motion.prefersReduced}, stored=${JSON.stringify(motion.stored)})` : 'not checked'}.`, '',
    '| file | shows | source | note |', '| --- | --- | --- | --- |',
    ...rows.map(r => `| ${r.ok ? r.file : `(skipped) ${r.file}`} | ${r.shows} | ${r.source} | ${r.note ?? ''} |`), '',
    'Regenerate: `cd apps/web && node tests/e2e/play-papercut.check.ts --only=states` (PAPERCUT_OUT changes the output root).',
  ]
  writeFileSync(path.join(dir, 'README.md'), md.join('\n') + '\n')
  return { rows, pipDiff, motion }
}

/* ---------- 실행 ---------- */
// --report-only: 브라우저 없이 checks.json 에서 표만 다시 쓴다.
const report: any = args.has('--report-only') ? JSON.parse(readFileSync(path.join(OUT, 'checks.json'), 'utf8')) : { base: BASE, startedAt: new Date().toISOString(), mode: FIXTURES_ONLY ? 'fixtures-only' : 'real-routes + fixtures', gameart: GAMEART, notes: [] as string[], blocked: [] as string[], screens: {}, switchOff: {}, portrait: [] }
const browser = args.has('--report-only') ? null : await chromium.launch()
if (browser) try {
  // --fixtures-only: 로그인하지 않는다(고정 화면은 인증·DB 없이 그린다). 읽기 전용 막음은 그대로 건다.
  const { state, notes } = FIXTURES_ONLY ? { state: undefined, notes: ['fixtures-only: no login, no real routes'] } : await login(browser)
  report.notes.push(...notes)
  const newContext = async (opts: any = {}) => {
    const ctx = await browser.newContext({ ...(state ? { storageState: state } : {}), hasTouch: true, viewport: VIEWPORTS[0], ...opts })
    await readOnly(ctx, report.blocked)
    return ctx
  }

  const only = [...args].find(a => a.startsWith('--only='))?.slice(7).split(',')
  const RUN: (Screen | Fixture)[] = FIXTURES_ONLY ? FIXTURES_ONLY_RUN : [...SCREENS, 'activity-fixture', 'complete-fixture', 'map-fixture']
  for (const screen of RUN) {
    if (only && !only.includes(screen)) continue
    // 고정 화면(fixture)은 늘 함께 잰다(읽기 전용 계정은 진행 상태를 만들 수 없다: 보기 단계 · 하루 마침 · 섬 목록). --no-fixtures 로 끈다.
    if (screen.endsWith('-fixture') && args.has('--no-fixtures') && !FIXTURES_ONLY) continue
    const entry: any = report.screens[screen] = { source: screen.endsWith('-fixture') ? 'FIXTURE (esbuild real components, local data, no DB)' : 'real-route', viewports: {} }
    const ctx = await newContext()
    const page = await ctx.newPage()
    page.setDefaultTimeout(60_000)
    entry.pageErrors = []
    page.on('pageerror', (error: Error) => { if (entry.pageErrors.length < 5) entry.pageErrors.push(String(error.message).slice(0, 200)) })
    const client = await ctx.newCDPSession(page)
    log(`${screen}: reach`)
    const missing = await reach(page, screen)
    for (const viewport of missing ? [VIEWPORTS[0]] : VIEWPORTS) {
      const key = `${viewport.width}x${viewport.height}`
      await page.setViewportSize(viewport); await settle(page, 1200)
      if (missing) { entry.viewports[key] = { missing }; await page.screenshot({ path: path.join(OUT, `${screen}-${key}.png`) }); continue }
      log(`${screen} ${key}: measure`)
      if (screen === 'activity' && viewport === VIEWPORTS[0]) {
        // 시작을 눌러 본다 — 기록(beginCourse)은 막혀 있다. 보기 단계에 닿는지 기록만 한다.
        const start = page.locator('[data-papercut-screen=activity] button[aria-label="안내 듣고 활동 시작"], [data-papercut-screen=activity] .kids-start')
        entry.stage = 'invitation'
        if (await start.count()) {
          await start.first().click().catch(() => {})
          await settle(page, 2500)
          const choices = await page.locator('[data-papercut-screen=activity] [data-choice-state], [data-papercut-screen=activity] .kids-answer').count()
          entry.stage = choices ? 'choices' : 'invitation (begin blocked: read-only)'
        }
      }
      if (screen === 'activity-fixture') entry.stage = await page.locator('[data-papercut-screen=activity] [data-choice-state], [data-papercut-screen=activity] .kids-answer').count() ? 'choices' : 'no choices'
      if (screen === 'book-fixture') entry.stage = await page.locator('[data-papercut-screen=activity] [data-papercut-book]').count() ? 'paper book' : 'no [data-papercut-book] (game art off → old book view)'
      // 캡처에 키보드 초점 테가 남지 않게(앞 단계 누름이 남긴 초점) — 초점 검사는 아래 focusCheck 가 따로 한다
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
      await page.screenshot({ path: path.join(OUT, `${screen}-${key}.png`) })
      const dom = await page.evaluate(domMeasure, rootOf(screen))
      const fonts = await platformFonts(page, client)
      const shot = await rawShot(page)
      const colors = dominantColors(shot)
      const saturation: any = pressableSaturation(shot, dom.pressables)
      // 원인 나누기: 지금 누름 단위 + 예전에 셌던 앞풀을 더한 Δ · 지금/다음 자리와 잠긴 자리 각각의 채도
      const g = dom.satGroups
      saturation.split = {
        withFormerFrontGrass: g.formerFrontGrass.length ? (() => { const r = pressableSaturation(shot, [...dom.pressables, ...g.formerFrontGrass]); return r.pressable === null ? null : +(r.pressable - r.background).toFixed(3) })() : null,
        now: groupSaturation(shot, g.now),
        next: groupSaturation(shot, g.next),
        locked: groupSaturation(shot, g.locked),
        luma: { now: groupLuma(shot, g.now), next: groupLuma(shot, g.next), locked: groupLuma(shot, g.locked) },
      }
      const art = artConsistency(dom.rasters, dom.tempSvgs, dom.flats)
      const contrastResult = await contrast(page, dom.texts)
      const focus = await focusCheck(page, rootOf(screen))
      const v: any = {
        rects: dom.rects.length, rectList: dom.rects.slice(0, 12),
        lucide: dom.lucide.length, lucideList: dom.lucide.slice(0, 8),
        fonts: fonts.used, badFonts: fonts.bad.slice(0, 8),
        hangul: dom.hangul.length, hangulList: dom.hangul.slice(0, 8),
        numerals: dom.numerals.length, numeralList: dom.numerals.slice(0, 10),
        colors, dominant: colors.length, saturation, art,
        touchSmall: dom.touch.small, touchTotal: dom.touch.total,
        focus, contrast: { checked: contrastResult.checked, fails: contrastResult.fails.slice(0, 10), failCount: contrastResult.fails.length },
      }
      entry.viewports[key] = v
      // 책: 본문 문장이 있는 장면까지 넘겨 그 캡처를 따로 남긴다(첫 장면은 제목 그림이라 글 띠가 없다 · 독립 채점 r3)
      if (screen === 'book-fixture') {
        for (let i = 0; i < 4 && !(await page.locator('[data-papercut-screen=activity] .pb-line').count()); i++) {
          const next = page.locator('[data-papercut-screen=activity] .pb-tools .kids-next').first()
          if (!await next.count()) break
          await next.click().catch(() => {})
          await settle(page, 1200)
        }
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
        v.lineShot = await page.locator('[data-papercut-screen=activity] .pb-line').count() > 0
        if (v.lineShot) await page.screenshot({ path: path.join(OUT, `${screen}-${key}-line.png`) })
      }
    }
    if (!missing && !args.has('--skip-taps')) {
      log(`${screen}: taps`)
      await page.setViewportSize(VIEWPORTS[0]); await settle(page, 1000)
      entry.viewports['1194x834'].taps = await tapCheck(page, screen, () => reach(page, screen))
    }
    await ctx.close()
    log(`${screen}: reduced motion + switch`)
    // 움직임 줄이기(기본 크기)
    {
      const ctx = await newContext({ reducedMotion: 'reduce' })
      const page = await ctx.newPage()
      const missing = await reach(page, screen)
      entry.reducedMotion = missing ? { missing } : { parallax: await page.evaluate((s: string) => (document.querySelector(`[data-papercut-screen=${s}]`) as HTMLElement | null)?.dataset.parallax ?? null, rootOf(screen)), moving: await page.evaluate(reducedAnimations) }
      await ctx.close()
    }
    // 스위치 끔 + 옛/새 나란히
    // 지도·섬·홈·나무 고정 화면은 종이 컴포넌트를 바로 그린다(옛/새 스위치는 KidsApp 에 있다) — 스위치 끔 비교는 하지 않는다.
    if (!['map-fixture', 'island-fixture', 'home-fixture', 'tree-fixture'].includes(screen)) {
      const ctx = await newContext()
      const page = await ctx.newPage()
      await reach(page, screen === 'map' ? 'home' : screen, true)
      const oldShot = await page.screenshot({ path: path.join(OUT, `classic-${screen}.png`) })
      const papercutLeft = await page.locator('[data-papercut-screen]').count()
      const oldWorld = await page.locator('.kids-world, main').count()
      const reset = screen.endsWith('-fixture') ? fixtureUrl(fixtureScene(screen), 'default') : `${BASE}${screen === 'activity' ? '/kids/course' : screen === 'complete' ? '/kids/complete' : '/kids'}?play_art=default`
      await page.goto(reset, { timeout: 300_000 }); await settle(page, 1500)
      const back = await page.locator('[data-papercut-screen]').count()
      report.switchOff[screen] = { classicHasPapercut: papercutLeft, classicHasOldMain: oldWorld > 0, defaultRestoresPapercut: back > 0, oldUsedFor: screen === 'map' ? 'classic home (map lives on home)' : screen }
      const newPath = path.join(OUT, `${screen}-1194x834.png`)
      if (existsSync(newPath) && !entry.viewports['1194x834']?.missing) {
        const gap = 24, w = VIEWPORTS[0].width, h = VIEWPORTS[0].height
        await sharp({ create: { width: w * 2 + gap, height: h, channels: 3, background: '#ffffff' } })
          .composite([{ input: oldShot, left: 0, top: 0 }, { input: newPath, left: w + gap, top: 0 }]).png().toFile(path.join(OUT, `compare-${screen}.png`))
      }
      await ctx.close()
    }
  }

  // 상태 캡처
  // --fixtures-only: 상태 캡처·소리·세로·동영상은 실제 경로(/kids)를 쓰므로 건너뛴다.
  if (!FIXTURES_ONLY && (!only || only.includes('states'))) { log('states'); report.states = await captureStates(newContext) }
  // 소리(§9)
  if (!FIXTURES_ONLY && (!only || only.includes('sound'))) { log('sound'); report.sound = await soundCheck(newContext) }

  // 세로·휴대폰 — 돌림 안내만
  for (const viewport of only || FIXTURES_ONLY ? [] : PORTRAITS) {
    const ctx = await newContext({ viewport })
    const page = await ctx.newPage()
    await page.goto(`${BASE}/kids`, { timeout: 300_000 }); await settle(page, 1500)
    const r = await page.evaluate(() => {
      const gate = document.querySelector('.play-rotate-gate')
      const gateShown = !!gate && getComputedStyle(gate).display !== 'none'
      const roots = [...document.querySelectorAll('[data-papercut-screen], main')]
      const leaking = roots.filter(el => getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0).map(el => el.getAttribute('data-papercut-screen') ?? el.className.toString().slice(0, 30))
      return { gateShown, leaking }
    })
    report.portrait.push({ viewport: `${viewport.width}x${viewport.height}`, ...r, pass: r.gateShown && r.leaking.length === 0 })
    await page.screenshot({ path: path.join(OUT, `portrait-${viewport.width}x${viewport.height}.png`) })
    await ctx.close()
  }

  // 동영상: 홈 → 지도 → 섬 안 → 활동 → 마침
  if (!args.has('--skip-video') && !only && !FIXTURES_ONLY) {
    const videoDir = path.join(OUT, '.video')
    rmSync(videoDir, { recursive: true, force: true })
    const ctx = await newContext({ recordVideo: { dir: videoDir, size: VIEWPORTS[0] } })
    const page = await ctx.newPage()
    const flow: string[] = []
    // 실제 경로로 닿지 못하는 단계는 fixture 로 이어 찍고, 흐름 기록에 그렇게 적는다.
    flow.push(`home: ${await reach(page, 'home') ?? 'real'}`); await wait(2000)
    const videoMotion = await page.evaluate(motionProbe).catch(() => null)
    const boat = page.locator('[data-papercut-screen=home] [data-destination=map]')
    if (await boat.count()) { await boat.first().click(); await settle(page, 2500); flow.push('map: real') }
    else { await page.locator('[data-papercut-screen=home] [data-react=boat]').first().click().catch(() => {}); await wait(800); flow.push(`map: FIXTURE (${await reach(page, 'map-fixture') ?? 'ok'})`) }
    await wait(1500)
    const island = page.locator('[data-papercut-screen=map] .pm-island[data-ready=true]')
    if (await island.count()) { await island.first().click(); await settle(page, 2500); flow.push('island: ok') } else flow.push('island: none ready')
    const realActivity = report.screens.activity && report.screens.activity.stage === 'choices'
    const act = realActivity ? await reach(page, 'activity') : await reach(page, 'activity-fixture')
    flow.push(`activity: ${realActivity ? 'real' : 'FIXTURE'} (${act ?? 'ok'})`); await wait(1500)
    const choice = page.locator('[data-papercut-screen=activity] [data-choice-state]')
    for (let k = 0; k < Math.min(2, await choice.count()); k++) { await choice.nth(k).click().catch(() => {}); await wait(1500) }
    flow.push(`complete: real (${await reach(page, 'complete') ?? 'ok'})`); await wait(2000)
    flow.push(`complete: FIXTURE day-complete (${await reach(page, 'complete-fixture') ?? 'ok'})`); await wait(3000)
    const video = page.video()
    await ctx.close()
    const src = video ? await video.path() : null
    if (src) { renameSync(src, path.join(OUT, 'flow.webm')); rmSync(videoDir, { recursive: true, force: true }) }
    report.video = { file: 'flow.webm', flow, motion: videoMotion }
  }
} finally {
  await browser!.close()
}

/* ---------- 판정 + 표 ---------- */
report.finishedAt = new Date().toISOString()
report.blockedCount = report.blockedCount ?? report.blocked.length
report.blocked = [...new Set(report.blocked)]
const cell = (ok: boolean | null, text: string) => `${ok === null ? '—' : ok ? 'PASS' : 'FAIL'} ${text}`
const summary: any = {}
for (const screen of Object.keys(report.screens)) {
  const entry = report.screens[screen]
  const vps = Object.entries(entry.viewports) as [string, any][]
  const live = vps.filter(([, v]) => !v.missing)
  const def = entry.viewports['1194x834'] ?? {}
  const max = (f: (v: any) => number) => live.length ? Math.max(...live.map(([, v]) => f(v))) : null
  summary[screen] = {
    reached: live.length ? `${live.length}/4${entry.stage ? ` (${entry.stage})` : ''}` : `0/4`,
    rects: max(v => v.rects), lucide: max(v => v.lucide), badFonts: max(v => v.badFonts.length), hangul: max(v => v.hangul),
    taps: def.taps ? `${def.taps.reacted}/${def.taps.total} (${def.taps.ratio})` : null, tapRatio: def.taps?.ratio ?? null,
    numerals: max(v => v.numerals), dominant: max(v => v.dominant),
    // 누름 채도 > 배경: 크기 하나라도 FAIL 이면 FAIL, 판정된 크기가 없으면 —(누름 상자 없음). 여유는 최악 크기의 (누름 − 배경).
    satPass: live.some(([, v]) => v.saturation?.pass === false) ? false : live.some(([, v]) => v.saturation?.pass === true) ? true : null,
    satMargin: (() => { const d = live.map(([, v]) => v.saturation).filter((x: any) => x && x.pressable !== null).map((x: any) => x.pressable - x.background); return d.length ? +Math.min(...d).toFixed(3) : null })(),
    artPass: def.art ? def.art.pass : null, artRasters: def.art?.rasterCount ?? null, artTemp: def.art?.tempSvgCount ?? null, artMixed: def.art ? def.art.mixed : null, artFlat: def.art?.flatCount ?? null,
    touchSmall: max(v => v.touchSmall.length), noRing: max(v => v.focus.noRing.length + v.focus.unreached.length),
    reduced: entry.reducedMotion?.moving ? entry.reducedMotion.moving.length : null,
    contrastFails: max(v => v.contrast.failCount),
    switchOff: report.switchOff[screen] && (live.length || screen.endsWith('-fixture')) ? report.switchOff[screen].classicHasPapercut === 0 && report.switchOff[screen].classicHasOldMain && report.switchOff[screen].defaultRestoresPapercut : null,
  }
}
report.summary = summary

// 화면마다 한 줄: 실제 경로로 닿으면 실제, 아니면 FIXTURE(이유는 각주).
const liveReal = (key: string) => { const e = report.screens[key]; return !!e && Object.values(e.viewports).some((v: any) => !v.missing) }
const realWhy = (key: string, route: string) => {
  const e = report.screens[key]
  if (!e) return `real ${route} not run in this pass`
  const miss = (Object.values(e.viewports).find((v: any) => v.missing) as any)?.missing
  return `real ${route}: ${miss ?? e.stage ?? 'reached'}`
}
const picks: { row: string; key: string; route: string; why?: string }[] = []
const choose = (row: string, real: string, route: string, fixture: string | null, realOk: boolean, fixtureWhy: string) => {
  if (realOk || !fixture || !report.screens[fixture]) picks.push({ row, key: real, route: 'real' })
  else picks.push({ row, key: fixture, route: 'FIXTURE', why: fixtureWhy })
  void route
}
const FIXTURE_ROWS: Record<string, string> = { 'home-fixture': 'home', 'map-fixture': 'map (sea)', 'island-fixture': 'island 1 (inside)', 'activity-fixture': 'activity (listen & choose)', 'complete-fixture': 'complete (day complete)', 'book-fixture': 'book (reading)', 'tree-fixture': 'English tree (home sheet)' }
if (FIXTURES_ONLY) {
  // 고정 화면만: 일곱 줄 모두 FIXTURE(로그인·실제 경로 없음 — 표 위 한 줄로 밝힌다)
  for (const key of FIXTURES_ONLY_RUN) if (report.screens[key]) picks.push({ row: FIXTURE_ROWS[key]!, key, route: 'FIXTURE' })
} else {
  choose('home', 'home', '/kids', null, true, '')
  choose('map (+ island)', 'map', '/kids → boat', 'map-fixture', liveReal('map'), realWhy('map', '/kids → boat'))
  choose('activity (listen & choose)', 'activity', '/kids/course', 'activity-fixture', liveReal('activity') && report.screens.activity?.stage === 'choices', realWhy('activity', '/kids/course'))
  // 읽기 전용 아이는 오늘 마친 코스가 없다 → 실제 /kids/complete 는 빈 날 화면이다(아래 별도 줄).
  choose('complete (day complete)', 'complete', '/kids/complete', 'complete-fixture', false, 'real /kids/complete: the read-only child has no course finished today, so it shows the empty view (own row below)')
  if (picks.at(-1)!.route === 'FIXTURE' && report.screens.complete) picks.push({ row: 'complete — empty day', key: 'complete', route: 'real' })
}
const notes: string[] = []
const artCell = (s: any) => s.artPass === undefined || (s.artPass === null && s.artRasters === null) ? '—' : cell(s.artPass, `${s.artMixed ? 'MIXED · ' : s.artRasters ? 'all-new · ' : 'not switched (0 raster) · '}${s.artRasters} raster · ${s.artTemp} temp SVG · ${s.artFlat ?? 0} flat`)
const satCell = (s: any) => s.satPass === undefined || (s.satPass === null && s.satMargin === null) ? '—' : cell(s.satPass, s.satMargin === null ? 'no pressables' : `Δ ${s.satMargin}`)
const rows = picks.map(p => {
  const s = summary[p.key]
  const route = p.route === 'real' ? 'real' : p.why ? `FIXTURE[^${notes.push(p.why)}]` : 'FIXTURE'
  if (!s) return `| ${p.row} | ${route} | not run | — | — | — | — | — | — | — | — | — | — | — | — |`
  return `| ${p.row} | ${route} | ${s.reached} | ${s.rects === null ? '—' : cell(s.rects === 0, String(s.rects))} | ${s.lucide === null ? '—' : cell(s.lucide === 0, String(s.lucide))} | ${s.badFonts === null ? '—' : cell(s.badFonts === 0, String(s.badFonts))} | ${s.hangul === null ? '—' : cell(s.hangul === 0, String(s.hangul))} | ${s.tapRatio === null ? '—' : cell(s.tapRatio >= 0.9, s.taps!)} | ${s.numerals === null ? '—' : cell(s.numerals <= 2, String(s.numerals))} | ${satCell(s)} | ${artCell(s)} | ${s.touchSmall === null ? '—' : cell(s.touchSmall === 0 && s.noRing === 0, `${s.touchSmall} small · ${s.noRing} no-ring`)} | ${s.reduced === null ? '—' : cell(s.reduced === 0, String(s.reduced))} | ${s.contrastFails === null ? '—' : cell(s.contrastFails === 0, String(s.contrastFails))} | ${s.switchOff === null ? '—' : cell(s.switchOff, '')} |`
})
report.rows = picks

// 세 갈래 비교: 옛 classic | 1차(round1/) | 2차(지금) — 화면마다 하나
const ROUND1 = process.env.PAPERCUT_ROUND1 ?? path.join(OUT_ROOT, 'round1')
const compares: string[] = []
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
for (const p of picks.filter(p => !p.row.includes('empty'))) {
  const root = rootOf(p.key)
  // 고정 화면만 실행: 화면 이름이 루트와 다를 수 있다(섬→지도 · 책→활동 · 나무→홈) — 그 화면 자신의 사진만 찾는다.
  const classic = (FIXTURES_ONLY ? [`classic-${p.key}.png`] : [`classic-${p.key}.png`, `classic-${root}.png`, ...(root === 'map' ? ['classic-home.png'] : [])]).map(f => path.join(OUT, f)).find(existsSync)
  const round1 = (FIXTURES_ONLY ? [`${p.key}-1194x834.png`] : [`${p.key}-1194x834.png`, `${root}-1194x834.png`, `${root}-fixture-1194x834.png`]).map(f => path.join(ROUND1, f)).find(existsSync)
  const round2 = path.join(OUT, `${p.key}-1194x834.png`)
  const panels = [
    { file: classic, label: `old classic${root === 'map' ? ' (home — classic has no map)' : ''}` },
    { file: round1, label: `round 1 (${round1 ? path.basename(round1) : 'missing'})` },
    { file: existsSync(round2) ? round2 : undefined, label: `round 2 — ${p.route === 'real' ? 'real' : 'FIXTURE'} (${path.basename(round2)})` },
  ]
  const W = 800, H = Math.round(W * VIEWPORTS[0].height / VIEWPORTS[0].width), band = 44, gap = 16
  const layers: any[] = []
  for (const [i, panel] of panels.entries()) {
    const left = i * (W + gap)
    const img = panel.file ? await sharp(panel.file).resize(W, H, { fit: 'contain', background: '#dddddd' }).png().toBuffer() : await sharp({ create: { width: W, height: H, channels: 3, background: '#cccccc' } }).png().toBuffer()
    const text = panel.file ? panel.label : `${panel.label} — no capture`
    layers.push({ input: img, left, top: band })
    layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${band}"><rect width="100%" height="100%" fill="#222"/><text x="14" y="29" font-family="Arial, sans-serif" font-size="20" fill="#fff">${esc(text)}</text></svg>`), left, top: 0 })
  }
  const out = `compare3-${FIXTURES_ONLY ? fixtureScene(p.key) : root}.png`
  await sharp({ create: { width: W * 3 + gap * 2, height: H + band, channels: 3, background: '#ffffff' } }).composite(layers).png().toFile(path.join(OUT, out))
  compares.push(`${out} (${p.row})`)
}

// 게임 그림 켬 | 끔 나란히 — 두 실행(gameart-on · gameart-off)이 모두 있으면 <OUT_ROOT>/compare-gameart-<화면>.png
const gameartCompares: string[] = []
if (OUT !== OUT_ROOT) {
  const onDir = path.join(OUT_ROOT, 'gameart-on'), offDir = path.join(OUT_ROOT, 'gameart-off')
  const W = 800, H = Math.round(W * VIEWPORTS[0].height / VIEWPORTS[0].width), band = 44, gap = 16
  for (const p of picks) {
    const files = [path.join(onDir, `${p.key}-1194x834.png`), path.join(offDir, `${p.key}-1194x834.png`)]
    if (!files.every(existsSync)) continue
    const layers: any[] = []
    for (const [i, file] of files.entries()) {
      const left = i * (W + gap)
      layers.push({ input: await sharp(file).resize(W, H, { fit: 'contain', background: '#dddddd' }).png().toBuffer(), left, top: band })
      layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${band}"><rect width="100%" height="100%" fill="#222"/><text x="14" y="29" font-family="Arial, sans-serif" font-size="20" fill="#fff">${esc(`game art ${i ? 'off' : 'on'} — ${p.row}`)}</text></svg>`), left, top: 0 })
    }
    const out = `compare-gameart-${fixtureScene(p.key)}.png`
    await sharp({ create: { width: W * 2 + gap, height: H + band, channels: 3, background: '#ffffff' } }).composite(layers).png().toFile(path.join(OUT_ROOT, out))
    gameartCompares.push(out)
  }
}

// 원화 일치(1194×834): 래스터마다 GAME_ASSETS · 원장 판정, 아직 임시 SVG 인 자리
const artMd = [
  '## 원화 일치(1194×834)', '',
  `GAME_ASSETS: ${ART.assetsNote ?? `${ART.assetKeys.size} keys`} · ledger(art-src/game/ledger.json): ${ART.ledgerNote ?? `${ART.ledger!.size} entries`}. 래스터 = svg.pc-art-raster[data-raster] · img[data-game-layer]. 임시 SVG = 보이는 svg.pc-art[data-papercut-art]:not(.pc-art-raster).`, '',
  '| 화면 | 판정 | 래스터(이름 · 판정) | GAME_ASSETS 에 없음 | 원장 pass 아님 | 임시 SVG 자리(이름 ×수) | 평면 조각(§2 · 수: 앞 40개) |', '| --- | --- | --- | --- | --- | --- | --- |',
  ...picks.map(p => {
    const a = report.screens[p.key]?.viewports['1194x834']?.art
    if (!a) return `| ${p.row} | — | not measured | — | — | — | — |`
    const rasters = a.rasters.map((r: any) => `${r.key}${r.verdict ? `[${r.verdict}]` : ''}${r.visible ? '' : ' (hidden)'}`).join(', ') || '없음'
    const temp = Object.entries(a.tempSvgs).map(([k, v]) => `${k} ×${v}`).join(', ') || '없음'
    return `| ${p.row} | ${a.pass === null ? `— (${a.ledger})` : a.pass ? 'PASS' : 'FAIL'} | ${rasters} | ${a.notInAssets.join(', ') || '—'} | ${ART.ledger ? a.notPass.join(', ') || '—' : a.ledger} | ${a.tempSvgCount}: ${temp} | ${a.flatCount ?? 0}: ${(a.flats ?? []).join(', ').replace(/\|/g, '/') || '없음'} |`
  }),
]

// 누름 채도 원인 나누기(r7) — PASS 가 그림(화소)을 바꿔서인지, 잰 대상(누름 상자)을 바꿔서인지
const satMd = [
  '## 누름 채도 — 원인 나누기(1194×834)', '',
  '- Δ = 누름 상자 안 평균 채도 − 화면 전체 평균 채도. 「앞풀을 그대로 셌다면」 = r6 에서 누름 단위에서 뺀 홈 앞풀(.ph-game-front · pointer-events:none 이라 실제로 누를 수 없음)을 다시 더한 Δ — 이 값도 > 0 이면 PASS 는 그림(색종이 이름표·물들임)으로 얻은 것이고, ≤ 0 이면 잰 대상을 바꿔 얻은 것이다.',
  '- 길 안내 순서 = 지금 자리 > 다음 자리 > 잠긴 자리 채도인가(r6 그림 채점 「잠긴 돌이 지금/다음보다 진함」). 바다 뒤에 숨겨 데운 섬 1(data-map-view=island-warm)의 자리는 보이지 않으므로 세지 않는다.', '',
  '- 밝기 순서(r8) = 자리 돌 안쪽 L* 와 같은 높이 양옆 길 띠 L* 의 차 ΔL*(자리별 평균). 다음 자리 ΔL* ≥ 12 이고 잠긴 자리 ΔL* 보다 크면 PASS — 다음 자리가 길·잠긴 돌보다 밝기로도 띈다. 지금 자리는 핍이 올라서 있어 참고값이다.', '',
  '| 화면 | Δ(지금 누름 단위) | 앞풀을 그대로 셌다면 Δ | 원인 | 지금 자리 채도 | 다음 자리 채도 | 잠긴 자리 채도 | 길 안내 순서(지금 > 다음 > 잠김) | 밝기 ΔL*(돌/길) 지금 · 다음 · 잠김 | 밝기 순서(다음 ≥ 12 · 다음 > 잠김) |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...picks.map(p => {
    const sat = report.screens[p.key]?.viewports['1194x834']?.saturation
    if (!sat || sat.pressable === null) return `| ${p.row} | — | — | — | — | — | — | — | — | — |`
    const d = +(sat.pressable - sat.background).toFixed(3)
    const sp = sat.split ?? {}
    const g = sp.withFormerFrontGrass
    const why = g === null || g === undefined ? '잰 대상 바뀜 없음 — 화소(그림) 변화만'
      : d > 0 && g > 0 ? `PASS 는 그림(앞풀을 세도 Δ ${g}) · 여유 중 +${(d - g).toFixed(3)} 은 잰 대상을 바꾼 몫`
      : d > 0 ? `잰 대상을 바꿔 얻은 PASS(앞풀을 세면 Δ ${g} FAIL)` : 'FAIL'
    const nums = [sp.now, sp.next, sp.locked]
    const order = nums.some(v => v === null || v === undefined) ? (sp.locked == null ? '—' : 'FAIL(지금·다음 자리 없음)') : sp.now > sp.next && sp.next > sp.locked ? 'PASS' : 'FAIL'
    const L = sp.luma ?? {}
    const lc = (v: any) => v ? `${v.dL}(${v.stone}/${v.path})` : '—'
    const lumaOrder = !L.next ? (L.locked ? 'FAIL(다음 자리 없음)' : '—') : L.next.dL >= 12 && (!L.locked || L.next.dL > L.locked.dL) ? 'PASS' : 'FAIL'
    return `| ${p.row} | ${d} | ${g ?? '—'} | ${why} | ${sp.now ?? '—'} | ${sp.next ?? '—'} | ${sp.locked ?? '—'} | ${order} | ${lc(L.now)} · ${lc(L.next)} · ${lc(L.locked)} | ${lumaOrder} |`
  }),
]

// 소리 표
const sound = report.sound
const soundMd = sound ? [
  '## 소리(§9)', '',
  `소스 변경 없이 소리 층을 감쌌다(OscillatorNode start/stop · AudioParam.setValueAtTime · HTMLMediaElement.play). 종이 소리 이름은 삼각파 음의 길이로, 사다리 칸은 기준 주파수 대비 배율(1 · 9/8 · 5/4 · 3/2 · 5/3)로 읽는다. 소리 장치 상태: ${sound.contextState ?? 'no synth voice heard'}.`, '',
  '| 어디(화면 · 요소) | 경로 | 기대 | 들린 소리(이름@칸 × 수) | 수 | 판정 | 메모 |', '| --- | --- | --- | --- | --- | --- | --- |',
  ...sound.rows.map((r: any) => `| ${r.where} | ${r.source} | ${r.expect} | ${Object.entries(r.sounds).map(([k, v]) => `${k} ×${v}`).join(', ') || '—'} | ${r.count} | ${r.pass === null ? '—' : r.pass ? 'PASS' : 'FAIL'} | ${r.note ?? ''} |`), '',
  `5음 사다리: ${Object.entries(sound.ladder).map(([k, v]) => `${k} 칸 ${(v as number[]).join('·')}`).join(' · ') || '—'} → ${sound.ladderPass ? 'PASS (한 소리가 0~4 다섯 칸 모두 났다)' : 'FAIL (다섯 칸을 다 듣지 못했다)'}`, '',
  `겹침 한도(1초 창 ≤ ${SFX_WINDOW_LIMIT}, 같은 이름 60ms 안 1번):`,
  ...sound.overlap.map((o: any) => `- ${o.where} (${o.source}): ${o.taps}번 25ms 간격 → 종이 소리 ${o.voices ?? 0}개, 1초 창 최대 ${o.maxPer1s ?? 0} → ${o.pass ? 'PASS' : 'FAIL'}${o.note ? ` (${o.note})` : ''}`),
] : ['## 소리(§9)', '', FIXTURES_ONLY ? '이번 실행에서 생략(--fixtures-only — 소리 검사는 실제 홈 경로를 쓴다).' : '이번 실행에서 생략(--only 에 sound 없음).']

writeFileSync(path.join(OUT, 'checks.json'), JSON.stringify(report, null, 2))
const md = [
  '# Play papercut — 자동 검사', '',
  `- base ${BASE} · ${report.finishedAt} · chromium · 값은 4 크기(1194×834·1024×768·1366×1024·960×600) 중 최악, 누름 반응은 1194×834`,
  `- 읽기 전용: 막은 쓰기 요청 ${report.blockedCount}건 (${report.blocked.slice(0, 6).join(', ')})`,
  `- 실행: \`cd apps/web && node tests/e2e/play-papercut.check.ts${argv.length ? ` ${argv.join(' ')}` : ''}\` · 게임 그림 ${GAMEART}(고정 화면 주소 &play_gameart=${GAMEART})${FIXTURES_ONLY ? ' · 고정 화면만(로그인·실제 경로 없음 — 모든 줄이 FIXTURE: 실제 컴포넌트 + 지역 자료, DB 없음)' : ''}`,
  '- 직사각형 0: 책·책장([data-papercut-book])과 그림 파일 자체(img[data-game-layer] · svg.pc-art-raster · image.pc-raster)는 빼고, 그것을 감싼 단추·꼬리표·틀은 잰다.',
  '- 누름 채도 > 배경: 보이는 누름 단위(button · a · [data-react] · [role=button]) 상자 안 평균 HSL 채도가 화면 전체 평균보다 높아야 한다(Δ = 최악 크기의 누름 − 배경; 화면 절반을 넘는 상자는 뺀다). 주된 색 목록은 아래에 참고로만 남긴다.', '',
  '| 화면 | 경로 | 닿음 | 직사각형 0 | lucide 0 | 글꼴 밖 0 | 한글 0 | 누름 반응 ≥90% | 숫자 ≤2 | 누름 채도 > 배경 | 원화 일치 | 터치 64·포커스 | 움직임 줄이기 | 대비 AA | 스위치 끔 |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...rows, '',
  ...notes.map((n, i) => `[^${i + 1}]: ${n}`), '',
  `세로·휴대폰: ${report.portrait.length ? report.portrait.map((p: any) => `${p.viewport} ${p.pass ? 'PASS' : `FAIL(gate ${p.gateShown}, leaking ${p.leaking.join('/')})`}`).join(' · ') : '생략'}`, '',
  '주된 색(1194×834, 참고 — 판정 아님): ' + picks.map(p => `${p.row} ${(report.screens[p.key]?.viewports['1194x834']?.colors ?? []).map((c: any) => `${c.color} ${Math.round(c.share * 100)}%`).join(' ')}`).join(' · '),
  '', `세 갈래 비교(옛 classic | 1차 | 2차): ${compares.join(' · ') || '없음'}`,
  `동영상: ${report.video ? `${report.video.file} — ${report.video.flow.join(' → ')}` : '생략'}`,
  `게임 그림 켬|끔 비교: ${gameartCompares.length ? gameartCompares.map(f => path.join(OUT_ROOT, f)).join(' · ') : OUT !== OUT_ROOT ? '다른 쪽(gameart-on/off) 실행이 아직 없다' : '해당 없음(--gameart 없이 실행)'}`,
  '', ...artMd,
  '', ...satMd,
  '', ...soundMd,
  '', '상세(위반 목록)는 checks.json 의 screens.<화면>.viewports.<크기> · 소리는 checks.json 의 sound.',
].join('\n')
writeFileSync(path.join(OUT, 'checks.md'), md + '\n')
console.log(md)
