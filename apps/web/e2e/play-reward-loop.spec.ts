// apps/web/e2e/play-reward-loop.spec.ts
// UI FIXTURE ONLY — 실제 PlayGrowthTree(동료 돌보기·금화 상점·집·정원·탐험·박물관)를 고정 성장 기록으로 브라우저에 그려
// 보상 루프(금화 → 가구 구매 → 칸에 놓기 → 씨앗 심기)를 확인한다. 계정·DB·서버 없음(모든 요청을 route 로 채운다).
// 실행: pnpm exec playwright test -c e2e/play-reward-loop.config.ts
import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(__dirname, '..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
const shotDir = path.join(root, 'output/play-reward-loop')
const MIME: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' }
let script: string, css: string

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

async function open(page: Page, missing: string[], errors: string[]) {
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div></body></html>` })
    const file = path.join(web, 'public', decodeURIComponent(url.pathname))
    if (url.pathname.startsWith('/') && existsSync(file)) return route.fulfill({ contentType: MIME[path.extname(file)] ?? 'application/octet-stream', body: readFileSync(file) })
    missing.push(url.pathname)
    return route.fulfill({ status: 404, body: '' })
  })
  await page.goto('/')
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
  const showTab = (label: string) => tabs.getByRole('tab', { name: label, exact: true }).click()
  // 탭마다 그 패널만 그린다
  const byTab: [string, (keyof typeof sections)[]][] = [['집', ['home']], ['정원', ['garden']], ['탐험', ['expedition']], ['박물관', ['museum']], ['이벤트', []], ['동료', ['petCare', 'coinShop']]]
  for (const [label, names] of byTab) {
    await showTab(label)
    await expect(tabs.getByRole('tab', { name: label, exact: true })).toHaveAttribute('aria-selected', 'true')
    for (const name of names) await expect(sections[name], name).toBeVisible()
    await expect(page.locator('.play-hub-panel')).toHaveCount(1)
  }
  // 화살표 키로 다음 탭
  await tabs.getByRole('tab', { name: '동료', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(tabs.getByRole('tab', { name: '집', exact: true })).toBeFocused()
  await showTab('동료')
  await expect(sections.coinShop.locator('.play-wallet-count b')).toHaveText('510', { timeout: 10_000 })

  // 가구 구매 → 들고 있는 상태 → 1번 칸에 놓기
  await showTab('집')
  const home = sections.home
  await home.getByRole('button', { name: '구름 침대 금화 40개로 사기', exact: true }).click()
  await expect(home.locator('.play-home-room')).toHaveAttribute('data-holding', 'cloud-bed')
  await home.getByRole('button', { name: '1번 칸에 구름 침대 놓기', exact: true }).click()
  const cell = home.locator('.play-home-grid li').first().getByRole('button')
  await expect(cell).toHaveAccessibleName('구름 침대 — 눌러서 들기')
  await expect(cell.locator('img.play-home-art')).toHaveCount(1)
  await expect(home.locator('.play-home-room')).not.toHaveAttribute('data-holding', /.+/)
  await expect(home.getByRole('button', { name: /구름 침대 금화/ })).toHaveCount(0)

  // 씨앗 심기
  await showTab('정원')
  const garden = sections.garden
  await garden.getByRole('button', { name: /^데이지 씨앗 금화 6개/ }).click()
  await garden.getByRole('button', { name: '1번 빈 밭에 데이지 씨앗 심기', exact: true }).click()
  const plot = garden.locator('.play-garden-plots li').first().getByRole('button')
  await expect(plot).toHaveAccessibleName(/^1번 밭 데이지 /)
  await expect(plot.locator('svg.play-garden-plant')).toHaveCount(1)

  // 지갑 = 510 − 침대 40 − 데이지 6
  await expect(garden.locator('.play-garden-coins')).toHaveText('464')
  await showTab('동료')
  await expect(sections.coinShop.locator('.play-wallet-count b')).toHaveText('464', { timeout: 10_000 })
  const stored = await page.evaluate(() => ({ home: localStorage.getItem('everyen-play-home:e2e-reward-child'), garden: localStorage.getItem('everyen-play-garden:e2e-reward-child') }))
  expect(stored.home).toContain('cloud-bed')
  expect(stored.garden).toContain('daisy')

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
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
