// apps/web/tests/e2e/play-guardian-worksheets.ipad.spec.ts
// UI-only mocked responses; actual native two-page renderer and sandboxed browser document.
import { playActionAliases } from './fixtures/play-action-aliases'
import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { PlayWorksheetSummary } from '../../src/app/kids/_data/worksheets-server'

const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
let origin: string, server: Server
const nativeDownloads: { childId: string | null }[] = []
let html: string, documents: Record<string, string>, units: PlayWorksheetSummary[]
test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string; path: string }[] }> }
  const renderer = await build({ entryPoints: [path.join(root, 'packages/library-pipeline/src/textbook/play-worksheet.ts')], bundle: true, write: false, format: 'cjs', platform: 'node' })
  const exporter = { exports: {} as { PLAY_WORKSHEET_PARENT_GUIDE: string; renderPlayWorksheetDocument: (spec: Record<string, unknown>) => string } }
  new Function('module', 'exports', renderer.outputFiles[0].text)(exporter, exporter.exports)
  units = ['sky-things', 'sky-colors'].map((unitId, index) => ({ id: `${unitId}-artifact-1`, unitId, unitRevision: 'unit-fixture-1', artifactRevision: 'artifact-1', title: index ? '해와 달과 별 색칠하기' : '해와 달과 별을 만나요', pages: 2, parentGuide: [exporter.exports.PLAY_WORKSHEET_PARENT_GUIDE] }))
  documents = Object.fromEntries(units.map(unit => [unit.id, exporter.exports.renderPlayWorksheetDocument({ schemaVersion: 1, unitId: unit.unitId, unitRevision: unit.unitRevision, artifactRevision: unit.artifactRevision, title: unit.title, vLevel: 0, words: ['sun', 'moon', 'star'], traceWords: ['sun', 'moon'], matchWords: ['moon', 'star', 'sun'] })]))
  units[0] = { ...units[0], id: 'sky-things-r2', artifactRevision: 'r2', title: '하늘 친구와 손으로 놀아요' }
  documents[units[0].id] = readFileSync(path.join(web, 'content/play-worksheets/sky-things-r2.html'), 'utf8')
  // Browser download managers bypass route interception. This localhost-only mock
  // serves the exact reviewed artifact bytes and closes with this test worker.
  server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1'), id = decodeURIComponent(url.pathname.split('/').at(-1) ?? '')
    if (request.method === 'GET' && url.pathname.startsWith('/everyen/play/worksheets/') && url.searchParams.get('download') === '1' && documents[id]) {
      nativeDownloads.push({ childId: url.searchParams.get('childId') })
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-disposition': `attachment; filename="${id}.html"`, 'cache-control': 'no-store' }); response.end(documents[id]); return
    }
    response.writeHead(404); response.end()
  })
  await new Promise<void>((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done) })
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const shim = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const result = await build({ entryPoints: [path.join(__dirname, 'fixtures/play-guardian-worksheets-entry.tsx')], outfile: 'play-guardian-worksheets-fixture.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { ...playActionAliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  const script = result.outputFiles.find(file => file.path.endsWith('.js'))!.text
  const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + ['kids.css', 'kids-tablet.css', 'kids-guardian.css'].map(name => readFileSync(path.join(web, 'src/components/kids', name), 'utf8')).join('\n') + result.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
  html = `<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>window.playWorksheetsFixture=${JSON.stringify({ units, reloadCalls: 0 })};${script.replace(/<\/script/gi, '<\\/script')}</script></body></html>`
})
test.afterAll(async () => { if (server) await new Promise<void>((done, fail) => server.close(error => error ? fail(error) : done())) })
test('guardian worksheets: native two-page preview, print readiness, HTML download, retry and profile isolation', async ({ page }, info) => {
  test.setTimeout(90_000)
  const errors: string[] = [], unexpected: string[] = [], requests: { childId: string | null; download: boolean }[] = []
  let response: 'pending' | 'ready' | 'error' = 'pending'
  const documentRequest: { release?: () => void } = {}
  page.on('pageerror', error => errors.push(error.name))
  await page.context().route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && url.pathname === '/' && route.request().method() === 'GET') return route.fulfill({ contentType: 'text/html', body: html })
    const id = decodeURIComponent(url.pathname.split('/').at(-1) ?? '')
    if (url.origin === origin && url.pathname.startsWith('/everyen/play/worksheets/') && documents[id] && route.request().method() === 'GET') {
      requests.push({ childId: url.searchParams.get('childId'), download: url.searchParams.get('download') === '1' })
      if (response === 'pending') await new Promise<void>(done => { documentRequest.release = done })
      if (response === 'error') return route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Authentication required: fixture error document</body></html>' })
      return route.fulfill({ contentType: 'text/html', headers: url.searchParams.get('download') === '1' ? { 'content-disposition': `attachment; filename="${id}.html"` } : {}, body: documents[id] })
    }
    unexpected.push(`${route.request().method()} ${url.pathname}`); return route.abort()
  })
  const invoke = async (method: 'mount' | 'settle' | 'switchProfile', value?: string) => page.evaluate(({ method, value }) => {
    const fixture = (window as unknown as { playWorksheetsFixture: { mount: (mode: string) => void; settle: (result: string) => void; switchProfile: () => void } }).playWorksheetsFixture
    if (method === 'switchProfile') fixture.switchProfile(); else fixture[method](value!)
  }, { method, value })
  const calls = () => page.evaluate(() => (window as unknown as { playWorksheetsFixture: { reloadCalls: number } }).playWorksheetsFixture.reloadCalls)
  await page.goto(origin)
  const section = page.locator('.play-guardian-worksheets'), summary = section.locator(':scope > summary'), list = section.locator('.play-worksheet-list')
  await expect(list).not.toBeVisible()
  await expect(summary).toContainText('함께 하는 워크시트1개')
  await page.screenshot({ path: info.outputPath('worksheets-closed.png'), fullPage: true })
  await summary.focus(); await page.keyboard.press('Space')
  await expect(list).toBeVisible(); await expect(summary).toBeFocused()
  const open = list.getByRole('button', { name: new RegExp(`^${units[0].title}`) })
  const openBox = await open.boundingBox()
  expect(openBox!.height).toBeGreaterThanOrEqual(64)
  await open.click()
  const preview = page.getByRole('dialog', { name: `${units[0].title} 워크시트`, exact: true })
  const print = preview.getByRole('button', { name: '인쇄하기', exact: true })
  await expect(preview).toBeVisible(); await expect(print).toBeDisabled()
  await expect(preview.locator('iframe')).toHaveAttribute('sandbox', 'allow-same-origin allow-modals')
  response = 'ready'; await expect.poll(() => typeof documentRequest.release).toBe('function'); documentRequest.release?.()
  await expect(print).toBeEnabled()
  const frame = page.frameLocator('.play-worksheet-preview iframe')
  await expect(frame.locator('[data-play-worksheet-page]')).toHaveCount(2)
  await expect(frame.getByRole('heading', { name: '그림을 보고 천천히 따라 써요', exact: true })).toBeVisible()
  await expect(frame.getByRole('heading', { name: '낱말과 그림을 잇고 색칠해요', exact: true })).toBeVisible()
  const viewport = preview.locator('.play-worksheet-viewport')
  const frameBox = await preview.locator('iframe').boundingBox()
  expect(frameBox!.width).toBeLessThanOrEqual(await viewport.evaluate(node => node.clientWidth) + 1)
  expect(await frame.locator('.sheet').first().evaluate(node => node.getBoundingClientRect().width)).toBeCloseTo(793.7, 0)
  await preview.locator('.play-worksheet-parent-guide summary').click()
  await expect(preview.locator('.play-worksheet-parent-guide')).toContainText('숙달 점수로 저장하지 않습니다')
  await preview.locator('.play-worksheet-parent-guide summary').click()
  // Local print callback observation only; no physical printer or operating-system sheet claim.
  await preview.locator('iframe').evaluate(iframe => { const window = (iframe as HTMLIFrameElement).contentWindow!; Object.defineProperty(window, 'fixturePrintCalls', { value: 0, writable: true }); window.print = () => { (window as Window & { fixturePrintCalls: number }).fixturePrintCalls += 1 } })
  await print.click()
  expect(await preview.locator('iframe').evaluate(iframe => ((iframe as HTMLIFrameElement).contentWindow as Window & { fixturePrintCalls: number }).fixturePrintCalls)).toBe(1)
  const downloadPromise = page.waitForEvent('download')
  await preview.getByRole('link', { name: 'HTML 파일 내려받기', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe(`${units[0].id}.html`)
  expect(await download.failure()).toBeNull()
  expect(requests.some(request => request.download) || nativeDownloads.length > 0).toBe(true)
  expect(readFileSync((await download.path())!, 'utf8')).toBe(documents[units[0].id])
  expect(requests.every(request => request.childId === 'fixture-child-a')).toBe(true)
  await preview.locator('.play-worksheet-preview-body').evaluate(node => { node.scrollTop = 0 })
  await page.screenshot({ path: info.outputPath('worksheets-preview.png'), fullPage: true })
  await preview.locator('.play-worksheet-preview-body').evaluate(node => {
    const iframe = node.querySelector('iframe')!, second = iframe.contentDocument!.querySelector<HTMLElement>('[data-play-worksheet-page="2"]')!
    const scale = new DOMMatrix(getComputedStyle(iframe).transform).a
    node.scrollTop = node.querySelector<HTMLElement>('.play-worksheet-viewport')!.offsetTop - (node as HTMLElement).offsetTop + second.offsetTop * scale
  })
  await page.screenshot({ path: info.outputPath('worksheets-second-page.png'), fullPage: true })
  for (const control of [print, preview.getByRole('link', { name: 'HTML 파일 내려받기', exact: true }), preview.getByRole('button', { name: '워크시트 닫기', exact: true })]) {
    const box = await control.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(64); expect(box!.width).toBeGreaterThanOrEqual(64)
  }
  await preview.getByRole('button', { name: '워크시트 닫기', exact: true }).focus(); await page.keyboard.press('Escape')
  await expect(preview).toHaveCount(0); await expect(open).toBeFocused()
  // An HTTP-successful login/error document is still not a printable worksheet.
  response = 'error'; await open.click()
  await expect(preview.getByRole('alert')).toContainText('워크시트를 열지 못했어요')
  await expect(print).toBeDisabled(); await expect(preview.getByRole('link')).toHaveCount(0)
  response = 'ready'; await preview.getByRole('button', { name: '워크시트 다시 열기', exact: true }).click()
  await expect(print).toBeEnabled()
  await preview.getByRole('button', { name: '워크시트 닫기', exact: true }).click()
  const reload = list.getByRole('button', { name: '워크시트 목록 다시 불러오기', exact: true })
  await reload.dblclick(); expect(await calls()).toBe(1)
  await expect(list.getByRole('button', { name: '워크시트 목록 불러오는 중', exact: true })).toBeDisabled()
  await invoke('settle', 'failure')
  await expect(list.getByRole('status')).toContainText('아래는 이전에 불러온 자료예요')
  await expect(list.locator('li')).toHaveCount(1)
  await reload.click(); expect(await calls()).toBe(2); await invoke('settle', 'success')
  await expect(list.locator('li')).toHaveCount(2)
  await reload.click(); expect(await calls()).toBe(3); await invoke('switchProfile')
  await expect(list).not.toBeVisible(); await summary.click()
  await expect(list).toContainText('아직 준비된 워크시트가 없어요')
  await invoke('settle', 'success'); await expect(list.locator('li')).toHaveCount(0)
  await invoke('mount', 'unavailable'); await summary.click()
  await expect(list.getByRole('status')).toContainText('워크시트 목록을 불러오지 못했어요')
  await expect(summary.locator('small')).toHaveCount(0)
  expect(await page.locator('dialog[open]').evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await info.attach('ui-only-scope', { body: JSON.stringify({ evidence: 'UI_FIXTURE_ONLY', auth: false, backendWrites: 0, nativeTwoPageRenderer: true, printCallbackOnly: true, project: info.project.name }), contentType: 'application/json' })
})
