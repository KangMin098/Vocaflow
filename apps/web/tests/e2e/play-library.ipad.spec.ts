// apps/web/tests/e2e/play-library.ipad.spec.ts
// UI fixture: real components/art/audio, local book receipts; no Auth/DB acceptance.
import { playActionAliases } from './fixtures/play-action-aliases'
import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3200').origin
type FixtureWindow = { kidsCurriculumFixture: { quizzes: unknown[]; events: { type: string; payload: unknown }[]; audioPlayed: string[]; audioFailed: string[]; mount: (scene: { kind: 'home'; unit: string; variant: boolean }) => void } }
let script: string, css: string
test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string; path: string }[] }> }
  const shim = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const result = await build({ entryPoints: [path.join(__dirname, 'fixtures/kids-curriculum-entry.tsx')], outfile: 'play-legacy-fixture.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { ...playActionAliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  script = result.outputFiles.find(file => file.path.endsWith('.js'))!.text
  css = 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + ['kids.css', 'kids-tablet.css', 'kids-guardian.css', 'kids-delight.css', 'kids-world.css', 'kids-course-trail.css', 'kids-home-dock.css', 'play-library.css'].map(name => readFileSync(path.join(web, 'src/components/kids', name), 'utf8')).join('\n')
  css += result.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
})

test('Play library: past books, own cursor, sound and tablet shelf', async ({ page }, info) => {
  test.setTimeout(90_000)
  const errors: string[] = [], unexpected: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (route.request().method() !== 'GET' || url.origin !== origin) { unexpected.push(url.pathname); return route.abort() }
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<html></html>' })
    if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204, body: '' })
    const file = path.resolve(web, 'public', `.${decodeURIComponent(url.pathname)}`)
    const types: Record<string, string> = { '.wav': 'audio/wav', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' }
    if (!url.pathname.startsWith('/kids/') || !file.startsWith(path.join(web, 'public') + path.sep) || !existsSync(file) || !types[path.extname(file)]) { unexpected.push(url.pathname); return route.abort() }
    // WebKit media uses real HTTP range streaming; never replace native playback.
    return route.continue()
  })
  await page.goto(origin)
  await page.setContent(`<html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div></body></html>`)
  await page.evaluate(() => { (window as unknown as { kidsCurriculumFixture: Partial<FixtureWindow['kidsCurriculumFixture']> }).kidsCurriculumFixture = { quizzes: [], events: [], audioPlayed: [], audioFailed: [] } })
  await page.addScriptTag({ content: script })
  await expect(page.locator('.kids-book-scene')).toBeVisible()
  await page.evaluate(() => (window as unknown as FixtureWindow).kidsCurriculumFixture.mount({ kind: 'home', unit: 'colors', variant: true }))
  await page.getByRole('button', { name: '그림책 도서관 열기' }).click()
  const shelf = page.getByRole('dialog', { name: '그림책 도서관', exact: true })
  const covers = shelf.locator('.kids-library-book')
  await expect(covers).toHaveCount(5)
  await expect.poll(() => covers.locator('img').evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true)
  const layout = await shelf.evaluate(element => {
    const r = element.getBoundingClientRect(), book = element.querySelector('.kids-library-book')!.getBoundingClientRect()
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: innerWidth, height: innerHeight, bookWidth: book.width, bookHeight: book.height, overflow: document.documentElement.scrollWidth - innerWidth }
  })
  expect(layout.left).toBeGreaterThanOrEqual(0); expect(layout.top).toBeGreaterThanOrEqual(0)
  expect(layout.right).toBeLessThanOrEqual(layout.width); expect(layout.bottom).toBeLessThanOrEqual(layout.height)
  expect(layout.bookWidth).toBeGreaterThanOrEqual(64); expect(layout.bookHeight).toBeGreaterThanOrEqual(64); expect(layout.overflow).toBeLessThanOrEqual(1)
  await page.screenshot({ path: info.outputPath('library-shelf.png') })
  await covers.last().scrollIntoViewIfNeeded()
  await expect(shelf.getByRole('button', { name: '도서관 닫기' })).toBeInViewport()
  await covers.nth(1).click()
  const guidePlayed = (count: number) => expect.poll(() => page.evaluate(() => ({
    played: (window as unknown as FixtureWindow).kidsCurriculumFixture.audioPlayed.filter(src => src.endsWith('/guide-book.wav')).length,
    errors: window.kidsCurriculumFixture.audioErrors,
  }))).toMatchObject({ played: count })
  await guidePlayed(1)
  const reader = page.getByRole('dialog', { name: 'Read the book again', exact: true })
  await expect(reader.locator('.kids-page-dots')).toHaveAttribute('aria-label', '5장 중 1장')
  await reader.getByRole('button', { name: '이 장면 읽어 주기' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as FixtureWindow).kidsCurriculumFixture.audioPlayed.length)).toBeGreaterThan(1)
  await reader.getByRole('button', { name: '다음 활동', exact: true }).click()
  await expect(reader.locator('.kids-page-dots')).toHaveAttribute('aria-label', '5장 중 2장')
  await reader.getByRole('button', { name: 'Close the book' }).click()
  await expect(shelf).toBeVisible()
  await covers.nth(2).click()
  await guidePlayed(2)
  await expect(reader.locator('.kids-page-dots')).toHaveAttribute('aria-label', '5장 중 1장')
  await reader.getByRole('button', { name: 'Close the book' }).click()
  await covers.nth(1).click()
  await guidePlayed(3)
  await expect(reader.locator('.kids-page-dots')).toHaveAttribute('aria-label', '5장 중 2장')
  await page.screenshot({ path: info.outputPath('library-resumed-book.png') })
  await page.keyboard.press('Escape')
  await expect(reader).toHaveCount(0)
  await shelf.getByRole('button', { name: '도서관 닫기' }).click()
  await expect(shelf).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as FixtureWindow).kidsCurriculumFixture.events.filter(event => event.type === 'library-page').length)).toBe(1)
  expect(await page.evaluate(() => (window as unknown as FixtureWindow).kidsCurriculumFixture.events.filter(event => event.type === 'activity-saved').length)).toBe(0)
  expect(await page.evaluate(() => (window as unknown as FixtureWindow).kidsCurriculumFixture.audioFailed)).toEqual([])
  expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})
