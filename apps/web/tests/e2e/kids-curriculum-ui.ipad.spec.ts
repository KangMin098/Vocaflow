// apps/web/tests/e2e/kids-curriculum-ui.ipad.spec.ts
// UI FIXTURE ONLY: no real account, elapsed-day simulation, server grade or DB completion claim.
// Use the existing chromium/ipad-webkit-landscape/ipad-webkit-portrait projects with --workers=1.
import { playActionAliases } from './fixtures/play-action-aliases'
import { test, expect, type Locator, type Page, type TestInfo } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { KidsUnitQuiz } from '../../src/components/kids/contracts'

const web = path.resolve(__dirname, '../..')
const root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3200').origin
type Scene = { kind: 'book' | 'trace' | 'atlas' | 'quiz' | 'support' | 'player' | 'complete'; unit?: string; variant?: boolean; supportIndex?: number }
type BrowserFixture = { quizzes: KidsUnitQuiz[]; events: { type: string; payload: unknown }[]; audioPlayed: string[]; audioFailed: string[]; media: HTMLMediaElement[]; mount: (scene: Scene) => void }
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

async function mount(page: Page, scene: Scene) {
  expect(await page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.audioFailed), 'previous scene actual audio playback').toEqual([])
  await page.evaluate(value => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.mount(value), scene)
  await expect(page.locator('[data-fixture-only="no-db"]')).toHaveAttribute('data-fixture-scene', `${scene.kind}:${scene.unit ?? ''}:${scene.variant ?? false}:${scene.supportIndex ?? 0}`)
}
async function played(page: Page, count: number) {
  await expect.poll(() => page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.audioPlayed.length)).toBeGreaterThanOrEqual(count)
}
async function tapAndHear(page: Page, control: Locator) {
  const before = await page.evaluate(() => { const fixture = (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture; return { media: fixture.media.length, played: fixture.audioPlayed.length, failed: fixture.audioFailed.length } })
  await control.click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.media.length)).toBeGreaterThan(before.media)
  const source = await page.evaluate(index => { const media = (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.media[index]; return new URL(media.currentSrc || media.src, location.href).pathname }, before.media)
  // Bind each gesture to its actual native source, rather than a scene-global cumulative count.
  await expect.poll(() => page.evaluate(({ before, source }) => { const fixture = (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture; return fixture.audioPlayed.slice(before.played).includes(source) || fixture.audioFailed.length > before.failed }, { before, source }), { message: `재생 확인 ${source}`, timeout: 10000 }).toBe(true)
  expect(await page.evaluate(index => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.audioFailed.slice(index), before.failed)).toEqual([])
}
async function geometry(page: Page, choices = false) {
  const facts = await page.evaluate(() => {
    const controls = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(button => button.getBoundingClientRect().width > 0)
    const out = controls.map(button => ({ label: button.getAttribute('aria-label'), x: button.getBoundingClientRect().x, y: button.getBoundingClientRect().y, width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height }))
    const cards = [...document.querySelectorAll('.kids-choices .kids-answer')].map(card => { const r = card.getBoundingClientRect(); return { x: r.x, right: r.right, y: r.y, bottom: r.bottom } })
    const gaps = cards.flatMap((a, index) => cards.slice(index + 1).map(b => Math.max(b.x - a.right, a.x - b.right, b.y - a.bottom, a.y - b.bottom)))
    return { out, gaps, width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight }
  })
  expect(facts.scrollWidth, 'fixture document horizontal overflow').toBeLessThanOrEqual(facts.width + 1)
  expect(facts.scrollHeight, 'fixture document vertical overflow').toBeLessThanOrEqual(facts.height + 1)
  for (const box of facts.out) {
    expect(box.width, `${box.label}: touch width`).toBeGreaterThanOrEqual(64)
    expect(box.height, `${box.label}: touch height`).toBeGreaterThanOrEqual(64)
    expect(box.x).toBeGreaterThanOrEqual(-1); expect(box.y).toBeGreaterThanOrEqual(-1)
    expect(box.x + box.width).toBeLessThanOrEqual(facts.width + 1); expect(box.y + box.height).toBeLessThanOrEqual(facts.height + 1)
  }
  if (choices) { expect(facts.gaps).toHaveLength(3); for (const gap of facts.gaps) expect(gap, 'three-choice edge gap').toBeGreaterThanOrEqual(23.5) }
  const colorCardBackgrounds = await page.locator('.kids-answer:has([data-kids-word-kind=color])').evaluateAll(cards => cards.map(card => getComputedStyle(card).backgroundColor))
  if (colorCardBackgrounds.length > 1) expect(new Set(colorCardBackgrounds).size, 'Color choices must share a neutral background').toBe(1)
}
async function capture(page: Page, info: TestInfo, name: string) {
  // Capture the settled illustration, not the first frame of its short arrival fade.
  await page.evaluate(async () => { await Promise.all(document.getAnimations().filter(animation => Number.isFinite(animation.effect?.getComputedTiming().iterations)).map(animation => animation.finished.catch(() => {}))) })
  const file = info.outputPath(`UI-fixture-only-${name}.png`)
  await page.screenshot({ path: file }); await info.attach(`UI-fixture-only-${name}`, { path: file, contentType: 'image/png' })
}

test('Kids curriculum UI fixture: real books, E guide, object atlases and quiz/support fit the tablet', async ({ page }, info) => {
      test.setTimeout(120_000)
      const unexpected: string[] = []
      const runtime: string[] = []
      const mediaNetwork: { path: string; status?: number; failure?: string }[] = []
      try {
      page.on('response', response => { const url = new URL(response.url()); if (url.pathname.startsWith('/kids/')) mediaNetwork.push({ path: url.pathname, status: response.status() }) })
      page.on('requestfailed', request => { const url = new URL(request.url()); if (url.pathname.startsWith('/kids/')) mediaNetwork.push({ path: url.pathname, failure: request.failure()?.errorText ?? 'unknown' }) })
      page.on('pageerror', error => runtime.push(error.message))
      await page.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url())
        if (request.method() !== 'GET' || url.origin !== origin) { unexpected.push(`${request.method()} ${url.pathname}`); return route.abort() }
        if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' })
        if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204, body: '' })
        if (url.pathname === '/__kids-curriculum-fixture.js') return route.fulfill({ contentType: 'application/javascript', body: script })
        const file = path.resolve(web, 'public', `.${decodeURIComponent(url.pathname)}`)
        const permittedMedia = url.pathname.startsWith('/kids/') || url.pathname.startsWith('/audio/play-sfx/')
        if (!permittedMedia || !file.startsWith(path.resolve(web, 'public') + path.sep) || !existsSync(file) || !/\.(?:wav|mp3|m4a|png|webp|svg)$/.test(file)) { unexpected.push(`asset ${url.pathname}`); return route.abort() }
        return route.fulfill({ path: file })
      })
      await page.goto(origin)
      await page.setContent(`<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div></body></html>`)
      await page.evaluate(data => { (window as unknown as { kidsCurriculumFixture: Partial<BrowserFixture> }).kidsCurriculumFixture = { quizzes: data, events: [], audioPlayed: [], audioFailed: [] } }, quizzes)
      await page.addScriptTag({ url: `${origin}/__kids-curriculum-fixture.js` })
      await expect(page.locator('.kids-book-scene')).toBeVisible()
      await test.step('Pip action invitation, supportive retries and large completion choices', async () => {
        await mount(page, { kind: 'player', unit: 'colors' })
        await expect(page.getByTestId('kids-activity-invitation')).toHaveAttribute('data-kind', 'listen')
        await expect(page.locator('.kids-activity-trail [role=listitem]')).toHaveCount(5)
        await expect(page.locator('.kids-activity-trail [aria-current=step]')).toHaveAttribute('data-kind', 'listen')
        await expect(page.locator('.kids-activity-trail button')).toHaveCount(0)
        await expect(page.locator('.kids-invitation .kids-character')).toHaveAttribute('data-mood', 'wonder')
        await expect.poll(() => page.locator('.kids-invitation [data-pose=wonder]').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
        await capture(page, info, 'listen-invitation')
        await page.getByRole('button', { name: '안내 듣고 활동 시작', exact: true }).click()
        await played(page, 1)
        const wrong = page.getByRole('button', { name: '파랑', exact: true })
        const correct = page.getByRole('button', { name: '빨강', exact: true })
        await wrong.click(); await played(page, 2)
        await expect(page.locator('.kids-guide')).toHaveAttribute('data-feedback', 'retry')
        await expect(page.getByRole('button', { name: '다음 활동', exact: true })).toHaveCount(0)
        await expect(wrong).toBeDisabled()
        const nextWrong = page.locator('.kids-choices button:enabled:not([aria-label="빨강"])')
        if (await nextWrong.count()) {
          await nextWrong.first().click()
          await expect(page.locator('.kids-guide')).toHaveAttribute('data-feedback', 'help')
        } else {
          await page.locator('.kids-prompt').click()
        }
        await played(page, 3)
        await expect(correct).toHaveAttribute('data-choice-state', 'hint')
        await expect(page.locator('.kids-prompt')).toHaveAttribute('data-speaking', 'true')
        await capture(page, info, 'retry-with-pip-help')
        await correct.click(); await played(page, 4)
        await expect(page.locator('.kids-guide')).toHaveAttribute('data-feedback', 'correct')
        await expect(page.locator('.kids-guide .kids-character')).toHaveAttribute('data-mood', 'happy')
        await capture(page, info, 'found-and-next')
        await page.getByRole('button', { name: '다음 활동', exact: true }).click()
        await expect(page.getByTestId('kids-activity-invitation')).toHaveAttribute('data-kind', 'trace')
        await expect(page.locator('.kids-activity-trail [aria-current=step]')).toHaveAttribute('data-kind', 'trace')
        await expect(page.locator('.kids-activity-trail [data-done=true]')).toHaveCount(1)
        await expect.poll(() => page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.events.filter(event => event.type === 'activity-saved').length)).toBe(1)
        await capture(page, info, 'trace-invitation')
        await mount(page, { kind: 'complete', unit: 'colors' })
        await expect.poll(() => page.locator('.kids-complete [data-pose=happy]').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
        const choices = page.locator('.kids-complete-choice')
        await expect(choices).toHaveCount(3)
        for (const choice of await choices.all()) {
          const box = await choice.boundingBox()
          expect(box!.width).toBeGreaterThanOrEqual(64); expect(box!.height).toBeGreaterThanOrEqual(64)
        }
        const size = await page.evaluate(() => ({ width: innerWidth, content: document.documentElement.scrollWidth, height: innerHeight, contentHeight: document.documentElement.scrollHeight }))
        expect(size.content).toBeLessThanOrEqual(size.width + 1)
        expect(size.contentHeight).toBeLessThanOrEqual(size.height + 1)
        await capture(page, info, 'large-completion-choices')
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await mount(page, { kind: 'player', unit: 'colors' })
        await expect(page.locator('.kids-invitation-art')).toHaveCSS('transform', 'none')
        await page.getByRole('button', { name: '안내 듣고 활동 시작', exact: true }).click(); await played(page, 1)
        await page.getByRole('button', { name: '파랑', exact: true }).click(); await played(page, 2)
        const motion = await page.locator('.kids-guide .kids-character').evaluate(element => ({ animation: getComputedStyle(element).animationName, transform: getComputedStyle(element).transform }))
        expect(motion.animation).toBe('kids-gentle-feedback')
        expect(motion.transform).toBe('none')
        await page.emulateMedia({ reducedMotion: 'no-preference' })
      })
      expect(quizzes).toHaveLength(4)
      for (const quiz of quizzes) for (const question of quiz.questions) expect(Object.keys(question).sort()).toEqual(['choices', 'id', 'promptAudio'])

      for (const unit of ['colors', 'numbers', 'animals']) await test.step(`${unit}: all five real word-art pages`, async () => {
        await mount(page, { kind: 'book', unit })
        for (let index = 0; index < 5; index++) {
          await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page', String(index))
          await expect(page.locator('.kids-book-word-card')).toHaveCount(2)
          await expect.poll(() => page.locator('.kids-book-picture img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
          await geometry(page)
          await tapAndHear(page, page.getByRole('button', { name: '이 장면 읽어 주기', exact: true }))
          for (let spot = 0; spot < 2; spot++) await tapAndHear(page, page.locator('.kids-book-word-card').nth(spot))
          if (index === 0) await capture(page, info, `${unit}-book`)
          await page.getByRole('button', { name: '다음 활동', exact: true }).click()
        }
        expect(await page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.events.filter(event => event.type === 'activity-complete').length)).toBe(1)
      })

      await test.step('E directional tracing is input exposure, not correctness', async () => {
        await mount(page, { kind: 'trace' })
        const pad = page.getByRole('application', { name: /^E 따라 그리기/ })
        await expect(pad.locator('.kids-trace-guide-road')).toHaveAttribute('d', /^M.*H.*V/)
        await expect(page.getByRole('button', { name: '다음 활동', exact: true })).toHaveCount(0)
        await pad.focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight')
        await expect(pad).toHaveAttribute('data-drawn', 'true'); await geometry(page)
        await capture(page, info, 'E-trace')
        await page.getByRole('button', { name: '다음 활동', exact: true }).click()
        expect(await page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.events.at(-1)?.payload)).toMatchObject({ kind: 'trace', firstCorrect: null, assisted: false })
      })

      for (const variant of [false, true]) await test.step(`${variant ? 'quiz' : 'training'}: 14 original object atlas tiles`, async () => {
        await mount(page, { kind: 'atlas', variant })
        await expect(page.locator('[data-object-word] .kids-word-picture')).toHaveCount(14)
        const images = await page.locator('.kids-word-picture').evaluateAll(elements => elements.map(element => ({ image: getComputedStyle(element).backgroundImage, position: getComputedStyle(element).backgroundPosition })))
        expect(new Set(images.map(image => image.position)).size).toBe(14)
        expect(images.every(image => image.image.includes(variant ? '/quiz-objects.webp' : '/objects.svg'))).toBe(true)
        await page.evaluate(async () => { const urls = [...new Set([...document.querySelectorAll('.kids-word-picture')].map(element => getComputedStyle(element).backgroundImage.slice(5, -2)))]; await Promise.all(urls.map(url => new Promise<void>((resolve, reject) => { const image = new Image(); image.onload = () => image.naturalWidth > 0 ? resolve() : reject(new Error('Empty atlas')); image.onerror = () => reject(new Error('Atlas unavailable')); image.src = url }))) })
        await geometry(page); await capture(page, info, variant ? 'quiz-atlas' : 'training-atlas')
      })

      await test.step('five public three-choice quiz responses; local callback only', async () => {
        await mount(page, { kind: 'quiz', unit: 'colors' })
        await page.getByRole('button', { name: '소리 찾기 시작', exact: true }).click(); await played(page, 1)
        for (let index = 0; index < 5; index++) {
          await expect(page.locator('.kids-progress')).toHaveAttribute('aria-label', `5개 소리 중 ${index + 1}번째`)
          await expect(page.locator('.kids-answer')).toHaveCount(3); await geometry(page, true)
          await page.locator('.kids-answer').first().click()
          await expect(page.locator('.kids-answer:disabled')).toHaveCount(3)
          if (index === 0) await capture(page, info, 'quiz-three-choices')
          await page.getByRole('button', { name: '다음 소리', exact: true }).click()
          if (index < 4) await played(page, index + 2)
        }
        const events = await page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.events)
        expect(events.filter(event => event.type === 'quiz-submit')).toHaveLength(1)
        expect(events.find(event => event.type === 'quiz-submit')?.payload).toHaveLength(5)
        expect(events.some(event => event.type === 'refresh')).toBe(true)
      })

      await test.step('support comparison, supportive retry and fixture-seeded resume', async () => {
        await mount(page, { kind: 'support', unit: 'animals', supportIndex: 2 })
        await expect(page.locator('.kids-progress')).toHaveAttribute('aria-label', '5개 다시 만나기 중 3번째')
        let count = 0
        for (let index = 2; index < 5; index++) {
          await expect(page.getByRole('button', { name: '다시 만나기 다음', exact: true })).toHaveCount(0)
          await page.getByRole('button', { name: '함께 소리 듣기', exact: true }).click(); await played(page, ++count)
          for (let choice = 0; choice < 3; choice++) { await page.locator('.kids-answer').nth(choice).click(); await played(page, ++count) }
          await geometry(page, true)
          if (index === 2) {
            await capture(page, info, 'support-three-choices')
            await page.getByRole('button', { name: '다시 만나기 다음', exact: true }).click(); await played(page, ++count)
            await expect(page.locator('.kids-progress')).toHaveAttribute('aria-label', '5개 다시 만나기 중 3번째')
            await page.locator('.kids-answer').first().click(); await played(page, ++count)
          }
          await page.getByRole('button', { name: '다시 만나기 다음', exact: true }).click()
        }
        const events = await page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.events)
        expect(events.filter(event => event.type === 'support-local-response')).toHaveLength(4)
        expect(events.some(event => event.type === 'refresh')).toBe(true)
      })
      expect(runtime, 'uncaught fixture runtime errors').toEqual([])
      expect(unexpected, 'all network is intercepted local assets; no backend calls').toEqual([])
      expect(await page.evaluate(() => (window as unknown as { kidsCurriculumFixture: BrowserFixture }).kidsCurriculumFixture.audioFailed)).toEqual([])
      await info.attach('scope', { body: JSON.stringify({ evidence: 'UI_FIXTURE_ONLY', backendWrites: 0, realAccountCompletion: false, supportGrading: 'local scripted response; not server grading', resume: 'explicit fixture supportIndex=2; not DB resume', device: info.project.name }), contentType: 'application/json' })
      } finally {
        const audio = await page.evaluate(() => {
          const fixture = (window as unknown as { kidsCurriculumFixture?: BrowserFixture & { media?: HTMLMediaElement[]; audioErrors?: unknown[] } }).kidsCurriculumFixture
          return { played: fixture?.audioPlayed ?? [], rejected: fixture?.audioErrors ?? [], media: (fixture?.media ?? []).map(element => ({ path: new URL(element.currentSrc || element.src, location.href).pathname, errorCode: element.error?.code ?? null, readyState: element.readyState, networkState: element.networkState, paused: element.paused, currentTime: element.currentTime })) }
        }).catch(() => ({ unavailable: true }))
        await info.attach('media-diagnostics-no-account-data', { body: JSON.stringify({ evidence: 'UI_FIXTURE_ONLY', device: info.project.name, network: mediaNetwork, audio, unexpected, runtime }), contentType: 'application/json' })
        // Dispose native media before WebKit context teardown on Windows.
        await page.evaluate(() => { const fixture = (window as unknown as { kidsCurriculumFixture?: BrowserFixture }).kidsCurriculumFixture; for (const media of fixture?.media ?? []) { media.pause(); media.removeAttribute('src'); media.load() } }).catch(() => {})
        await page.close({ runBeforeUnload: false })
      }
})
