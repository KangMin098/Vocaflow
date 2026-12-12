// apps/web/e2e/play-reward-loop.spec.ts
// UI FIXTURE ONLY — 실제 PlayGrowthTree(동료 돌보기·금화 상점·집·정원·탐험·박물관)를 고정 성장 기록으로 브라우저에 그려
// 보상 루프(금화 → 가구 구매 → 칸에 놓기 → 씨앗 심기)를 확인한다. 계정·DB·서버 없음(모든 요청을 route 로 채운다).
// 실행: pnpm exec playwright test -c e2e/play-reward-loop.config.ts
import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

/** 탭 이름 — 알림 점이 있으면 aria-label 이 「이벤트 — 받을 보상 3」 처럼 늘어나므로 앞머리로 맞춘다. */
const tabName = (label: string) => new RegExp(`^${label}( — |$)`)

const web = path.resolve(__dirname, '..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
const shotDir = path.join(root, 'output/play-reward-loop')
const MIME: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' }
let script: string, css: string
const TAB_SHOTS: [string, string][] = [['buddy', '동료'], ['home', '집'], ['garden', '정원'], ['market', '시장'], ['trip', '탐험'], ['museum', '박물관'], ['event', '이벤트']]

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string; path: string }[] }> }
  const shim = path.join(web, 'tests/e2e/fixtures/kids-curriculum-shims.tsx')
  // 다른 세션이 편집 중인 소스가 아직 없는 CSS 를 import 할 수 있다 — 빈 CSS 로 대신하고 기록한다(소스는 고치지 않는다)
  const missingCss = { name: 'missing-css', setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string; resolveDir: string }) => unknown) => void; onLoad: (o: { filter: RegExp; namespace: string }, f: () => unknown) => void }) {
    b.onResolve({ filter: /\.css$/ }, args => { const full = path.resolve(args.resolveDir, args.path); if (args.path.startsWith('.') && !existsSync(full)) { console.warn(`[fixture] missing CSS import replaced by empty: ${full}`); return { path: full, namespace: 'missing-css' } } return undefined })
    b.onLoad({ filter: /.*/, namespace: 'missing-css' }, () => ({ contents: '', loader: 'css' }))
  } }
  const result = await build({ plugins: [missingCss], entryPoints: [path.join(__dirname, 'play-reward-loop-entry.tsx')], outfile: 'play-reward-loop.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.webp': 'file', '.png': 'file' }, alias: { '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  script = result.outputFiles.find(file => file.path.endsWith('.js'))!.text
  css = 'html,body{margin:0;padding:0}button,input{font:inherit}button{cursor:pointer}*{box-sizing:border-box}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
    + ['kids.css', 'kids-tablet.css', 'kids-delight.css', 'kids-world.css', 'play-board.css', 'kids-home-dock.css', 'play-screens.css'].map(name => readFileSync(path.join(web, 'src/components/kids', name), 'utf8')).join('\n')
    + result.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
  mkdirSync(shotDir, { recursive: true })
})

