// apps/web/tests/e2e/play-story-requests.ipad.spec.ts
// Real editor/native downloads; controlled API, no Auth/DB or production claims.
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test, expect } from '@playwright/test'
import { adminFixtureCss } from './_support/admin-fixture-css'
const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
let html: string
test.use({ trace: 'off', video: 'off' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
  const built = await build({ stdin: { resolveDir: web, loader: 'tsx', contents: `
    import {createRoot} from 'react-dom/client';
    import {PlayStoryRequests} from './src/app/admin/play/PlayStoryRequests';
    createRoot(document.getElementById('root')).render(<PlayStoryRequests/>);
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
