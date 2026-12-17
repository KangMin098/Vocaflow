// apps/web/tests/e2e/play-activity-safety.ipad.spec.ts
// Real components with controlled permission/receipt timing and synthetic capture. No DB writes.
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
type Scene = { kind: 'home' | 'book' | 'book-save' | 'repeat' | 'trace' | 'atlas' | 'quiz' | 'support' | 'player' | 'complete'; unit?: string; variant?: boolean; supportIndex?: number }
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

test('repeat cancellation, book receipts and trace pointer ownership stay stable', async ({ page }, info) => {
  test.setTimeout(120_000)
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
  await page.addScriptTag({ url: `${origin}/__recovery-fixture.js` })
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.mount)).toBe('function')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => {
    const state = window as Window & { releasePermission?: () => void; finishRecording?: () => void; stoppedTracks?: number }
    state.stoppedTracks = 0
    const media = { getTracks: () => [{ stop: () => { state.stoppedTracks! += 1 } }] }
    let calls = 0
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => ++calls === 1 ? new Promise(resolve => { state.releasePermission = () => resolve(media) }) : Promise.resolve(media) } })
    // Deterministic UI state only, not physical microphone or native capture proof.
    class Recorder {
      static isTypeSupported() { return true }
      state = 'inactive'
      mimeType = 'audio/mp4'
      ondataavailable?: (event: { data: Blob }) => void
      onstop?: () => void
      start() { this.state = 'recording' }
      stop() { this.state = 'inactive'; state.finishRecording = () => { this.ondataavailable?.({ data: new Blob(['fixture voice']) }); this.onstop?.() } }
    }
    Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: Recorder })
  })
  const mount = async (kind: Scene['kind']) => {
    await page.evaluate(kind => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.mount({ kind, unit: 'colors' }), kind)
    await expect(page.locator('[data-fixture-scene]')).toHaveAttribute('data-fixture-scene', `${kind}:colors:false:0`)
  }
  const fit = async () => {
    const facts = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      targets: Array.from(document.querySelectorAll('button')).filter(button => !button.disabled && button.getBoundingClientRect().width).map(button => { const r = button.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.x, y: r.y, right: r.right, bottom: r.bottom } }) }))
    expect(facts.sw).toBeLessThanOrEqual(facts.width + 1); expect(facts.sh).toBeLessThanOrEqual(facts.height + 1)
    for (const r of facts.targets) { expect(r.w).toBeGreaterThanOrEqual(64); expect(r.h).toBeGreaterThanOrEqual(64); expect(r.x).toBeGreaterThanOrEqual(0); expect(r.y).toBeGreaterThanOrEqual(0); expect(r.right).toBeLessThanOrEqual(facts.width + 1); expect(r.bottom).toBeLessThanOrEqual(facts.height + 1) }
  }
  await mount('repeat')
  await page.getByRole('button', { name: '내 목소리 녹음', exact: true }).click()
  await expect(page.locator('[data-voice-state]')).toHaveAttribute('data-voice-state', 'requesting')
  await expect(page.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' })).toHaveCount(0)
  await fit(); await page.screenshot({ path: info.outputPath('repeat-permission-wait.png') })
  await page.getByRole('button', { name: '녹음 취소', exact: true }).click()
  await page.evaluate(() => (window as Window & { releasePermission?: () => void }).releasePermission?.())
  await expect.poll(() => page.evaluate(() => (window as Window & { stoppedTracks?: number }).stoppedTracks)).toBe(1)
  await expect(page.locator('[data-voice-state]')).toHaveAttribute('data-voice-state', 'idle')
  await page.getByRole('button', { name: '내 목소리 녹음', exact: true }).click()
  await expect(page.locator('[data-voice-state]')).toHaveAttribute('data-voice-state', 'recording')
  await expect(page.getByRole('button', { name: /듣고 따라 말하기$/ })).toBeDisabled()
  await page.getByRole('button', { name: '녹음 끝내기', exact: true }).click()
  await expect(page.locator('[data-voice-state]')).toHaveAttribute('data-voice-state', 'finalizing')
  await fit(); await page.screenshot({ path: info.outputPath('repeat-finalizing.png') })
  await page.evaluate(() => (window as Window & { finishRecording?: () => void }).finishRecording?.())
  await expect(page.getByRole('button', { name: '내 목소리 듣기', exact: true })).toBeVisible()

  await mount('book-save')
  await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page', '1')
  await page.getByRole('button', { name: '이 장면 읽어 주기', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.kidsCurriculumFixture.audioPlayed.length)).toBeGreaterThan(0)
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  await expect(page.getByRole('button', { name: '앞 장면', exact: true })).toBeDisabled()
  await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page', '1')
  await fit(); await page.screenshot({ path: info.outputPath('book-saving.png') })
  await page.evaluate(() => window.releaseBookSave?.())
  await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page', '2')
  expect(await page.evaluate(() => window.kidsCurriculumFixture.media.every(audio => audio.paused))).toBe(true)
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.kidsCurriculumFixture.events.filter(event => event.type === 'book-save').length)).toBe(2)
  await mount('book')
  await page.evaluate(() => window.releaseBookSave?.())
  await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page', '0')
  expect(await page.evaluate(() => window.kidsCurriculumFixture.events)).toEqual([])

  await mount('trace')
  const pad = page.getByRole('application')
  const box = (await pad.boundingBox())!
  const x = box.x + box.width * .6, y = box.y + box.height * .4
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 20, y + 20)
  await expect(pad).toHaveAttribute('data-drawn', 'true')
  const first = await page.locator('.kids-trace-ink').getAttribute('d')
  await pad.dispatchEvent('pointermove', { pointerId: 777, pointerType: 'touch', isPrimary: false, clientX: x - 60, clientY: y - 60 })
  expect(await page.locator('.kids-trace-ink').getAttribute('d')).toBe(first)
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await page.mouse.move(x + 60, y + 60); await page.mouse.up()
  expect(await page.locator('.kids-trace-ink').getAttribute('d')).toBe(first)
  await page.mouse.down(); await page.mouse.move(x + 80, y + 80); await page.mouse.up()
  await expect(page.locator('.kids-trace-ink')).toHaveCount(2)
  await fit(); await page.screenshot({ path: info.outputPath('trace-fresh-stroke.png') })
  await page.getByRole('button', { name: '지우고 다시 그리기', exact: true }).click()
  await expect(page.locator('.kids-trace-ink')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '다음 활동', exact: true })).toHaveCount(0)
  expect(runtime).toEqual([]); expect(unexpected).toEqual([])
})
