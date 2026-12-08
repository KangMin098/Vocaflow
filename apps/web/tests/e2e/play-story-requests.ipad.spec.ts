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
const intakeSockets = new Set<Socket>()
test.afterAll(async () => { if (intakeServer) await new Promise<void>(resolve => { intakeServer!.close(() => resolve()); for (const socket of intakeSockets) socket.destroy() }); intakeSockets.clear() })
test.use({ trace: 'off', video: 'off' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
  const built = await build({ stdin: { resolveDir: web, loader: 'tsx', contents: `
    import {createRoot} from 'react-dom/client';
    import {PlayStoryRequests} from './src/app/admin/play/PlayStoryRequests';
    import {PlayStoryAssetIntake} from './src/app/admin/play/PlayStoryAssetIntake';
    createRoot(document.getElementById('root')).render(location.search.includes('assets=1')?<PlayStoryAssetIntake/>:<PlayStoryRequests/>);
  ` }, bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { '@': path.join(web, 'src'), '@/lib/analytics/client': path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx') }, define: { 'process.env.NODE_ENV': '"development"' } })
  const css = await adminFixtureCss(web)
  html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body data-area="admin"><main id="root" style="max-width:1100px;margin:auto;padding:24px"></main><script>${built.outputFiles[0].text}</script></body></html>`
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
