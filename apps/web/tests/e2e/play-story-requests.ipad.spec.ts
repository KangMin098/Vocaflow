// apps/web/tests/e2e/play-story-requests.ipad.spec.ts
// Real editor/native downloads; controlled API, no Auth/DB or production claims.
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { Socket, AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { test, expect } from '@playwright/test'
import { adminFixtureCss } from './_support/admin-fixture-css'
const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
let html: string
let intakeServer: Server | undefined
let reviewServer: Server | undefined
let previewServer: Server | undefined
const intakeSockets = new Set<Socket>()
test.afterAll(async () => { for (const server of [previewServer, reviewServer, intakeServer]) if (server) await new Promise<void>(resolve => { server.close(() => resolve()); for (const socket of intakeSockets) socket.destroy() }); intakeSockets.clear() })
test.use({ trace: 'off', video: 'off' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
  const built = await build({ stdin: { resolveDir: web, loader: 'tsx', contents: `
    import {createRoot} from 'react-dom/client';
    import {PlayStoryRequests} from './src/app/admin/play/PlayStoryRequests';
    import {PlayStoryAssetIntake} from './src/app/admin/play/PlayStoryAssetIntake';
    import {PlayStoryReviewWorkbench} from './src/app/admin/quality/PlayStoryReviewWorkbench';
    import {PlayStoryPreview} from './src/app/admin/play/story-preview/PlayStoryPreview';
    createRoot(document.getElementById('root')).render(location.search.includes('preview=1')?<PlayStoryPreview locator={{id:'pip-snack',revision:2,briefHash:'5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171'}}/>:location.search.includes('review=1')?<PlayStoryReviewWorkbench/>:location.search.includes('assets=1')?<PlayStoryAssetIntake/>:<PlayStoryRequests/>);
  ` }, outfile: 'story-fixture.js', bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { '@': path.join(web, 'src'), '@/lib/analytics/client': path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx') }, define: { 'process.env.NODE_ENV': '"development"' } })
  const css = await adminFixtureCss(web), kidsCss = ['kids.css', 'kids-tablet.css', 'kids-delight.css', 'kids-world.css'].map(file => readFileSync(path.join(web, 'src/components/kids', file), 'utf8')).join('\n')
  html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}\n${kidsCss}\n${built.outputFiles.filter((file: { path: string }) => file.path.endsWith('.css')).map((file: { text: string }) => file.text).join('\n')}</style></head><body data-area="admin"><main id="root" style="max-width:1100px;margin:auto;padding:24px"></main><script>${built.outputFiles.find((file: { path: string }) => file.path.endsWith('.js')).text}</script></body></html>`
})

test('private story preview: exact four scenes complete audio repeat recovery and return', async ({ page, browserName }, info) => {
  const folder = path.join(web, 'content/play-story-assets/pip-snack/r2/5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171')
  const receipt = JSON.parse(readFileSync(path.join(folder, 'receipt.json'), 'utf8'))
  const errors: string[] = [], unexpected: string[] = [], saved: Record<string, unknown>[] = []
  let loads = 0
  previewServer = createServer((request, response) => {
    const url = new URL(request.url!, 'http://localhost'), file = url.searchParams.get('file')
    if (url.pathname !== '/api/admin/play/story-review' || !file || !['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(file)) { response.writeHead(404); response.end(); return }
    const bytes = readFileSync(path.join(folder, file === 'image' ? receipt.image.file : `${file}.wav`))
    const headers = { 'Content-Type': file === 'image' ? 'image/png' : 'audio/wav', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store' }
    const match = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '')
    if (match && request.method === 'GET') { const first = Number(match[1]), last = Math.min(match[2] ? Number(match[2]) : bytes.length - 1, bytes.length - 1); if (first > last) { response.writeHead(416, { ...headers, 'Content-Range': `bytes */${bytes.length}` }); response.end(); return } response.writeHead(206, { ...headers, 'Content-Length': last - first + 1, 'Content-Range': `bytes ${first}-${last}/${bytes.length}` }); response.end(bytes.subarray(first, last + 1)); return }
    response.writeHead(200, { ...headers, 'Content-Length': bytes.length }); response.end(request.method === 'HEAD' ? undefined : bytes)
  })
  previewServer.on('connection', socket => { intakeSockets.add(socket); socket.once('close', () => intakeSockets.delete(socket)) })
  await new Promise<void>(resolve => previewServer!.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${(previewServer.address() as AddressInfo).port}`
  await page.addInitScript(() => { Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new DOMException('Preview permission denial', 'NotAllowedError') } } }) })
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.protocol === 'blob:' && url.pathname.startsWith(`${origin}/`)) return route.continue()
    if (url.pathname === '/story-fixture') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    if (url.pathname === '/api/admin/play/story-review' && url.searchParams.has('file')) return route.continue()
    if (url.pathname === '/api/admin/play/story-preview') {
      if (request.method() === 'GET') { loads++; return loads === 1 ? route.fulfill({ status: 400, json: { error: '독립 내용·발음 검수를 통과해야 합니다.' } }) : route.fulfill({ json: { receipt, receiptHash: 'a'.repeat(64), reviewSetHash: 'b'.repeat(64), previews: [], orientations: { landscape: false, portrait: false } } }) }
      const body = request.postDataJSON(); saved.push(body)
      expect(body).toMatchObject({ receiptHash: 'a'.repeat(64), reviewSetHash: 'b'.repeat(64), engine: 'webkit', repeat: true, returned: true, scenes: receipt.request.scenes.map((scene: { id: string }) => scene.id), audio: receipt.request.scenes.map((scene: { id: string }) => scene.id) })
      expect(body).not.toHaveProperty('actorId')
      if (saved.length === 1) return route.fulfill({ status: 400, json: { error: '저장 응답 실패 · 같은 확인을 다시 보내세요.' } })
      return route.fulfill({ json: { replayed: false, orientations: { landscape: body.orientation === 'landscape', portrait: body.orientation === 'portrait' } } })
    }
    unexpected.push(`${request.method()} ${url.pathname}`); await route.abort()
  })
  await page.goto(`${origin}/story-fixture?preview=1`)
  const load = page.getByRole('button', { name: '현재 검수와 미리보기 기록 불러오기', exact: true })
  await load.click(); await expect(page.getByRole('status')).toContainText('검수를 통과'); await expect(page.getByRole('dialog')).toHaveCount(0)
  await load.click(); await page.getByRole('button', { name: '실제 이야기 미리보기 시작', exact: true }).click()
  const canvas = page.getByRole('dialog'), start = page.getByRole('button', { name: '핍의 간식 나눔 이야기 시작', exact: true })
  await expect(canvas).toBeVisible(); await expect(canvas.locator('img')).toHaveJSProperty('naturalWidth', 1774)
  await page.screenshot({ path: info.outputPath('private-story-first-scene.png') })
  await start.click(); await expect(page.getByLabel('이번 미리보기 진행')).toContainText('음원 끝까지 1/4')
  for (let index = 1; index < 4; index++) { await page.getByRole('button', { name: '다음 이야기 장면', exact: true }).click(); await expect(canvas.locator('img')).toHaveAttribute('alt', receipt.request.scenes[index].description); await expect(page.getByLabel('이번 미리보기 진행')).toContainText(`음원 끝까지 ${index + 1}/4`) }
  const cropOffset = await canvas.locator('img').evaluate(element => Math.abs(parseFloat(getComputedStyle(element).left) + element.parentElement!.clientWidth))
  expect(cropOffset).toBeLessThan(1)
  await page.getByRole('button', { name: '낱말 자막과 함께 듣기', exact: true }).click(); await expect(canvas.locator('.play-story-captions')).toHaveText('Happy. Family.'); await expect(canvas.locator('.play-story-captions button')).toHaveCount(0)
  await page.getByRole('button', { name: '장면을 따라 말하기', exact: true }).click(); await expect(page.getByLabel('이번 미리보기 진행')).toContainText('따라 말하기 대기')
  await page.getByRole('button', { name: '장면 속 낱말 내 목소리로 말하기', exact: true }).click()
  await page.getByRole('button', { name: '마이크 없이 따라 말하기 확인', exact: true }).click()
  await page.screenshot({ path: info.outputPath('private-story-repeat-recovery.png') })
  const outside = await canvas.locator('button:visible').evaluateAll(buttons => buttons.filter(button => { const rect = button.getBoundingClientRect(); return rect.width < 64 || rect.height < 64 || rect.x < 0 || rect.right > innerWidth || rect.y < 0 || rect.bottom > innerHeight }).length)
  expect(outside).toBe(0)
  await page.getByRole('button', { name: '이야기를 마치고 홈으로', exact: true }).click(); await expect(canvas).toHaveCount(0)
  await expect(page.getByRole('button', { name: '실제 이야기 미리보기 시작', exact: true })).toBeFocused()
  const save = page.getByRole('button', { name: '현재 방향의 미리보기 확인 저장', exact: true })
  await expect(save).toBeDisabled(); await page.getByLabel('관찰한 동작·확인 근거', { exact: true }).fill('제어된 검증 경계에서 실제 원화·네 WAV 종료·마이크 거부 복구와 복귀를 자동 확인했습니다.')
  // Chrome checks the flow only; pad confirmation is exercised only by WebKit projects.
  if (browserName === 'webkit') { await page.getByRole('checkbox').check(); await save.click(); await expect(page.getByRole('status')).toContainText('저장 응답 실패'); await save.click(); await expect(page.getByRole('status')).toContainText('기록을 보존'); expect(saved).toHaveLength(2) } else expect(saved).toHaveLength(0)
  expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