/** fixture: 기본(보상 루프 · 빈 기기) 또는 'features'(기능 상태를 기기에 심은 장면 — play-reward-loop-entry.tsx) */
async function open(page: Page, missing: string[], errors: string[], fixture: 'reward-loop' | 'features' = 'reward-loop') {
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div></body></html>` })
    const file = path.join(web, 'public', decodeURIComponent(url.pathname))
    if (url.pathname.startsWith('/') && existsSync(file)) return route.fulfill({ contentType: MIME[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
    missing.push(url.pathname)
    return route.fulfill({ status: 404, body: '' })
  })
  await page.goto(fixture === 'features' ? '/?fixture=features' : '/')
  await page.addScriptTag({ content: script })
  await expect(page.locator('[data-fixture-only="no-db"] .play-growth')).toBeVisible()
}

test('Play 보상 루프: 섹션 6종 · 가구 사서 놓기 · 씨앗 심기', async ({ page }) => {
  test.setTimeout(120_000)
  const missing: string[] = [], errors: string[] = []
  await open(page, missing, errors)

  const sections = {
    petCare: page.locator('section[aria-labelledby="play-care-title"]'),
    coinShop: page.locator('section[aria-labelledby="play-shop-title"]'),
    home: page.locator('section[aria-labelledby="play-home-title"]'),
    garden: page.locator('section[aria-labelledby="play-garden-title"]'),
    expedition: page.locator('section[aria-labelledby="play-trip-title"]'),
    museum: page.locator('section[aria-labelledby="play-museum-title"]'),
  }
  const tabs = page.getByRole('tablist', { name: '성장 놀이터' })
  const showTab = (label: string) => tabs.getByRole('tab', { name: tabName(label) }).click()
  // 탭마다 그 패널만 그린다
  const byTab: [string, (keyof typeof sections)[]][] = [['집', ['home']], ['정원', ['garden']], ['탐험', ['expedition']], ['박물관', ['museum']], ['이벤트', []], ['동료', ['petCare', 'coinShop']]]
  for (const [label, names] of byTab) {
    await showTab(label)
    await expect(tabs.getByRole('tab', { name: tabName(label) })).toHaveAttribute('aria-selected', 'true')
    for (const name of names) await expect(sections[name], name).toBeVisible()
    await expect(page.locator('.play-hub-panel')).toHaveCount(1)
  }
  // 시장: 부엉이 가게 주인 매대 + 갖고 싶은 것
  await showTab('시장')
  const market = page.locator('section[aria-labelledby="play-market-title"]')
  await expect(market).toBeVisible()
  await expect(market.locator('.play-market-head .play-market-owl')).toBeVisible()
  await expect(market.locator('.play-market-stall')).toBeVisible()
  await expect(market.locator('.play-market-goals')).toBeVisible()
  // 화살표 키로 다음 탭
  await tabs.getByRole('tab', { name: tabName('동료') }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(tabs.getByRole('tab', { name: tabName('집') })).toBeFocused()
  await showTab('동료')
  await expect(page.locator('[data-hub-wallet] b')).toHaveText('510', { timeout: 10_000 })

  // 가구 구매 → 들고 있는 상태 → 1번 칸에 놓기
  await showTab('집')
  const home = sections.home
  await home.getByRole('button', { name: /^구름 침대\(.*\) 금화 40개로 사기$/ }).click()
  await expect(home.locator('.play-home-room')).toHaveAttribute('data-holding', 'floor')
  // 침대는 바닥 가구 — 벽 칸은 막히고 바닥 칸에만 놓인다
  await expect(home.getByRole('button', { name: /^벽 1번 칸 — 구름 침대/ })).toBeDisabled()
  await home.getByRole('button', { name: '바닥 앞 1번 칸에 구름 침대 놓기', exact: true }).click()
  const cell = home.locator('.play-home-cell[data-cell="10"]')
  await expect(cell).toHaveAccessibleName(/^바닥 앞 1번 칸 구름 침대.* — 눌러서 고르고 듣기$/)
  await expect(cell.locator('img.play-home-art')).toHaveCount(1)
  await expect(home.locator('.play-home-room')).not.toHaveAttribute('data-holding', /.+/)
  await expect(home.getByRole('button', { name: /^구름 침대\(.*금화 40개로 사기$/ })).toHaveCount(0)

  // 씨앗 심기
  await showTab('정원')
  const garden = sections.garden
  // G8: 씨앗 가게는 접혀 있다 — 씨앗 없이 빈 밭을 누르면 열린다
  await expect(garden.locator('.play-garden-shop-toggle')).toHaveAttribute('aria-expanded', 'false')
  await garden.locator('.play-garden-plots li[data-empty] .play-garden-plot-art').first().click()
  await expect(garden.locator('.play-garden-shop-toggle')).toHaveAttribute('aria-expanded', 'true')
  await garden.getByRole('button', { name: /^데이지 씨앗 금화 6개/ }).click()
  await garden.getByRole('button', { name: '1번 빈 밭에 데이지 씨앗 심기', exact: true }).click()
  const plot = garden.locator('.play-garden-plots li').first().getByRole('button').first()
  await expect(plot).toHaveAccessibleName(/^1번 밭 데이지 /)
  await expect(plot.locator('svg.play-garden-plant')).toHaveCount(1)

  // 지갑 = 510 − 침대 40 − 데이지 6
  await expect(page.locator('[data-hub-wallet] b')).toHaveText('464', { timeout: 10_000 })
  await showTab('동료')
  await expect(page.locator('[data-hub-wallet] b')).toHaveText('464', { timeout: 10_000 })
  const stored = await page.evaluate(() => ({ home: localStorage.getItem('everyen-play-home:e2e-reward-child'), garden: localStorage.getItem('everyen-play-garden:e2e-reward-child') }))
  expect(stored.home).toContain('cloud-bed')
  expect(stored.garden).toContain('daisy')

  // 탭마다 화면 사진(1280px) — 390px 은 아래 테스트가 시트로 찍는다
  await page.setViewportSize({ width: 1280, height: 900 })
  for (const [id, label] of TAB_SHOTS) {
    await showTab(label)
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(shotDir, `tab-${id}-1280.png`), fullPage: true })
  }
  // 주 기기 = 패드: 가로(1180×820, 두 칸) 탭 사진, 세로(820×1180, 장면 + 시트) 사진
  await page.setViewportSize({ width: 1180, height: 820 })
  for (const [id, label] of TAB_SHOTS) {
    await showTab(label)
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(shotDir, `tab-${id}-pad-land.png`), fullPage: true })
  }
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: path.join(shotDir, 'growth-pad-port.png') })
  for (const [id, label] of TAB_SHOTS) {
    await showTab(label)
    await page.waitForTimeout(600)
    await page.screenshot({ path: path.join(shotDir, `tab-${id}-pad-port.png`) })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  }
  for (const width of [820, 1180, 1280]) {
    await page.setViewportSize({ width, height: width === 820 ? 1180 : 820 })
    await page.waitForTimeout(800)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    console.log(`[${width}px] horizontal overflow: ${overflow}px · page height: ${height}px`)
    await page.screenshot({ path: path.join(shotDir, `growth-${width}.png`), fullPage: true })
  }
  const broken = await page.evaluate(() => [...document.images].filter(img => img.complete && img.naturalWidth === 0).map(img => img.getAttribute('src')))
  console.log('missing requests:', JSON.stringify([...new Set(missing)]))
  console.log('broken images:', JSON.stringify(broken))
  expect(errors).toEqual([])
})

test('Play 성장 허브 390px: 장면 우선 · 아래 아이콘 줄 · 전체 화면 시트', async ({ page }) => {
  test.setTimeout(120_000)
  const missing: string[] = [], errors: string[] = []
  await page.setViewportSize({ width: 390, height: 844 })
  // 지난 방문 기록을 낮게 심어 두면 돌아왔을 때 「+N」 칩이 보인다
  await page.addInitScript(() => { try { localStorage.setItem('everyen-play-growth-gain:e2e-reward-child', JSON.stringify({ listen: 100, speak: 97, read: 100, write: 100 })) } catch { /* 없음 */ } })
  await open(page, missing, errors)
  await expect(page.getByRole('status', { name: /지난번보다 자랐어요: 말하기 3번/ })).toBeAttached()

  // 첫 화면: 패널은 장면 아래에 그리지 않는다
  await expect(page.locator('.play-hub-panel')).toHaveCount(0)
  const next = page.getByRole('link', { name: /다음 놀이 1번/ })
  await expect(next).toBeVisible()
  await expect(next).toHaveAttribute('href', '/kids')
  await expect(page.getByRole('img', { name: '이번 주 4일 놀았어요' })).toBeVisible()
  const tabs = page.getByRole('tablist', { name: '성장 놀이터' })
  const box = await tabs.boundingBox()
  expect(box && box.y + box.height).toBeGreaterThan(830) // 화면 아래 고정 줄
  const nextBox = (await next.boundingBox())!
  expect(nextBox.y + nextBox.height).toBeLessThanOrEqual(box!.y) // 다음 놀이 1번은 첫 화면, 아래 줄에 가리지 않는다
  for (const tab of await tabs.getByRole('tab').all()) { const b = (await tab.boundingBox())!; expect(b.height).toBeGreaterThanOrEqual(44); expect(b.width).toBeGreaterThanOrEqual(44) }

  // 탭 → 시트 · 초점 가둠 · Esc 로 닫고 탭으로 초점 복귀
  const homeTab = tabs.getByRole('tab', { name: tabName('집') })
  await homeTab.click()
  const sheet = page.getByRole('dialog', { name: '집' })
  await expect(sheet).toBeVisible()
  await expect(sheet.locator('section[aria-labelledby="play-home-title"]')).toBeVisible()
  await expect(sheet.getByRole('button', { name: '집 닫기' })).toBeFocused()
  for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement?.closest('.play-hub-sheet'))).toBe(true) }
  await page.keyboard.press('Shift+Tab')
  expect(await page.evaluate(() => !!document.activeElement?.closest('.play-hub-sheet'))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(homeTab).toBeFocused()

  // 닫기 버튼
  await tabs.getByRole('tab', { name: tabName('정원') }).click()
  await page.getByRole('dialog', { name: '정원' }).getByRole('button', { name: '정원 닫기' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(tabs.getByRole('tab', { name: tabName('정원') })).toBeFocused()

  // 탭마다 시트 화면 사진(390px)
  for (const [id, label] of TAB_SHOTS) {
    await tabs.getByRole('tab', { name: tabName(label) }).click()
    const tabSheet = page.getByRole('dialog', { name: label })
    await expect(tabSheet).toBeVisible()
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(shotDir, `tab-${id}-390.png`) })
    await tabSheet.getByRole('button', { name: `${label} 닫기` }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }

  await page.waitForTimeout(2800)
  const first = await page.evaluate(() => Math.round(document.querySelector('.play-hub-next')!.getBoundingClientRect().bottom + scrollY))
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  console.log(`[390px] first view (to 다음 놀이 1번) ${first}px · page height ${height}px · horizontal overflow ${overflow}px`)
  expect(overflow).toBeLessThanOrEqual(0)
  await page.screenshot({ path: path.join(shotDir, 'growth-390.png'), fullPage: true })
  expect(errors).toEqual([])
})

// 심사 Round 8: 고정 데이터에 이번 기능 상태(흐려진 낱말 · 정원 밭 · 박물관 · 탐험 엽서/먼 곳 · 시즌 진행 · 집 손님 · 동료 재주)를 심고
// 패드 가로(1180×820)·세로(820×1180)에서 탭(장르)마다 화면 사진 — 파일명 tab-<장르>-features-pad-<land|port>.png
test('Play 성장 허브 기능 상태: 패드 가로·세로 탭마다 화면 사진', async ({ page }) => {
  test.setTimeout(180_000)
  const missing: string[] = [], errors: string[] = []
  await page.setViewportSize({ width: 1180, height: 820 })
  await open(page, missing, errors, 'features')
  const tabs = page.getByRole('tablist', { name: '성장 놀이터' })
  const tab = (label: string) => tabs.getByRole('tab', { name: tabName(label) })

  // 가로: 「다음 놀이 1번」이 첫 화면 안에 다 보인다(Round 8 지적 1) · 흐려진 낱말 칩
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(600)
  const next = page.locator('.play-hub-hero .play-hub-next-play')
  await expect(next).toBeInViewport({ ratio: 1 })
  const nextBox = (await next.boundingBox())!
  expect(nextBox.y + nextBox.height).toBeLessThanOrEqual(820)
  await expect(page.locator('.play-hub-stats li[data-stat=fading]')).toContainText('다시 만날 낱말 8')
  await page.screenshot({ path: path.join(shotDir, 'growth-features-pad-land.png') })
  for (const [id, label] of TAB_SHOTS) {
    await tab(label).click()
    await expect(tab(label)).toHaveAttribute('aria-selected', 'true')
    await page.waitForTimeout(600)
    await page.screenshot({ path: path.join(shotDir, `tab-${id}-features-pad-land.png`) })
  }
  // 이벤트(심사 Round 9 과제 6): 시즌 시작 스냅샷 대비 새로 기억한 낱말 4개로 첫 무대가 열린 공연 무대까지 내려 찍는다
  await expect(tab('이벤트')).toHaveAttribute('aria-selected', 'true')
  const stage = page.locator('section.play-st-stage').first()
  await stage.scrollIntoViewIfNeeded()
  await expect(stage).toContainText('새로 기억한 낱말 4개')
  await expect(stage.locator('li[data-phase="ready"]').first()).toBeVisible()
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(shotDir, 'tab-event-stage-features-pad-land.png') })
  // 박물관: 지금 기억 목록에 없는 전시물은 빛이 바랜 채 남는다 · 동료: 흐려진 낱말 「Remember ___?」 놀이
  await tab('박물관').click()
  await expect(page.locator('.play-museum-case[data-dim]').first()).toBeVisible()
  await tab('동료').click()
  await expect(page.locator('section.play-recall')).toBeVisible()

  // 세로: 장면 + 아래 아이콘 줄 → 탭마다 전체 화면 시트. 닫으면 어느 탭도 강조되지 않는다(Round 8 지적 2)
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.waitForTimeout(800)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: path.join(shotDir, 'growth-features-pad-port.png') })
  for (const [id, label] of TAB_SHOTS) {
    await tab(label).click()
    const sheet = page.getByRole('dialog', { name: label })
    await expect(sheet).toBeVisible()
    await expect(tab(label)).toHaveAttribute('aria-selected', 'true')
    await page.waitForTimeout(600)
    await page.screenshot({ path: path.join(shotDir, `tab-${id}-features-pad-port.png`) })
    await sheet.getByRole('button', { name: `${label} 닫기` }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(tab(label)).toHaveAttribute('aria-selected', 'false')
    await expect(tabs.locator('[aria-selected="true"]')).toHaveCount(0)
  }
  await page.screenshot({ path: path.join(shotDir, 'growth-features-pad-port-closed.png') })
  const broken = await page.evaluate(() => [...document.images].filter(img => img.complete && img.naturalWidth === 0).map(img => img.getAttribute('src')))
  console.log('missing requests:', JSON.stringify([...new Set(missing)]))
  console.log('broken images:', JSON.stringify(broken))
  expect(errors).toEqual([])
})
