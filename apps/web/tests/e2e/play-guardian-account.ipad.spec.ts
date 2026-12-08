// apps/web/tests/e2e/play-guardian-account.ipad.spec.ts
// Real rendered parent UI. Mailto navigation is intercepted; Auth is a controlled boundary.
import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
let server: Server, origin: string, script: string, css: string
test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })
test.beforeAll(async () => {
  const requireTool = createRequire(path.join(web, 'package.json'))
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
  const shim = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const result = await build({ entryPoints: [path.join(__dirname, 'fixtures/play-guardian-account-entry.tsx')], outfile: 'guardian.js', bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { '@': path.join(web, 'src'), '@/hooks/useAuth': path.join(__dirname, 'fixtures/play-guardian-account-auth-shim.ts'), '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  script = result.outputFiles.find((file: { path: string }) => file.path.endsWith('.js')).text
  css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + readFileSync(path.join(web, 'src/components/kids/kids.css'), 'utf8') + result.outputFiles.filter((file: { path: string }) => file.path.endsWith('.css')).map((file: { text: string }) => file.text).join('\n')
  server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    if (url.pathname === '/guardian.js') { response.writeHead(200, { 'Content-Type': 'text/javascript' }); response.end(script); return }
    if (url.pathname === '/guardian.css') { response.writeHead(200, { 'Content-Type': 'text/css' }); response.end(css); return }
    response.writeHead(200, { 'Content-Type': 'text/html' }); response.end('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/guardian.css"></head><body style="margin:0"><div id="root"></div><script src="/guardian.js"></script></body></html>')
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve)); origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
test.afterAll(async () => { server?.closeAllConnections(); if (server) await new Promise<void>(resolve => server.close(() => resolve())) })
test('guardian reviews a target before drafting mail and can retry a failed signout', async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin); await page.getByText('보호자 계정·개인정보', { exact: true }).click()
  await expect(page.getByRole('link', { name: '비밀번호 변경', exact: true })).toHaveAttribute('href', '/reset-password?mode=update&next=%2Feveryen%2Fplay')
  await page.getByText('프로필·기록 삭제 요청 준비', { exact: true }).click(); await expect(page.getByRole('button', { name: '요청 메일 초안 열기', exact: true })).toBeDisabled()
  await page.getByLabel('요청 대상', { exact: true }).selectOption('child'); await page.getByLabel('대상을 확인했으며 직접 메일을 보내야 요청되는 것을 이해했어요.').check()
  await page.getByLabel('요청 대상', { exact: true }).selectOption('account'); await expect(page.getByLabel('대상을 확인했으며 직접 메일을 보내야 요청되는 것을 이해했어요.')).not.toBeChecked()
  await page.getByLabel('대상을 확인했으며 직접 메일을 보내야 요청되는 것을 이해했어요.').check(); await page.getByRole('link', { name: '요청 메일 초안 열기', exact: true }).click()
  const drafts = await page.evaluate(() => (window as unknown as { guardianAccountFixture: { drafts: string[] } }).guardianAccountFixture.drafts)
  expect(drafts).toHaveLength(1); expect(new URL(drafts[0]).searchParams.get('subject')).toContain('보호자 계정'); expect(new URL(drafts[0]).searchParams.get('body')).toContain('접수')
  await page.screenshot({ path: info.outputPath('guardian-request-draft.png') })
  const logout = page.getByRole('button', { name: '로그아웃', exact: true }); await expect(logout).toBeDisabled(); await page.getByLabel('기기에 남은 자료를 확인했어요.').check(); await logout.click(); await expect(page.getByRole('alert')).toContainText('아직 로그인된 상태')
  await page.evaluate(() => { (window as unknown as { guardianAccountFixture: { ok: boolean } }).guardianAccountFixture.ok = true }); await logout.click()
  expect(await page.evaluate(() => (window as unknown as { guardianAccountFixture: { calls: string[] } }).guardianAccountFixture.calls)).toEqual(['/everyen/play', '/everyen/play'])
  expect(await page.evaluate(() => document.querySelector('dialog')!.scrollWidth - document.querySelector('dialog')!.clientWidth)).toBeLessThanOrEqual(1)
  for (const control of await page.locator('button,a,select,input,summary').all()) { if (!await control.isVisible()) continue; const bounds = await control.boundingBox(); expect(bounds!.height).toBeGreaterThanOrEqual(44) }
  expect(errors).toEqual([])
})
test('signed-out parent receives Play return links without a private request form', async ({ page }) => {
  await page.goto(`${origin}/?signedIn=0`); await page.getByText('보호자 계정·개인정보', { exact: true }).click()
  await expect(page.getByRole('link', { name: '보호자 로그인', exact: true })).toHaveAttribute('href', '/login?next=%2Feveryen%2Fplay')
  await expect(page.getByRole('link', { name: '보호자 가입', exact: true })).toHaveAttribute('href', '/signup?next=%2Feveryen%2Fplay')
  await expect(page.getByRole('combobox')).toHaveCount(0); await expect(page.getByRole('button', { name: '로그아웃', exact: true })).toHaveCount(0)
})