test('private story review: unknown producer guard, exact media and honest pending verdict', async ({ page }, info) => {
  const folder = path.join(web, 'content/play-story-assets/pip-snack/r2/5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171')
  const receipt = JSON.parse(readFileSync(path.join(folder, 'receipt.json'), 'utf8'))
  const errors: string[] = [], unexpected: string[] = [], submissions: Record<string, unknown>[] = []
  let lookups = 0
  // WebKit's native media loader requires real HTTP, including byte ranges.
  reviewServer = createServer((request, response) => {
    const url = new URL(request.url!, 'http://localhost'), file = url.searchParams.get('file')
    if (url.pathname !== '/api/admin/play/story-review' || !file || !['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(file)) { response.writeHead(404); response.end(); return }
    const bytes = readFileSync(path.join(folder, file === 'image' ? receipt.image.file : `${file}.wav`))
    const headers = { 'Content-Type': file === 'image' ? 'image/png' : 'audio/wav', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' }
    const range = request.headers.range
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range), start = match ? Number(match[1]) : bytes.length, end = match ? Math.min(match[2] ? Number(match[2]) : bytes.length - 1, bytes.length - 1) : -1
      if (start > end) { response.writeHead(416, { ...headers, 'Content-Range': `bytes */${bytes.length}` }); response.end(); return }
      response.writeHead(206, { ...headers, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${bytes.length}` }); response.end(request.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1)); return
    }
    response.writeHead(200, { ...headers, 'Content-Length': bytes.length }); response.end(request.method === 'HEAD' ? undefined : bytes)
  })
  reviewServer.on('connection', socket => { intakeSockets.add(socket); socket.once('close', () => intakeSockets.delete(socket)) })
  await new Promise<void>(resolve => reviewServer!.listen(0, '127.0.0.1', resolve))
  const reviewOrigin = `http://127.0.0.1:${(reviewServer.address() as AddressInfo).port}`
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    // Native WebKit controls create same-origin blob resources for their UI.
    if (url.protocol === 'blob:' && url.pathname.startsWith(`${reviewOrigin}/`)) return route.continue()
    if (url.pathname === '/story-fixture') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    if (url.pathname === '/api/admin/play/story-review') {
      if (request.method() === 'POST') {
        const input = request.postDataJSON(); submissions.push(input)
        expect(input).toMatchObject({ id: 'pip-snack', revision: 2, briefHash: receipt.brief_sha256, receiptHash: 'a'.repeat(64), checks: { pronunciation: 'unknown' } })
        expect(input).not.toHaveProperty('actorId')
        return route.fulfill({ json: { review: { ...input, actorId: '22222222-2222-4222-8222-222222222222', reviewHash: 'b'.repeat(64), state: 'pending' }, gateState: 'pending', replayed: submissions.length > 1 } })
      }
      if (url.searchParams.has('file')) {
        const file = url.searchParams.get('file')!
        if (!['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(file)) { unexpected.push(file); return route.abort() }
        return route.continue()
      }
      lookups++
      return route.fulfill({ json: { receipt, receiptHash: 'a'.repeat(64), producer: lookups > 1 ? { actorId: '11111111-1111-4111-8111-111111111111', attestation: 'operator_supplied_unverified' } : null, reviews: [], gateState: lookups > 1 ? 'pending' : 'awaiting_producer' } })
    }
    unexpected.push(`${request.method()} ${url.pathname}`); await route.abort()
  })
  await page.goto(`${reviewOrigin}/story-fixture?review=1`)
  await page.screenshot({ path: info.outputPath('story-review-empty.png') })
  await page.getByLabel('이야기 입고 ID', { exact: true }).fill('pip-snack')
  await page.getByLabel('제작 개정', { exact: true }).fill('2')
  await page.getByLabel('입고 명세 SHA-256', { exact: true }).fill(receipt.brief_sha256)
  const load = page.getByRole('button', { name: '현재 입고 자료 불러오기', exact: true })
  await load.click(); await expect(page.getByRole('status')).toContainText('제작자 계정 기록이 없어')
  await expect(page.getByLabel('직접 확인한 근거·미확인 사유')).toBeDisabled()
  await load.click(); await expect(page.getByRole('status')).toContainText('독립 판정')
  const image = page.getByAltText('실제 입고된 네 장면 원화')
  await expect(image).toBeVisible(); expect(await image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth === 1774)).toBe(true)
  for (let index = 1; index <= 4; index++) await page.getByLabel(`${index}장면 실제 음원`, { exact: true }).evaluate(async (element: HTMLAudioElement) => { await element.play(); element.pause() })
  await expect(page.getByLabel('네 음원을 직접 듣고 발음·누락 확인')).toHaveValue('unknown')
  await page.getByLabel('네 장면의 낱말·그림·대본 일치').selectOption('pass')
  await page.getByLabel('직접 확인한 근거·미확인 사유').fill('검증 경계의 테스트 판정입니다. 그림과 대본은 비교했으며 실제 발음 평가는 미확인으로 남깁니다.')
  await page.screenshot({ path: info.outputPath('story-review-media.png'), fullPage: true })
  const save = page.getByRole('button', { name: '현재 파일의 독립 판정 저장', exact: true })
  await save.click(); await expect(page.getByRole('status')).toContainText('미확인 항목 있음')
  await save.click(); await expect(page.getByRole('status')).toContainText('같은 판정')
  await expect(page.getByLabel('보존한 이야기 판정').locator('li')).toHaveCount(1)
  await page.getByLabel('제작 개정', { exact: true }).fill('3'); await expect(image).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  expect(errors).toEqual([]); expect(unexpected).toEqual([]); expect(submissions).toHaveLength(2)
  await page.close({ runBeforeUnload: false })
})
test('story production brief: prefill retry native request download and import', async ({ page }, info) => {
  const errors: string[] = [], unexpected: string[] = [], requests: Record<string, unknown>[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.pathname === '/story-fixture' && route.request().method() === 'GET') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    if (url.pathname === '/api/admin/play' && route.request().method() === 'POST') {
      const input = route.request().postDataJSON(); requests.push(input)
      if (requests.length === 1) return route.fulfill({ status: 400, json: { error: '현재 낱말 적합성을 다시 확인하세요.' } })
      return route.fulfill({ json: { request: { schemaVersion: 1, kind: 'play_picture_story_request', state: 'requested', brief: input.brief, brief_sha256: 'a'.repeat(64) } } })
    }
    unexpected.push(`${route.request().method()} ${url.pathname}`); await route.abort()
  })
  await page.goto('http://127.0.0.1:3231/story-fixture')
  await expect(page.locator('summary')).toBeVisible()
  await page.screenshot({ path: info.outputPath('collapsed-workbench.png') })
  await page.locator('summary').focus(); await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '관문 검사·제작 요청 내려받기', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('ID'); expect(requests).toHaveLength(0)
  await page.getByLabel('시범 명세 불러오기', { exact: true }).selectOption('pip-snack')
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('핍의 간식 나눔')
  await expect(page.getByLabel('4장면 낱말', { exact: true })).toHaveValue('happy,family')
  await page.screenshot({ path: info.outputPath('four-scene-editor.png'), fullPage: true })
  const requestButton = page.getByRole('button', { name: '관문 검사·제작 요청 내려받기', exact: true })
  await requestButton.click(); await expect(page.getByRole('status')).toContainText('다시 확인'); await expect(requestButton).toBeEnabled()
  const exported = page.waitForEvent('download'); await requestButton.click(); const download = await exported
  expect(download.suggestedFilename()).toBe('pip-snack-r1-request.json')
  const payload = JSON.parse(readFileSync((await download.path())!, 'utf8'))
  expect(payload).toMatchObject({ kind: 'play_picture_story_request', state: 'requested', brief: { id: 'pip-snack', vLevel: 0 } })
  expect(payload.brief.scenes).toHaveLength(4)
  await expect(page.getByLabel('제작 명세 SHA-256')).toContainText('a'.repeat(64))
  await page.getByLabel('제목', { exact: true }).fill('다음 개정의 간식 이야기')
  await expect(page.getByLabel('제작 명세 SHA-256')).toHaveCount(0)
  await page.getByLabel('명세 파일 불러오기', { exact: true }).setInputFiles({ name: 'request.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) })
  await expect(page.getByLabel('제목', { exact: true })).toHaveValue('핍의 간식 나눔')
  await expect(page.getByRole('status')).toContainText('다시 확인')
  expect(requests.every(input => input.action === 'story_request')).toBe(true); expect(requests).toHaveLength(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})

test('story asset intake: native files retry private receipt and replay', async ({ page }, info) => {
  const folder = path.join(web, 'content/play-story-assets/pip-snack/r2/5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171')
  const receipt = JSON.parse(readFileSync(path.join(folder, 'receipt.json'), 'utf8'))
  const errors: string[] = [], unexpected: string[] = []; let attempts = 0
  page.on('pageerror', error => errors.push(error.message))
  intakeServer = createServer((incoming, response) => { void (async () => {
    if (incoming.url === '/story-fixture?assets=1' && incoming.method === 'GET') { response.setHeader('Content-Type', 'text/html; charset=utf-8'); response.end(html); return }
    if (incoming.url === '/api/admin/play/story-assets' && incoming.method === 'POST') {
      attempts++
      const chunks: Buffer[] = []
      for await (const chunk of incoming) chunks.push(Buffer.from(chunk))
      const form = await new Response(Uint8Array.from(Buffer.concat(chunks)).buffer, { headers: { 'Content-Type': incoming.headers['content-type']! } }).formData()
      expect(JSON.parse(String(form.get('request')))).toEqual(receipt.request)
      const metadata = JSON.parse(String(form.get('metadata')))
      for (const [key, asset] of [['image', receipt.image], ...receipt.audio.map((asset: { sha256: string }, index: number) => [`audio-${index + 1}`, asset])] as [string, { sha256: string }][]) {
        const file = form.get(key) as File
        expect(createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex')).toBe(asset.sha256)
      }
      expect(metadata.audio.map((audio: { transcript: string }) => audio.transcript)).toEqual(receipt.audio.map((audio: { transcript: string }) => audio.transcript))
      response.setHeader('Content-Type', 'application/json')
      if (attempts === 1) { response.statusCode = 400; response.end(JSON.stringify({ error: '입고 전 낱말 판정을 다시 확인하세요.' })); return }
      response.end(JSON.stringify({ receipt, replayed: attempts > 2 })); return
    }
    response.statusCode = 404; response.end()
  })().catch(error => { errors.push(error instanceof Error ? error.message : 'Upload fixture failed'); response.statusCode = 500; response.end() }) })
  intakeServer.on('connection', socket => { intakeSockets.add(socket); socket.once('close', () => intakeSockets.delete(socket)) })
  await new Promise<void>(resolve => intakeServer!.listen(0, '127.0.0.1', resolve))
  const intakeOrigin = `http://127.0.0.1:${(intakeServer.address() as AddressInfo).port}`
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === intakeOrigin && ['/story-fixture', '/api/admin/play/story-assets', '/favicon.ico'].includes(url.pathname)) return route.continue()
    unexpected.push(`${route.request().method()} ${url.pathname}`); await route.abort()
  })
  await page.goto(`${intakeOrigin}/story-fixture?assets=1`)
  await page.locator('summary').focus(); await page.keyboard.press('Enter')
  await page.getByLabel('입고 제작 요청 JSON', { exact: true }).setInputFiles({ name: 'request.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(receipt.request)) })
  await expect(page.getByRole('status')).toContainText('불러왔습니다')
  await page.getByLabel('입고 그림', { exact: true }).setInputFiles(path.join(folder, receipt.image.file))
  await page.getByLabel('그림 원천', { exact: true }).fill(receipt.image.source)
  for (let index = 1; index <= 4; index++) {
    await page.getByLabel(`${index}장면 입고 음원`, { exact: true }).setInputFiles(path.join(folder, `scene-${index}.wav`))
    await page.getByLabel(`${index}장면 영어 음성`, { exact: true }).fill(receipt.audio[index - 1].voice)
  }
  await page.screenshot({ path: info.outputPath('private-assets-ready.png'), fullPage: true })
  const submit = page.getByRole('button', { name: '미디어 입고·검수 대기', exact: true })
  await submit.click(); await expect(page.getByRole('status')).toContainText('다시 확인')
  await submit.click(); await expect(page.getByRole('status')).toContainText('입고·검수대기')
  const exported = page.waitForEvent('download'); await page.getByRole('button', { name: '입고 영수증 내려받기', exact: true }).click()
  const downloaded = await exported
  expect(downloaded.suggestedFilename()).toBe('pip-snack-r2-intake.json')
  expect(JSON.parse(readFileSync((await downloaded.path())!, 'utf8')).receipt.state).toBe('awaiting_review')
  await submit.click(); await expect(page.getByRole('status')).toContainText('같은 입고 기록')
  await expect(page.locator('img,audio')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  expect(attempts).toBe(3); expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})
