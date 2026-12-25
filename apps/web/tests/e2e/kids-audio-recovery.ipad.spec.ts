// apps/web/tests/e2e/kids-audio-recovery.ipad.spec.ts
// Actual components and decoders after an injected play rejection. No account or DB receipts.
import { playActionAliases } from './fixtures/play-action-aliases'
import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { KidsUnitQuiz } from '../../src/components/kids/contracts'
const web = path.resolve(__dirname, '../..')
const root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3200').origin
type Scene = { kind: 'home' | 'book' | 'trace' | 'atlas' | 'quiz' | 'support' | 'player' | 'complete'; unit?: string; variant?: boolean; supportIndex?: number }
type BrowserFixture = { quizzes: KidsUnitQuiz[]; events: { type: string; payload: unknown }[]; audioPlayed: string[]; audioFailed: string[]; mount: (scene: Scene) => void }
let script: string, css: string, quizzes: KidsUnitQuiz[]
test.use({ trace: 'off', video: 'off' })

test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string; path: string }[] }> }
  const shim = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const projected = await build({ stdin: { resolveDir: web, loader: 'ts', contents: "import { KIDS_UNIT_QUIZZES, publicKidsQuiz } from './src/app/kids/_data/quiz-catalog'; export const quizzes = KIDS_UNIT_QUIZZES.map(publicKidsQuiz);" }, bundle: true, write: false, format: 'cjs', platform: 'node', alias: { 'server-only': shim }, jsx: 'automatic' })
  const fixtureModule = { exports: {} as { quizzes: KidsUnitQuiz[] } }
  new Function('module', 'exports', 'require', projected.outputFiles![0].text)(fixtureModule, fixtureModule.exports, requireTool)
  quizzes = fixtureModule.exports.quizzes
  const bundle = await build({ entryPoints: [path.join(__dirname, 'fixtures/kids-curriculum-entry.tsx')], outfile: 'play-legacy-fixture.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { ...playActionAliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  script = bundle.outputFiles.find(file => file.path.endsWith('.js'))!.text
  // Real Kids styles in the same order as /kids/layout.tsx, plus browser-reset essentials.
  css = 'html,body{margin:0;padding:0}button,input{font:inherit}button{cursor:pointer}*{box-sizing:border-box}' + ['kids.css', 'kids-tablet.css', 'kids-delight.css', 'kids-world.css', 'kids-course-trail.css', 'kids-home-dock.css'].map(name => readFileSync(path.join(web, 'src/components/kids', name), 'utf8')).join('\n')
  css += bundle.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
})

test('failed audio has a visible retry and never advances the learning cursor', async ({ page }, info) => {
  test.setTimeout(90_000)
  const runtime: string[] = []
  const unexpected: string[] = []
  page.on('pageerror', error => runtime.push(error.message))
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() !== 'GET' || url.origin !== origin) { unexpected.push(`${request.method()} ${url.pathname}`); return route.abort() }
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' })
    if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204, body: '' })
    if (url.pathname === '/__recovery-fixture.js') return route.fulfill({ contentType: 'application/javascript', body: script })
    const file = path.resolve(web, 'public', `.${decodeURIComponent(url.pathname)}`)
    if (!url.pathname.startsWith('/kids/') || !file.startsWith(path.resolve(web, 'public') + path.sep) || !existsSync(file)) { unexpected.push(url.pathname); return route.abort() }
    return route.continue()
  })
  await page.goto(origin)
  await page.setContent(`<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div></body></html>`)
  await page.evaluate(data => { (window as unknown as { kidsCurriculumFixture: Partial<BrowserFixture> }).kidsCurriculumFixture = { quizzes: data, events: [], audioPlayed: [], audioFailed: [] } }, quizzes)
  await page.evaluate(() => {
    const nativePlay = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      const state = window as unknown as { rejectNextPlay?: boolean }
      if (state.rejectNextPlay) { state.rejectNextPlay = false; return Promise.reject(new DOMException('Injected playback failure for UI QA', 'NotSupportedError')) }
      return nativePlay.call(this)
    }
  })
  await page.addScriptTag({ url: `${origin}/__recovery-fixture.js` })
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.mount)).toBe('function')
  for (const scene of ['home', 'player', 'complete', 'quiz', 'support', 'book-dialog'] as const) {
    await page.evaluate(kind => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.mount({ kind: kind === 'book-dialog' ? 'home' : kind, unit: 'colors' }), scene)
    const trigger = scene === 'home' ? '핍의 인사 듣기' : scene === 'player' ? '안내 듣고 활동 시작' : scene === 'complete' ? '핍 인사 듣기' : scene === 'quiz' ? '소리 찾기 시작' : scene === 'support' ? '함께 소리 듣기' : '그림책 다시 읽기'
    await expect(page.getByRole('button', { name: trigger, exact: true })).toBeVisible()
    await page.evaluate(() => { (window as unknown as { rejectNextPlay: boolean }).rejectNextPlay = true })
    await page.getByRole('button', { name: trigger, exact: true }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    const retry = page.getByRole('button', { name: '소리 다시 재생', exact: true })
    await expect(retry).toBeVisible()
    const box = await retry.boundingBox()
    expect(box && box.width >= 64 && box.height >= 64).toBe(true)
    const failures = await page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.audioFailed.length)
    expect(failures).toBeGreaterThan(0)
    await page.screenshot({ path: info.outputPath(`recovery-${scene}.png`) })
    await retry.click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.audioPlayed.length)).toBeGreaterThan(0)
    const paths = await page.evaluate(() => { const f = (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture; return { failed: f.audioFailed, played: f.audioPlayed } })
    expect(paths.played.at(-1)).toBe(paths.failed.at(-1))
    await expect(retry).toHaveCount(0)
    expect(await page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.events.filter(event => ['activity-saved', 'quiz-submit', 'support-local-response'].includes(event.type)))).toEqual([])
    if (scene === 'player') await expect(page.getByLabel('Activity 1 of 5')).toBeVisible()
    if (scene === 'book-dialog') await page.getByRole('button', { name: 'Close the book' }).click()
    const size = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, contentWidth: document.documentElement.scrollWidth, contentHeight: document.documentElement.scrollHeight }))
    expect(size.contentWidth).toBeLessThanOrEqual(size.width + 1)
    expect(size.contentHeight).toBeLessThanOrEqual(size.height + 1)
  }
  expect(runtime).toEqual([])
  expect(unexpected).toEqual([])
})

