// apps/web/tests/e2e/play-expansion.ipad.spec.ts
// UI-only: real components, published media/native decoders and local response callbacks.
import { playActionAliases } from './fixtures/play-action-aliases'
import { voiceSrc } from '../../src/lib/play-content/voice'
import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import path from 'node:path'
import type { KidsActivity, KidsCourse, KidsUnitQuiz } from '../../src/components/kids/contracts'
import type { PlayBundle } from '../../src/app/kids/_data/bundles'

const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
let origin: string, server: Server
const mediaSockets = new Set<Socket>()
let closingMedia = false
let script: string, css: string
test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })
type HomeScene = { home: true; fullMap?: boolean; missionDays?: number; missionToday?: boolean; magazineDate?: string; growth?: boolean }
type Observation = { attempts: { kind: string; activityId: string }[]; played: string[]; errors: string[]; closed: number; factory?: { courses: KidsCourse[]; quiz: KidsUnitQuiz }; quizResponses?: { questionId: string; choiceWord: string }[]; mount: (scene: { activity: string } | { space: string; unitChants?: boolean; storyShelf?: boolean } | HomeScene | { factory: true }) => void }
async function mount(page: Page, scene: { activity: string } | { space: string; unitChants?: boolean; storyShelf?: boolean } | HomeScene | { factory: true }) { await page.evaluate(value => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.mount(value), scene) }
test.beforeAll(async () => {
  closingMedia = false
  // Native WebKit media requests need a real HTTP source, including byte ranges.
  // Only committed public child media is exposed on an ephemeral loopback port.
  server = createServer((request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')
      if (url.pathname === '/') { response.writeHead(200, { 'Content-Type': 'text/html' }); response.end('<html></html>'); return }
      const mediaRoot = path.join(web, 'public', 'kids'), file = path.resolve(web, 'public', `.${decodeURIComponent(url.pathname)}`)
      if (!url.pathname.startsWith('/kids/') || !file.startsWith(mediaRoot + path.sep) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); response.end(); return }
      const contentType = file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webp') ? 'image/webp' : file.endsWith('.png') ? 'image/png' : file.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg'
      const bytes = readFileSync(file), range = request.headers.range
      const headers = { 'Content-Type': contentType, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }
      if (range) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(range), start = match ? Number(match[1]) : bytes.length, end = match ? Math.min(match[2] ? Number(match[2]) : bytes.length - 1, bytes.length - 1) : -1
        if (start > end) { response.writeHead(416, { ...headers, 'Content-Range': `bytes */${bytes.length}` }); response.end(); return }
        response.writeHead(206, { ...headers, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${bytes.length}` }); response.end(request.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1)); return
      }
      response.writeHead(200, { ...headers, 'Content-Length': bytes.length }); response.end(request.method === 'HEAD' ? undefined : bytes)
    } catch { response.writeHead(404); response.end() }
  })
  server.on('connection', socket => {
    if (closingMedia) { socket.destroy(); return }
    mediaSockets.add(socket); socket.once('close', () => mediaSockets.delete(socket))
  })
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string; path: string }[] }> }
  const shim = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const result = await build({ entryPoints: [path.join(__dirname, 'fixtures/play-expansion-entry.tsx')], outfile: 'play-expansion-fixture.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { ...playActionAliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  script = result.outputFiles.find(file => file.path.endsWith('.js'))!.text
  const tokens = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8')
  css = 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + ['kids.css', 'kids-tablet.css', 'kids-guardian.css', 'kids-delight.css', 'kids-world.css', 'play-board.css', 'kids-course-trail.css', 'kids-home-dock.css', 'play-library.css', 'play-screens.css', 'play-landscape.css', 'play-motion.css', 'play-rotate.css'].map(name => readFileSync(path.join(web, 'src/components/kids', name), 'utf8')).join('\n') + result.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
  css = tokens + css
})
test.afterAll(async () => {
  if (!server) return
  closingMedia = true
  await new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
    // WebKit can preconnect without sending HTTP headers; closeAllConnections misses those sockets.
    for (const socket of mediaSockets) socket.destroy()
  })
  mediaSockets.clear()
})
async function setup(page: Page) {
  const errors: string[] = [], unexpected: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (route.request().method() !== 'GET' || url.origin !== origin) { unexpected.push(url.pathname); return route.abort() }
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<html></html>' })
    if (url.pathname === '/api/kids/open-videos') return route.fulfill({ json: { status: 'ready', lessons: [] } })
    if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204, body: '' })
    const file = path.resolve(web, 'public', `.${decodeURIComponent(url.pathname)}`)
    if (!url.pathname.startsWith('/kids/') || !file.startsWith(path.join(web, 'public') + path.sep) || !existsSync(file)) { unexpected.push(url.pathname); return route.abort() }
    return route.continue()
  })
  await page.goto(origin)
  await page.setContent(`<html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div class="play-rotate-gate" lang="en"><p class="play-rotate-text">Turn your pad sideways</p></div><div id="root"></div></body></html>`)
  await page.evaluate(() => { (window as unknown as { playExpansionFixture: Partial<Observation> }).playExpansionFixture = { attempts: [], played: [], errors: [], closed: 0 } })
  await page.addScriptTag({ content: script })
  return { errors, unexpected }
}
test('home controls are reachable and all thirty unit previews open beside their level', async ({ page }, info) => {
  test.slow() // four landscape pad viewports × thirty unit tiles; WebKit needs more than the default 30s.
  const observation = await setup(page)
  await mount(page, { home: true, fullMap: true, missionDays: 1 })
  for (const [width, height] of [[1440, 740], [1180, 820], [1024, 768], [1024, 640]]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('.play-dock-place')).toHaveCount(6)
    // Landscape pads keep one navigation edge: practice and extra tools open from More, and the profile button is the parent door.
    const more = page.locator('.world-more')
    if (await more.isVisible()) await more.click()
    for (const button of await page.locator('.kids-home-footer nav button:not(.world-more), .kids-start').all()) {
      if (await button.isVisible()) await button.click({ trial: true })
      else expect(await button.getAttribute('aria-label')).toBe('보호자 안내')
    }
    if (await more.isVisible()) await more.click()
    await page.getByRole('button', { name: '세계 지도 열기' }).click()
    await page.getByRole('button', { name: '소리 섬 길 보기' }).click()
    await expect(page.locator('.play-unit-tile .kids-word-art')).toHaveCount(30)
    await page.locator('.play-unit-tile').first().click()
    await expect(page.locator('.play-level-path').first().locator('.play-unit-preview button').first()).toBeInViewport()
    await page.screenshot({ path: info.outputPath(`unit-map-${width}.png`) })
    await page.getByRole('button', { name: '세계 지도로', exact: true }).click()
    await page.getByRole('button', { name: '홈으로', exact: true }).click()
  }
  expect(observation.errors).toEqual([])
  expect(observation.unexpected).toEqual([])
})

test('practice home entrances preserve the main course and six destinations', async ({ page }, info) => {
  const observation = await setup(page)
  await mount(page, { home: true })
  await expect(page.locator('.kids-home')).toBeVisible()
  const more = page.locator('.world-more')
  if (await more.isVisible()) await more.click()
  for (const label of ['자유 활동 고르기', '세 걸음 소리 도전']) {
    const button = page.getByRole('button', { name: label, exact: true })
    await expect(button).toBeInViewport(); const box = await button.boundingBox()
    expect(box!.width).toBeGreaterThanOrEqual(64); expect(box!.height).toBeGreaterThanOrEqual(64)
  }
  expect(await page.locator('.play-expansion-dock button').count()).toBe(6)
  await page.screenshot({ path: info.outputPath('practice-home.png') })
  await page.getByRole('button', { name: '자유 활동 고르기', exact: true }).click()
  await expect(page.getByRole('dialog', { name: '자유롭게 골라 하기' })).toBeVisible()
  await page.getByRole('button', { name: '홈으로', exact: true }).click()
  await expect(page.getByRole('button', { name: '자유 활동 고르기', exact: true })).toBeFocused()
  await page.getByRole('button', { name: '세 걸음 소리 도전', exact: true }).click()
  await expect(page.getByRole('dialog', { name: '세 가지 연습 도전' })).toBeVisible()
  await page.getByRole('button', { name: '홈으로', exact: true }).click()
  expect(await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts)).toEqual([])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
})

test('fifteen activity templates: real interactions, local envelopes and tablet layout', async ({ page }, info) => {
  test.setTimeout(150_000)
  const observation = await setup(page)
  const kinds = ['listen', 'trace', 'initial', 'repeat', 'book', 'listen-order', 'listen-find', 'listen-move', 'word-find', 'picture-match', 'word-bingo', 'listen-color', 'sound-compare', 'picture-card', 'chant']
  for (const kind of kinds) {
    await mount(page, { activity: kind })
    await expect(page.locator('main[data-fixture-activity]')).toHaveAttribute('data-fixture-activity', kind)
    await expect(page.locator('.kids-activity-board')).toBeVisible()
    if (kind === 'listen') { const labels = await page.locator('.kids-answer').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label'))); const target = labels.find(label => label === '빨강') ?? labels[0]!; await page.getByRole('button', { name: target, exact: true }).click(); if (!await page.getByRole('button', { name: '다음 활동', exact: true }).count()) for (const label of labels.slice(1)) { await page.getByRole('button', { name: label!, exact: true }).click(); if (await page.getByRole('button', { name: '다음 활동', exact: true }).count()) break } }
    else if (kind === 'trace') { await page.getByRole('application').focus(); await page.keyboard.press('ArrowDown') }
    else if (kind === 'initial') { const buttons = page.locator('.kids-answer'); for (let index = 0; index < await buttons.count(); index++) { await buttons.nth(index).click(); if (await page.getByRole('button', { name: '다음 활동', exact: true }).count()) break } }
    else if (kind === 'repeat') { await page.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' }).click() }
    else if (kind === 'book') { for (let index = 0; index < 5; index++) await page.getByRole('button', { name: '다음 활동', exact: true }).click() }
    else if (['listen-order', 'picture-match', 'word-bingo'].includes(kind)) { await page.getByRole('button', { name: '해', exact: true }).click(); await page.getByRole('button', { name: '달', exact: true }).click() }
    else if (['listen-find', 'listen-move', 'word-find'].includes(kind)) await page.getByRole('button', { name: '해', exact: true }).click()
    else if (kind === 'listen-color') await page.getByRole('button', { name: '노랑 물감' }).click()
    else if (kind === 'sound-compare') { await page.getByRole('button', { name: '1번째 소리 듣기' }).click(); await page.getByRole('button', { name: '다른 소리' }).click() }
    else { await page.getByRole('listitem', { name: '해 듣기' }).click(); await page.getByRole('listitem', { name: '달 듣기' }).click() }
    if (kind !== 'repeat' && kind !== 'book') await page.getByRole('button', { name: '다음 활동', exact: true }).click()
    await expect.poll(() => page.evaluate(value => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts.some(attempt => attempt.kind === value), kind)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    if (kind === 'listen-color' || kind === 'listen-order') await page.screenshot({ path: info.outputPath(`activity-${kind}.png`) })
  }
  expect(await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.errors)).toEqual([])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})
test('search and paint scenes: four choices, honest retry feedback and keyboard', async ({ page }, info) => {
  const observation = await setup(page)
  async function ready(kind: string) {
    await mount(page, { activity: kind })
    await expect(page.locator('main[data-fixture-activity]')).toHaveAttribute('data-fixture-activity', kind)
    await page.evaluate(async () => {
      const sources = [...document.querySelectorAll<HTMLElement>('.kids-word-picture')].map(element => element.style.backgroundImage.slice(5, -2))
      await Promise.all([...new Set(sources)].map(src => { const image = new Image(); image.src = src; return image.decode() }))
    })
  }
  async function allButtonsFit() {
    for (const button of await page.getByRole('button').all()) {
      if (!await button.isVisible()) continue
      const bounds = await button.boundingBox()
      expect(bounds!.width).toBeGreaterThanOrEqual(64); expect(bounds!.height).toBeGreaterThanOrEqual(64)
      expect(bounds!.x).toBeGreaterThanOrEqual(0); expect(bounds!.y).toBeGreaterThanOrEqual(0)
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width)
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(page.viewportSize()!.height)
    }
  }
  await ready('listen-find')
  const objects = page.locator('.play-search-object')
  await expect(objects).toHaveCount(4)
  const positions = await objects.evaluateAll(nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom } }))
  for (let a = 0; a < positions.length; a++) for (let b = a + 1; b < positions.length; b++) {
    const first = positions[a], second = positions[b]
    expect(Math.max(second.x - first.right, first.x - second.right, second.y - first.bottom, first.y - second.bottom)).toBeGreaterThanOrEqual(24)
  }
  await allButtonsFit(); await page.screenshot({ path: info.outputPath('find-ready.png') })
  await page.getByRole('button', { name: '달', exact: true }).click()
  await expect(page.locator('.kids-hint')).toHaveCount(0)
  await page.getByRole('button', { name: '달', exact: true }).click()
  await expect(page.getByRole('button', { name: '해', exact: true })).toHaveClass(/kids-hint/)
  await expect(page.getByRole('button', { name: '해', exact: true })).toHaveCSS('border-top-style', 'dashed')
  await page.getByRole('button', { name: '해', exact: true }).focus(); await page.keyboard.press('Enter')
  await expect(page.locator('[data-found=true]')).toHaveCount(1)
  await expect(page.locator('.play-search-object[data-found=true]')).toHaveCSS('opacity', '1')
  await expect(page.locator('.play-search-object.kids-hint')).toHaveCount(0)
  await allButtonsFit(); await page.screenshot({ path: info.outputPath('find-found.png') })
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  await ready('listen-color')
  await expect(page.locator('.play-paint-pot')).toHaveCount(4)
  await expect(page.locator('.play-paint-paper')).toHaveAttribute('data-painted', 'false')
  await allButtonsFit(); await page.screenshot({ path: info.outputPath('paint-ready.png') })
  await page.getByRole('button', { name: '파랑 물감', exact: true }).click()
  await expect(page.locator('.play-paint-paper')).toHaveAttribute('data-paint-id', 'blue')
  await expect(page.locator('.play-paper-complete')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '다음 활동', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '파랑 물감', exact: true }).click()
  await expect(page.getByRole('button', { name: '노랑 물감', exact: true })).toHaveCSS('border-top-style', 'dashed')
  await page.getByRole('button', { name: '노랑 물감', exact: true }).focus(); await page.keyboard.press('Space')
  await expect(page.locator('.play-paint-paper')).toHaveAttribute('data-paint-id', 'yellow')
  await expect(page.getByRole('button', { name: '노랑 물감', exact: true })).toHaveCSS('opacity', '1')
  await expect(page.locator('.play-paper-strokes g')).toHaveAttribute('stroke', '#ffd54f')
  await allButtonsFit(); await page.screenshot({ path: info.outputPath('paint-applied.png') })
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  const attempts = await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts)
  expect(attempts).toMatchObject([{ kind: 'listen-find', firstResponse: ['moon'], firstCorrect: false, assisted: true }, { kind: 'listen-color', firstResponse: ['blue'], firstCorrect: false, assisted: true }])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.screenshot({ path: info.outputPath('paint-reduced-motion.png') })
  await page.close({ runBeforeUnload: false })
})

test('six spaces: authored content, three separate games and home return', async ({ page }, info) => {
  test.setTimeout(120_000)
  const observation = await setup(page)
  for (const space of ['theater', 'chant', 'words', 'games', 'stickers', 'inbox']) {
    await mount(page, { space }); await expect(page.locator(`dialog[data-space="${space}"]`)).toBeVisible()
    await page.getByRole('button', { name: '이 공간 안내 듣기' }).click()
    await expect.poll(() => page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.played)).toContain(voiceSrc(`/kids/media/expansion/space-${space}.wav`))
    if (space === 'theater') { await page.getByRole('button', { name: '핍의 소풍 이야기 시작' }).click(); await expect(page.locator('.play-story-frame')).toBeVisible(); await page.getByRole('button', { name: '낱말 자막과 함께 듣기' }).click(); for (let index = 0; index < 3; index++) await page.getByRole('button', { name: '다음 이야기 장면' }).click(); await expect(page.locator('.play-story-dots')).toHaveAttribute('aria-label', '4개 장면 중 4번째') }
    if (space === 'words') { await page.getByRole('button', { name: '해 낱말 카드' }).click(); await expect(page.getByRole('button', { name: '내 목소리 녹음' })).toBeVisible(); await page.getByRole('button', { name: '목록으로' }).click() }
    if (space === 'games') for (const label of ['짝 뒤집기 놀이', '낱말 낚시 놀이', '그림 빙고 놀이']) {
      const game = page.getByRole('button', { name: label, exact: true })
      if (!await game.isVisible()) await page.getByRole('button', { name: /놀이 모두 보기/ }).click()
      await game.click()
      await expect(page.locator('.play-game-board')).toBeVisible()
      await page.getByRole('button', { name: '목록으로' }).click()
    }
    if (space === 'inbox') { await page.getByRole('button', { name: '새 칭찬 편지' }).click(); await expect(page.locator('[data-opened=true]')).toHaveCount(1) }
    await expect(page.getByRole('button', { name: '홈으로', exact: true })).toBeInViewport()
    if (space === 'games' || space === 'theater' || space === 'chant') await page.screenshot({ path: info.outputPath(`space-${space}.png`) })
    await page.getByRole('button', { name: '홈으로', exact: true }).click(); await expect(page.locator('dialog')).toHaveCount(0)
  }
  expect(await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.errors)).toEqual([])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

test('unit chant shelf: all 30 topics, complete word groups, keyboard and no learning writes', async ({ page }, info) => {
  const observation = await setup(page)
  await mount(page, { space: 'chant', unitChants: true })
  await expect(page.getByRole('list', { name: '박자에 맞춰 낱말 말하기' })).toBeVisible()
  await expect(page.getByRole('listitem', { name: '가방 듣기', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '박자에 맞춰 다음 낱말 듣기' }).click()
  await expect(page.locator('[data-visited=true]')).toHaveCount(1)
  await page.getByRole('button', { name: '다음 낱말 묶음', exact: true }).click()
  await expect(page.locator('[data-visited=true]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '박자에 맞춰 다음 낱말 듣기' })).toBeFocused()
  await page.getByRole('button', { name: '다른 유닛 챈트 고르기' }).click()
  const seen = new Set<string>()
  for (let index = 0; index < 5; index++) {
    await expect(page.locator('.play-chant-record')).toHaveCount(6)
    for (const id of await page.locator('.play-chant-record').evaluateAll(elements => elements.map(element => element.getAttribute('data-unit')!))) seen.add(id)
    for (const control of await page.locator('.play-chant-library button').all()) {
      await expect(control).toBeInViewport()
      const bounds = await control.boundingBox(); expect(bounds!.width).toBeGreaterThanOrEqual(64); expect(bounds!.height).toBeGreaterThanOrEqual(64)
    }
    if (index === 0) {
      await page.evaluate(async () => { const urls = [...document.querySelectorAll<HTMLElement>('.kids-word-picture')].map(element => element.style.backgroundImage.slice(5, -2)); await Promise.all([...new Set(urls)].map(src => { const picture = new Image(); picture.src = src; return picture.decode() })) })
      await page.screenshot({ path: info.outputPath('chant-topic-shelf.png') })
    }
    if (index < 4) await page.getByRole('button', { name: '다음 챈트 선반' }).click()
  }
  expect(seen.size).toBe(30)
  const last = page.getByRole('button', { name: '소리 섬 되짚기 챈트 듣기' })
  await last.focus(); await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '박자에 맞춰 다음 낱말 듣기' })).toBeFocused()
  await page.getByRole('button', { name: '다음 낱말 묶음' }).click()
  for (let index = 0; index < 3; index++) await page.getByRole('button', { name: '박자에 맞춰 다음 낱말 듣기' }).click()
  await expect(page.getByRole('button', { name: '다음 활동', exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as unknown as { playExpansionFixture: Observation & { media: { state: string }[] } }).playExpansionFixture.media.filter(item => item.state === 'playing').length)).toBeGreaterThan(0)
  await page.screenshot({ path: info.outputPath('chant-unit-player.png') })
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  await expect(page.locator('.play-chant-record')).toHaveCount(6)
  await expect(page.getByRole('button', { name: '소리 섬 되짚기 챈트 듣기' })).toBeFocused()
  expect(await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts)).toEqual([])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.getByRole('button', { name: '홈으로', exact: true }).click()
  await expect(page.locator('dialog')).toHaveCount(0)
  await page.close({ runBeforeUnload: false })
})

test('two original stories: picture selection, four snack scenes and safe home return', async ({ page }, info) => {
  test.setTimeout(90000)
  const observation = await setup(page)
  await mount(page, { space: 'theater', storyShelf: true })
  await expect(page.locator('[data-story-cover]')).toHaveCount(2)
  const snack = page.getByRole('button', { name: '핍의 간식 나눔 이야기 보기', exact: true })
  await expect(snack).toBeInViewport()
  await page.locator('[data-story-cover] img').evaluateAll(async images => { await Promise.all(images.map(image => (image as HTMLImageElement).decode())) })
  await page.screenshot({ path: info.outputPath('story-picture-shelf.png') })
  await snack.focus(); await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '핍의 간식 나눔 이야기 시작', exact: true }).click()
  for (let index = 0; index < 4; index++) {
    await expect(page.locator('.play-story-dots')).toHaveAttribute('aria-label', `4개 장면 중 ${index + 1}번째`)
    await expect.poll(() => page.evaluate(value => (window as unknown as { playExpansionFixture: Observation & { media: { src: string; state: string }[] } }).playExpansionFixture.media.some(item => item.src.endsWith(`story-snack-v1-${value}.wav`) && item.state === 'playing'), index + 1)).toBe(true)
    await expect(page.locator('.play-story-lines')).toHaveCount(0)
    await expect(page.getByRole('button', { name: '이 장면 이야기 다시 듣기' })).toBeInViewport()
    for (const button of await page.locator('.play-story-theater button').all()) {
      await expect(button).toBeInViewport()
      const bounds = await button.boundingBox(); expect(bounds!.width).toBeGreaterThanOrEqual(64); expect(bounds!.height).toBeGreaterThanOrEqual(64)
    }
    if (index === 0 || index === 3) await page.screenshot({ path: info.outputPath(`snack-scene-${index + 1}.png`) })
    if (index < 3) await page.getByRole('button', { name: '다음 이야기 장면', exact: true }).click()
  }
  await page.getByRole('button', { name: '목록으로', exact: true }).click()
  await expect(snack).toBeFocused()
  await page.getByRole('button', { name: '핍의 소풍 이야기 보기', exact: true }).click()
  await page.getByRole('button', { name: '핍의 소풍 이야기 시작' }).click()
  await expect(page.locator('.play-story-dots')).toHaveAttribute('aria-label', '4개 장면 중 1번째')
  expect(await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts)).toEqual([])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.getByRole('button', { name: '홈으로', exact: true }).click()
  await expect(page.locator('dialog')).toHaveCount(0)
  await page.close({ runBeforeUnload: false })
})

test('listening scenes: selected cargo, canceled drag, delivery and keyboard evidence', async ({ page }, info) => {
  const observation = await setup(page)
  async function artworkReady() {
    await page.evaluate(async () => {
      const sources = [...document.querySelectorAll<HTMLElement>('.kids-word-picture')].map(element => element.style.backgroundImage.slice(5, -2))
      await Promise.all([...new Set(sources)].map(src => { const picture = new Image(); picture.src = src; return picture.decode() }))
    })
  }
  await mount(page, { activity: 'listen-order' })
  await expect(page.locator('main[data-fixture-activity]')).toHaveAttribute('data-fixture-activity', 'listen-order')
  await expect(page.locator('.play-cargo-sequence [data-filled=true]')).toHaveCount(0)
  await page.getByRole('button', { name: '해', exact: true }).click()
  await expect(page.locator('.play-cargo-sequence [data-filled=true]')).toHaveCount(1)
  await artworkReady()
  await page.screenshot({ path: info.outputPath('order-selected-cargo.png') })
  await page.getByRole('button', { name: '달', exact: true }).click()
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  await mount(page, { activity: 'listen-move' })
  await expect(page.locator('main[data-fixture-activity]')).toHaveAttribute('data-fixture-activity', 'listen-move')
  await expect(page.locator('.play-delivery-boat')).toHaveAttribute('data-delivered', 'false')
  await artworkReady()
  const source = page.getByRole('button', { name: '해', exact: true })
  const bounds = await source.boundingBox(), boat = await page.locator('.play-delivery-boat').boundingBox()
  expect(bounds).not.toBeNull(); expect(boat).not.toBeNull()
  const sx = bounds!.x + bounds!.width / 2, sy = bounds!.y + bounds!.height / 2
  const dx = boat!.x + boat!.width / 2, dy = boat!.y + boat!.height / 2
  await page.screenshot({ path: info.outputPath('move-ready.png') })
  await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(sx + 20, sy - 30, { steps: 4 }); await page.mouse.up()
  await expect(page.getByRole('button', { name: '다음 활동', exact: true })).toHaveCount(0)
  await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(dx, dy, { steps: 10 })
  await expect(page.locator('.play-delivery-boat')).toHaveAttribute('data-over', 'true')
  await page.mouse.up()
  await expect(page.locator('.play-delivery-boat')).toHaveAttribute('data-delivered', 'true')
  await expect(page.locator('.play-delivery-floating')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('move-delivered.png') })
  for (const button of await page.getByRole('button').all()) {
    if (!await button.isVisible()) continue
    const rect = await button.boundingBox()
    expect(rect!.width).toBeGreaterThanOrEqual(64); expect(rect!.height).toBeGreaterThanOrEqual(64)
    expect(rect!.y).toBeGreaterThanOrEqual(0); expect(rect!.y + rect!.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  }
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  await mount(page, { activity: 'listen-order' })
  await expect(page.locator('main[data-fixture-activity]')).toHaveAttribute('data-fixture-activity', 'listen-order')
  await mount(page, { activity: 'listen-move' })
  await expect(page.locator('main[data-fixture-activity]')).toHaveAttribute('data-fixture-activity', 'listen-move')
  await page.getByRole('button', { name: '달', exact: true }).focus(); await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '해', exact: true }).focus(); await page.keyboard.press('Space')
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
  const attempts = await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts)
  expect(attempts).toMatchObject([
    { kind: 'listen-order', firstResponse: ['sun', 'moon'], firstCorrect: true },
    { kind: 'listen-move', firstResponse: ['sun'], firstCorrect: true },
    { kind: 'listen-move', firstResponse: ['moon'], firstCorrect: false },
  ])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.screenshot({ path: info.outputPath('move-reduced-motion.png') })
  await page.close({ runBeforeUnload: false })
})

test('daily mission and five weekly footprints preserve the home actions', async ({ page }, info) => {
  const observation = await setup(page)
  await mount(page, { home: true, missionDays: 2 })
  await expect(page.locator('.play-mission-steps>span')).toHaveCount(5)
  await expect(page.locator('.play-mission-steps>[data-earned=true]')).toHaveCount(2)
  await expect(page.getByRole('link', { name: '오늘 코스 시작', exact: true })).toBeVisible()
  await expect.poll(() => page.locator('main img').evaluateAll(images => images.length > 0 && images.every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true)
  for (const control of await page.locator('.kids-home-header button,.play-expansion-dock button:visible').all()) await expect(control).toBeInViewport()
  await page.screenshot({ path: info.outputPath('mission-home-two-days.png') })
  await page.getByRole('button', { name: '보호자와 프로필 보기', exact: true }).click()
  const gateWords = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const instruction = await page.getByTestId('kids-gate-instruction').innerText()
  for (const word of instruction.split(' 순서로')[0].split(', ')) await page.getByRole('button', { name: `숫자 ${gateWords.indexOf(word)}`, exact: true }).click()
  const parent = page.locator('.kids-adult-dialog:not(.kids-parent-gate)')
  await expect(parent).toBeVisible()
  await expect(parent.locator('.play-guardian-mission')).not.toHaveAttribute('open', '')
  await parent.locator('.play-guardian-mission>summary').focus(); await page.keyboard.press('Enter')
  await expect(parent.locator('.play-guardian-mission')).toHaveAttribute('open', '')
  await expect(parent.locator('.play-mission-steps>[data-earned=true]')).toHaveCount(2)
  await expect(parent.locator('.play-guardian-mission')).toContainText('숙달로 세지 않아요')
  await page.screenshot({ path: info.outputPath('mission-guardian.png') })
  await parent.getByRole('button', { name: '닫기', exact: true }).click()
  await mount(page, { home: true, missionDays: 5, missionToday: true })
  await expect(page.locator('.play-mission-steps>[data-earned=true]')).toHaveCount(5)
  await expect(page.locator('.play-mission-today')).toHaveAttribute('data-complete', 'true')
  await expect(page.getByRole('link', { name: '오늘 코스 시작', exact: true })).toHaveCount(0)
  await expect(page.locator('.play-expansion-dock button')).toHaveCount(6)
  await page.screenshot({ path: info.outputPath('mission-home-five-days.png') })
  await mount(page, { home: true, missionDays: 0 })
  await expect(page.locator('.play-mission-steps>[data-earned=true]')).toHaveCount(0)
  await expect(page.locator('.play-mission-today')).toHaveAttribute('data-complete', 'false')
  await mount(page, { home: true })
  await expect(page.locator('.play-mission')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

test('weekly magazine uses pictures and sound for story chant books and guardian handoff', async ({ page }, info) => {
  const observation = await setup(page)
  await mount(page, { home: true })
  await page.getByRole('button', { name: '칭찬 우편함 열기', exact: true }).click()
  await page.getByRole('button', { name: '이번 주 매거진 열기', exact: true }).click()
  const magazine = page.getByRole('dialog', { name: '이번 주 매거진', exact: true })
  await expect(magazine).toBeVisible()
  await expect(magazine.locator('.play-magazine-book')).toHaveCount(2)
  await expect.poll(() => page.evaluate(() => { const fixture = (window as unknown as { playExpansionFixture: Observation & { media: { src: string; state: string; ready: number }[] } }).playExpansionFixture; return JSON.stringify({ guide: fixture.played.some(src => /magazine-.*-v1.wav$/.test(src)), media: fixture.media, errors: fixture.errors, visibility: document.visibilityState }) })).toContain('"guide":true')
  await expect.poll(() => magazine.locator('img').evaluateAll(images => images.every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true)
  const cover = await magazine.locator('.play-magazine-story-crop').boundingBox()
  expect(cover!.width / cover!.height).toBeCloseTo(2, 1)
  for (const control of await magazine.locator('.play-magazine-picks>button').all()) {
    await expect(control).toBeInViewport({ ratio: 1 })
    const box = await control.boundingBox(); expect(box!.width).toBeGreaterThanOrEqual(64); expect(box!.height).toBeGreaterThanOrEqual(64)
  }
  await page.screenshot({ path: info.outputPath('magazine-spread.png') })
  await magazine.getByRole('button', { name: '이번 주 핍의 소풍 이야기' }).click()
  await magazine.getByRole('button', { name: '핍의 소풍 이야기 시작' }).click()
  for (let index = 0; index < 3; index++) await magazine.getByRole('button', { name: '다음 이야기 장면', exact: true }).click()
  await magazine.getByRole('button', { name: '이야기를 마치고 홈으로' }).click()
  await expect(magazine.locator('.play-magazine-picks')).toBeVisible()
  await magazine.getByRole('button', { name: '이번 주 낱말 챈트', exact: true }).click()
  for (let index = 0; index < 4; index++) await magazine.getByRole('button', { name: '박자에 맞춰 다음 낱말 듣기', exact: true }).click()
  await magazine.getByRole('button', { name: '다음 활동', exact: true }).click()
  for (const index of [1, 2]) {
    await magazine.getByRole('button', { name: `이번 주 ${index}번째 그림책 읽기`, exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Read the book again', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Close the book', exact: true }).click()
  }
  await magazine.getByRole('button', { name: '매거진 안내 다시 듣기', exact: true }).focus(); await page.keyboard.press('Enter')
  await magazine.getByRole('button', { name: '보호자와 인쇄 놀이 확인', exact: true }).click()
  const gateWords = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const instruction = await page.getByTestId('kids-gate-instruction').innerText()
  for (const word of instruction.split(' 순서로')[0].split(', ')) await page.getByRole('button', { name: `숫자 ${gateWords.indexOf(word)}`, exact: true }).click()
  const parent = page.locator('.kids-adult-dialog:not(.kids-parent-gate)')
  await expect(parent.getByRole('region', { name: '이번 주 매거진 안내' })).toContainText('준비 중')
  await parent.getByRole('region', { name: '이번 주 매거진 안내' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('magazine-guardian.png') })
  await parent.getByRole('button', { name: '닫기', exact: true }).click()
  await page.evaluate(async () => { for (const theme of ['sky', 'family', 'colors', 'nature']) { const audio = new Audio(`/kids/media/expansion/magazine-${theme}-v1.wav`); await audio.play(); audio.pause() } })
  expect(await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts)).toEqual([])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

test('weekly magazine rotates the vetted story with matching cover scenes sound and return focus', async ({ page }, info) => {
  const observation = await setup(page)
  await mount(page, { home: true, magazineDate: '2026-12-14T03:00:00Z' })
  await page.getByRole('button', { name: '칭찬 우편함 열기', exact: true }).click()
  await page.getByRole('button', { name: '이번 주 매거진 열기', exact: true }).click()
  const magazine = page.getByRole('dialog', { name: '이번 주 매거진', exact: true })
  const cover = magazine.getByRole('button', { name: '이번 주 핍의 간식 나눔 이야기', exact: true })
  await expect(cover.locator('img')).toHaveAttribute('src', '/kids/media/expansion/story-snack-v1.svg')
  await expect.poll(() => cover.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await expect(cover).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: info.outputPath('weekly-snack-cover.png') })
  await cover.focus(); await page.keyboard.press('Enter')
  await magazine.getByRole('button', { name: '핍의 간식 나눔 이야기 시작', exact: true }).click()
  for (let index = 1; index <= 4; index++) {
    await expect(magazine.locator('.play-story-atlas')).toHaveAttribute('src', '/kids/media/expansion/story-snack-v1.svg')
    await expect.poll(() => page.evaluate(suffix => (window as unknown as { playExpansionFixture: Observation & { media: { src: string; state: string }[] } }).playExpansionFixture.media.some(item => item.src.endsWith(suffix) && item.state === 'playing'), `story-snack-v1-${index}.wav`)).toBe(true)
    if (index === 1) await page.screenshot({ path: info.outputPath('weekly-snack-scene.png') })
    if (index < 4) await magazine.getByRole('button', { name: '다음 이야기 장면', exact: true }).click()
  }
  await magazine.getByRole('button', { name: '이야기를 마치고 홈으로', exact: true }).click()
  await expect(cover).toBeFocused()
  await expect(cover.locator('img')).toHaveAttribute('src', '/kids/media/expansion/story-snack-v1.svg')
  await magazine.getByRole('button', { name: '홈으로', exact: true }).click()
  expect(await page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts)).toEqual([])
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

test('guardian exports a private record file with retry and native download', async ({ page }, info) => {
  const observation = await setup(page)
  let requests = 0
  await page.route('**/everyen/play/records?*', async route => {
    requests++
    if (requests === 1) await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Unavailable"}' })
    else await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ format: 'everyen-play-records', version: 1, records: { profile: [{ display_name: '별이' }] } }) })
  })
  await mount(page, { home: true, missionDays: 2 })
  await page.getByRole('button', { name: '보호자와 프로필 보기', exact: true }).click()
  const words = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
  const instruction = await page.getByTestId('kids-gate-instruction').innerText()
  for (const word of instruction.split(' 순서로')[0].split(', ')) await page.getByRole('button', { name: `숫자 ${words.indexOf(word)}`, exact: true }).click()
  const parent = page.locator('.kids-adult-dialog:not(.kids-parent-gate)')
  const summary = parent.locator('summary').filter({ hasText: '학습 기록 내려받기' })
  await expect(summary).toBeVisible(); await summary.focus(); await page.keyboard.press('Enter')
  const button = parent.getByRole('button', { name: 'JSON 기록 내려받기', exact: true })
  await button.scrollIntoViewIfNeeded(); await expect(button).toBeInViewport()
  const bounds = await button.boundingBox(); expect(bounds!.height).toBeGreaterThanOrEqual(44)
  await button.click(); await expect(parent.getByRole('alert').filter({ hasText: '파일을' })).toContainText('파일을 만들지 못했어요')
  const ready = page.waitForEvent('download')
  await button.focus(); await page.keyboard.press('Enter')
  const download = await ready
  expect(download.suggestedFilename()).toBe('everyen-play-records.json')
  const downloaded = await download.path()
  expect(JSON.parse(readFileSync(downloaded!, 'utf8')).format).toBe('everyen-play-records')
  await expect(parent.getByRole('status').filter({ hasText: '다운로드 목록' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('guardian-record-download.png') })
  expect(requests).toBe(2); expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

test('actual Play home: six-place dock, world map and five-question placement UI', async ({ page }, info) => {
  test.setTimeout(120_000)
  const observation = await setup(page)
  await mount(page, { home: true })
  await expect(page.locator('.play-expansion-dock button')).toHaveCount(6)
  await expect(page.getByRole('link', { name: '오늘 코스 시작', exact: true })).toBeVisible()
  await expect.poll(() => page.locator('main img').evaluateAll(images => images.length > 0 && images.every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true)
  // Landscape pads hide the parent tile: the profile button is the parent door. Every shown destination fits fully.
  expect(await page.locator('.play-expansion-dock button').evaluateAll(buttons => buttons.filter(button => button.checkVisibility()).every(button => { const bounds = button.getBoundingClientRect(); return bounds.left >= 0 && bounds.top >= 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight && bounds.width >= 64 && bounds.height >= 64 })), 'all six pictured destinations fit fully inside the tablet').toBe(true)
  if (await page.evaluate(() => matchMedia('(orientation:landscape) and (min-width:960px)').matches)) {
    const cards = page.locator('.kids-course-card button')
    await expect(cards.first()).toBeVisible()
    await expect.poll(() => cards.evaluateAll(buttons => buttons.every(button => {
      const box = button.getBoundingClientRect()
      return box.width >= 64 && box.height >= 64 && box.bottom <= innerHeight &&
        button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
    }))).toBe(true)
  }
  await page.screenshot({ path: info.outputPath('actual-home-expansion.png'), animations: 'disabled' })
  const more = page.locator('.world-more')
  if (await more.isVisible()) {
    await expect(page.getByRole('button', { name: '낱말 챈트 열기' })).toBeHidden()
    await more.click()
    await expect(more).toHaveAttribute('aria-expanded', 'true')
  }
  for (const label of ['그림 이야기 극장', '내 단어 그림 사전', '놀이터 열기', '낱말 챈트 열기', '스티커북 열기', '칭찬 우편함 열기']) {
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect(page.locator('.play-space')).toBeVisible()
    await page.getByRole('button', { name: '홈으로', exact: true }).click()
  }
  await page.getByRole('button', { name: '세계 지도 열기' }).click()
  await page.getByRole('button', { name: '소리 섬 길 보기' }).click()
  await expect(page.locator('.play-level-path')).toHaveCount(1)
  await page.getByRole('button', { name: '홈으로', exact: true }).click()
  await page.getByRole('button', { name: '처음 소리 여행 시작 위치 찾기' }).click()
  await page.getByRole('button', { name: '평가 소리 듣기 시작' }).click()
  for (let question = 0; question < 5; question++) {
    await page.locator('.play-assessment .kids-answer').first().click()
    await page.getByRole('button', { name: '다음 평가 소리' }).click()
  }
  await expect(page.getByRole('button', { name: '소리 여행 홈으로' })).toBeVisible()
  await page.getByRole('button', { name: '소리 여행 홈으로' }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

test('tablet touch and rotation preserve the first choice; portrait shows only the turn-sideways gate', async ({ page, hasTouch }, info) => {
  test.skip(!hasTouch, 'Requires an emulated touch tablet; desktop regression is covered separately')
  const observation = await setup(page)
  const original = page.viewportSize()!
  const rotated = { width: original.height, height: original.width }
  const tap = async (name: string) => {
    const control = page.getByRole('button', { name, exact: true })
    await expect(control).toBeVisible()
    const box = await control.boundingBox()
    expect(box).not.toBeNull()
    await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2)
  }
  await mount(page, { activity: 'listen-order' })
  await tap('해')
  await expect(page.locator('.play-sequence [data-filled="true"]')).toHaveCount(1)
  // Play 는 가로 패드 전용 — 세로로 돌리면 문만 보이고 앱은 가려진다. 다시 가로로 돌리면 고른 것이 그대로다.
  await page.setViewportSize(rotated)
  await expect(page.locator('.play-rotate-gate')).toBeVisible()
  await expect(page.locator('#root')).toBeHidden()
  await page.setViewportSize(original)
  await expect(page.locator('.play-rotate-gate')).toBeHidden()
  await expect(page.locator('.play-sequence [data-filled="true"]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: '해', exact: true })).toBeDisabled()
  await tap('달')
  await tap('다음 활동')
  await expect.poll(() => page.evaluate(() => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.attempts.length)).toBe(1)
  await mount(page, { home: true })
  await page.setViewportSize(rotated)
  await expect(page.locator('.play-rotate-gate')).toBeVisible()
  await page.setViewportSize(original)
  {
    const dock = page.locator('.play-expansion-dock button')
    await expect(dock).toHaveCount(6)
    await expect.poll(() => dock.evaluateAll(buttons => buttons.filter(button => button.checkVisibility()).every(button => {
      const bounds = button.getBoundingClientRect()
      return bounds.width >= 64 && bounds.height >= 64 && bounds.left >= 0 && bounds.top >= 0 && bounds.right <= innerWidth + 1 && bounds.bottom <= innerHeight + 1
    }))).toBe(true)
    await tap('그림 이야기 극장')
    await expect(page.locator('.play-space')).toBeVisible()
    await tap('홈으로')
  }
  await page.screenshot({ path: info.outputPath('touch-rotation-home.png') })
  expect(observation.errors).toEqual([])
  expect(observation.unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

async function performAuthoredActivity(page: Page, activity: KidsActivity) {
  switch (activity.kind) {
    case 'listen': case 'listen-find': case 'listen-move': case 'word-find': await page.getByRole('button', { name: activity.target.ko, exact: true }).click(); break
    case 'listen-order': case 'picture-match': case 'word-bingo': for (const word of activity.sequence) await page.getByRole('button', { name: word.ko, exact: true }).click(); break
    case 'listen-color': await page.getByRole('button', { name: `${activity.palette.find(paint => paint.id === activity.answer)!.ko} 물감`, exact: true }).click(); break
    case 'sound-compare': await page.getByRole('button', { name: activity.pair[0].word === activity.pair[1].word ? '같은 소리' : '다른 소리', exact: true }).click(); break
    case 'picture-card': case 'chant': for (const word of activity.words) await page.getByRole('listitem', { name: `${word.ko} 듣기`, exact: true }).click(); break
    case 'initial': await page.getByRole('button', { name: `글자 ${activity.answer}`, exact: true }).click(); break
    case 'trace': await page.getByRole('application').focus(); await page.keyboard.press('ArrowDown'); break
    case 'repeat': await page.getByRole('button', { name: '녹음 없이 소리 내어 말했어요', exact: true }).click(); return
    case 'book': for (let index = 0; index < activity.pages.length; index++) { await page.getByRole('button', { name: '이 장면 읽어 주기', exact: true }).click(); await expect.poll(() => page.evaluate(src => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.played.includes(src), activity.pages[index].audio)).toBe(true); await page.getByRole('button', { name: '다음 활동', exact: true }).click() } return
  }
  await page.getByRole('button', { name: '다음 활동', exact: true }).click()
}

test('factory my-room unit: five authored days, thirty activities and a public five-question quiz', async ({ page }, info) => {
  test.setTimeout(240_000)
  // Answer keys stay in this Node-only driver; the browser receives only public quiz fields.
  const bundle = JSON.parse(readFileSync(path.join(root, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8')) as PlayBundle
  const unit = bundle.units.find(item => item.id === 'my-room')!
  const courses = unit.courseIds.map(id => bundle.courses.find(course => course.id === id)!)
  expect(courses.map(course => course.activities.length)).toEqual([6, 6, 6, 6, 6])
  const authoredQuiz = bundle.quizzes.find(quiz => quiz.id === unit.quizId)!
  const quiz: KidsUnitQuiz = { id: authoredQuiz.id, unitId: authoredQuiz.unitId, revision: authoredQuiz.revision, questions: authoredQuiz.questions.map(({ id, promptAudio, choices }) => ({ id, promptAudio, choices })) }
  expect(JSON.stringify(quiz)).not.toContain('"answer"')
  const observation = await setup(page)
  await page.evaluate(value => { (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.factory = value }, { courses, quiz })
  await mount(page, { factory: true })
  for (let day = 0; day < courses.length; day++) {
    const course = courses[day]
    await expect(page.locator('[data-factory-day]')).toHaveAttribute('data-factory-day', String(day + 1))
    await page.getByRole('button', { name: '공장 코스 소리로 시작', exact: true }).click()
    for (const activity of course.activities) {
      await expect(page.locator('[data-factory-activity]')).toHaveAttribute('data-factory-activity', activity.id)
      await page.getByRole('button', { name: '공장 활동 안내 듣기', exact: true }).click()
      await expect.poll(() => page.evaluate(src => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.played.includes(src), voiceSrc(activity.instructionAudio))).toBe(true)
      await performAuthoredActivity(page, activity)
    }
    await expect(page.locator('[data-factory-phase]')).toHaveAttribute('data-factory-phase', 'end')
    await page.getByRole('button', { name: day === courses.length - 1 ? '공장 유닛 소리 찾기로' : '다음 날 공장 코스로', exact: true }).click()
  }
  await page.getByRole('button', { name: '소리 찾기 시작', exact: true }).click()
  for (let index = 0; index < authoredQuiz.questions.length; index++) {
    const question = authoredQuiz.questions[index]
    await expect(page.locator('.kids-unit-quiz .kids-progress')).toHaveAttribute('aria-label', `5개 소리 중 ${index + 1}번째`)
    await expect.poll(() => page.evaluate(src => (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture.played.includes(src), question.promptAudio)).toBe(true)
    await page.getByRole('button', { name: question.choices.find(word => word.word === question.answer)!.ko, exact: true }).click()
    await page.getByRole('button', { name: '다음 소리', exact: true }).click()
  }
  await expect(page.getByRole('status', { name: '공장 유닛 화면 검증 끝', exact: true })).toBeVisible()
  const observed = await page.evaluate(() => { const fixture = (window as unknown as { playExpansionFixture: Observation }).playExpansionFixture; return { attempts: fixture.attempts, quizResponses: fixture.quizResponses, errors: fixture.errors } })
  expect(observed.attempts.map(attempt => attempt.activityId)).toEqual(courses.flatMap(course => course.activities.map(activity => activity.id)))
  expect(observed.quizResponses).toEqual(authoredQuiz.questions.map(question => ({ questionId: question.id, choiceWord: question.answer })))
  expect(observed.errors).toEqual([]); expect(observation.errors).toEqual([]); expect(observation.unexpected).toEqual([])
  await page.screenshot({ path: info.outputPath('factory-unit-ui-completed.png') })
  await page.close({ runBeforeUnload: false })
})

// Landscape pads are the only Play layout (PLAY_VISUAL_STYLE §기기). Child screens on islands 1-3 show no Korean text;
// Korean stays in aria-labels, screen-reader text and the guardian gate.
async function visibleKorean(page: Page) {
  return page.evaluate(() => {
    const found: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? ''
      if (!/[가-힣]/.test(text)) continue
      const element = node.parentElement
      if (!element || element.closest('.kids-sr, .sr-only')) continue
      const style = getComputedStyle(element), box = element.getBoundingClientRect()
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.fontSize.replace('px', '')) === 0 || box.width === 0 || box.height === 0 || element.closest('[hidden]')) continue
      if (!element.checkVisibility?.({ visibilityProperty: true })) continue
      found.push(text.slice(0, 30))
    }
    return found
  })
}
test('every landscape activity kind stands on a themed scene picture', async ({ page }, info) => {
  test.skip(!/landscape/.test(info.project.name), 'Play is designed for landscape pads only')
  test.setTimeout(90_000)
  await setup(page)
  const kinds = ['listen', 'trace', 'initial', 'repeat', 'book', 'listen-order', 'listen-find', 'listen-move', 'word-find', 'picture-match', 'word-bingo', 'listen-color', 'sound-compare', 'picture-card', 'chant']
  const plain: string[] = []
  for (const kind of kinds) {
    await mount(page, { activity: kind })
    await expect(page.locator('main[data-fixture-activity]')).toHaveAttribute('data-fixture-activity', kind)
    const image = await page.locator('main[data-fixture-activity]').evaluate(node => getComputedStyle(node).backgroundImage)
    if (!/url\(/.test(image)) plain.push(kind)
    if (kind === 'word-bingo' || kind === 'listen-order') await page.screenshot({ path: info.outputPath(`scene-${kind}.png`) })
  }
  expect(plain).toEqual([])
  await page.close({ runBeforeUnload: false })
})
test('landscape growth screen: few first-view controls and no Korean text', async ({ page }, info) => {
  test.skip(!/landscape/.test(info.project.name), 'Play is designed for landscape pads only')
  test.setTimeout(90_000)
  await setup(page)
  await mount(page, { home: true, growth: true })
  await page.getByRole('button', { name: 'Growth' }).click()
  await expect(page.locator('.play-growth')).toBeVisible()
  await page.waitForTimeout(600)
  const controls = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.play-growth :is(button,a[href],summary,[role=tab],input,select)')].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility({ visibilityProperty: true }) && box.width > 0 && box.height > 0 && box.top < innerHeight && box.bottom > 0 }).map(node => node.getAttribute('aria-label') || node.textContent?.trim().slice(0, 24) || node.tagName))
  const korean = await visibleKorean(page)
  await page.screenshot({ path: info.outputPath('growth.png') })
  console.log('GROWTH', JSON.stringify({ controls: controls.length, list: controls, korean: korean.length, sample: korean.slice(0, 60) }))
  // 첫 화면 조작 — 한 칸(갤럭시탭): 9 → 4(누를 수 없는 방울·0개 아이템 정리) · 두 칸(iPad 1194): 오른쪽 동료 패널 포함 18 기준선(회귀만 막는다)
  expect(controls.length).toBeLessThanOrEqual(/ipad/.test(info.project.name) ? 17 : 4)
  expect(korean).toEqual([])
})
test('landscape child screens show no Korean text', async ({ page }, info) => {
  test.skip(!/landscape/.test(info.project.name), 'Play is designed for landscape pads only')
  test.setTimeout(120_000)
  await setup(page)
  const report: Record<string, string[]> = {}
  await mount(page, { home: true }); await expect(page.locator('.kids-home')).toBeVisible()
  report.home = await visibleKorean(page)
  for (const space of ['theater', 'chant', 'words', 'games', 'stickers', 'inbox']) {
    await mount(page, { space }); await expect(page.locator(`dialog[data-space="${space}"]`)).toBeVisible()
    report[space] = await visibleKorean(page)
    if (space === 'games') { await page.getByRole('button', { name: /놀이 모두 보기/ }).click(); report['games-all'] = await visibleKorean(page) }
    if (space === 'theater') { await page.getByRole('button', { name: '핍의 소풍 이야기 시작' }).click(); await expect(page.locator('.play-story-frame')).toBeVisible(); report['theater-story'] = await visibleKorean(page) }
    if (space === 'words') { await page.getByRole('button', { name: '해 낱말 카드' }).click(); report['words-card'] = await visibleKorean(page) }
  }
  await mount(page, { home: true, fullMap: true })
  await page.getByRole('button', { name: '세계 지도 열기' }).click()
  await expect(page.locator('.play-map-island').first()).toBeVisible()
  report.map = await visibleKorean(page)
  await page.getByRole('button', { name: '소리 섬 길 보기' }).click(); await page.locator('.play-unit-tile').first().click()
  report['map-island'] = await visibleKorean(page)
  console.log('KOREAN', JSON.stringify(Object.fromEntries(Object.entries(report).map(([key, list]) => [key, { count: list.length, sample: list.slice(0, 40) }]))))
  expect(Object.values(report).flat()).toEqual([])
})
test('landscape motion layer: real spring, dialog entry and view transitions', async ({ page }, info) => {
  test.skip(!/landscape/.test(info.project.name), 'Play is designed for landscape pads only')
  test.setTimeout(90_000)
  await setup(page)
  await page.evaluate(() => {
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown; vtCount?: number }
    doc.vtCount = 0
    const native = doc.startViewTransition?.bind(doc)
    if (native) doc.startViewTransition = (cb: () => void) => { doc.vtCount = (doc.vtCount ?? 0) + 1; return native(cb) }
  })
  const vtCount = () => page.evaluate(() => (document as Document & { vtCount?: number }).vtCount ?? 0)
  const supportsVT = await page.evaluate(() => typeof (document as Document & { startViewTransition?: unknown }).startViewTransition === 'function')
  await mount(page, { home: true, fullMap: true })
  await expect(page.locator('.kids-home')).toBeVisible()
  const report: Record<string, unknown> = {}
  // ① 실제 스프링 — linear() 토큰이 누름 단추의 transition 에 실린다
  report.spring = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--play-spring').trim().slice(0, 10))
  const springCoverage = () => page.evaluate(() => {
    const nodes = [...document.querySelectorAll<HTMLElement>('.kids-button,.kids-answer,.play-space-card,.play-dock-place,.play-choice-grid>button,.play-map-island,.play-game-tile,[role=tab]')].filter(node => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0 && box.top < innerHeight && box.bottom > 0 })
    const springy = (node: HTMLElement) => { const style = getComputedStyle(node); const props = style.transitionProperty.split(',').map(value => value.trim()); const index = props.indexOf('scale'); return index >= 0 && /^linear\(/.test(style.transitionTimingFunction.split(/,(?![^(]*\))/)[index]?.trim() ?? '') }
    const miss = nodes.filter(node => !springy(node)).map(node => `${node.tagName.toLowerCase()}.${[...node.classList].join('.')}|${node.parentElement?.className ?? ''}`.slice(0, 90))
    return { total: nodes.length, springy: nodes.length - miss.length, miss: [...new Set(miss)] }
  })
  report.homeSpring = await springCoverage()
  expect(report.spring).toMatch(/^linear\(/)
  // ② 대화상자 진입 — 지도를 열면 scale/translate 전환이 실제로 돈다
  await page.getByRole('button', { name: '세계 지도 열기' }).click()
  const dialog = page.locator('dialog.play-map-dialog[open]')
  await expect(dialog).toBeVisible()
  report.dialogEntry = await dialog.evaluate(node => node.getAnimations().map(animation => (animation as CSSTransition).transitionProperty).filter(Boolean))
  expect(report.dialogEntry).toEqual(expect.arrayContaining(['scale', 'translate']))
  await page.waitForTimeout(700)
  report.mapSpring = await springCoverage()
  // ③ 화면 안 전환 — 섬 → 길, 길 → 지도
  await page.locator('.play-map-island[data-ready="true"]').first().click()
  await expect(page.locator('.play-level-path').first()).toBeVisible()
  await page.getByRole('button', { name: '세계 지도로' }).click()
  await expect(page.locator('.play-map-island').first()).toBeVisible()
  report.vtMap = await vtCount()
  if (supportsVT) expect(report.vtMap).toBe(2)
  // 움직임 줄이기 — 전환 없이 바로 바뀌고 대화상자는 페이드만
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.play-map-island[data-ready="true"]').first().click()
  await expect(page.locator('.play-level-path').first()).toBeVisible()
  report.vtReduced = await vtCount()
  expect(report.vtReduced).toBe(report.vtMap)
  report.reducedSpring = await springCoverage()
  // 앱 토글(설정의 「움직임 줄이기」)만 켠 경우도 같다
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => document.documentElement.setAttribute('data-reduced-motion', 'on'))
  report.toggleSpring = await springCoverage()
  expect((report.toggleSpring as { springy: number }).springy).toBe(0)
  console.log('MOTION', info.project.name, JSON.stringify({ supportsVT, ...report }))
  const home = report.homeSpring as { total: number; springy: number }, map = report.mapSpring as { total: number; springy: number }
  expect(home.springy).toBe(home.total)
  expect(map.springy).toBe(map.total)
  expect((report.reducedSpring as { springy: number }).springy).toBe(0)
})
async function springMiss(page: Page) {
  await page.waitForTimeout(250)
  return page.evaluate(() => {
    const nodes = [...document.querySelectorAll<HTMLElement>('button,a[href],[role=tab],summary')].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility({ visibilityProperty: true }) && box.width >= 40 && box.height >= 40 && box.top < innerHeight && box.bottom > 0 })
    const springy = (node: HTMLElement) => { const style = getComputedStyle(node); const props = style.transitionProperty.split(',').map(value => value.trim()); const index = props.indexOf('scale'); return index >= 0 && /^linear\(/.test(style.transitionTimingFunction.split(/,(?![^(]*\))/)[index]?.trim() ?? '') }
    const miss = nodes.filter(node => !springy(node)).map(node => `${node.tagName.toLowerCase()}.${[...node.classList].join('.')}<${node.parentElement?.className ?? ''}`.slice(0, 80))
    return { total: nodes.length, springy: nodes.length - miss.length, miss: [...new Set(miss)] }
  })
}
test('landscape motion coverage: spaces, activities and growth tabs', async ({ page }, info) => {
  test.skip(!/landscape/.test(info.project.name), 'Play is designed for landscape pads only')
  test.setTimeout(180_000)
  await setup(page)
  const report: Record<string, { total: number; springy: number; miss: string[] }> = {}
  const entry: Record<string, string> = {}
  for (const space of ['theater', 'chant', 'words', 'games', 'stickers', 'inbox']) {
    await mount(page, { space }); await expect(page.locator(`dialog[data-space="${space}"]`)).toBeVisible()
    report[`space:${space}`] = await springMiss(page)
    entry[space] = await page.locator(`dialog[data-space="${space}"]`).evaluate(node => getComputedStyle(node).transitionProperty)
  }
  for (const kind of ['listen', 'trace', 'initial', 'repeat', 'book', 'listen-order', 'word-find', 'picture-match', 'word-bingo', 'sound-compare', 'chant']) {
    await mount(page, { activity: kind })
    await expect(page.locator('main[data-fixture-activity]')).toHaveAttribute('data-fixture-activity', kind)
    report[`activity:${kind}`] = await springMiss(page)
  }
  await mount(page, { home: true, growth: true })
  await page.getByRole('button', { name: 'Growth' }).click()
  await expect(page.locator('.play-growth')).toBeVisible()
  report.growth = await springMiss(page)
  // 성장 탭 전환 — 탭이 보이는 두 칸 화면에서 View Transition 으로 바뀐다
  const tabs = page.locator('.play-hub-tabs [role=tab]')
  let tabVT: number | null = null
  if (await tabs.count() > 1 && await tabs.nth(1).isVisible()) {
    await page.evaluate(() => { const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown; vtCount?: number }; doc.vtCount = 0; const native = doc.startViewTransition?.bind(doc); if (native) doc.startViewTransition = (cb: () => void) => { doc.vtCount = (doc.vtCount ?? 0) + 1; return native(cb) } })
    await tabs.nth(1).click()
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
    tabVT = await page.evaluate(() => (document as Document & { vtCount?: number }).vtCount ?? 0)
    expect(tabVT).toBe(1)
    // 전환 중 빠른 연타 — 마지막으로 누른 탭이 남는다
    await tabs.nth(2).click(); await tabs.nth(3).click(); await tabs.nth(0).click()
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('.play-hub-tabs [role=tab][aria-selected=true]')).toHaveCount(1)
  }
  let total = 0, springy = 0
  for (const entry of Object.values(report)) { total += entry.total; springy += entry.springy }
  const misses = Object.fromEntries(Object.entries(report).filter(([, entry]) => entry.miss.length).map(([key, entry]) => [key, entry.miss]))
  console.log('COVERAGE', info.project.name, JSON.stringify({ total, springy, misses, tabVT, entry }))
  expect(springy).toBe(total)
  for (const value of Object.values(entry)) expect(value).toMatch(/scale.*translate|translate.*scale/)
})
