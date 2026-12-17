// apps/web/tests/e2e/play-accessibility.ipad.spec.ts
// UI fixture only: device-local preferences and real activity rendering; no Auth/DB claim.
import { playActionAliases } from './fixtures/play-action-aliases'
import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3215').origin
let html: string
test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string; path: string }[] }> }
  const shim = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const result = await build({ entryPoints: [path.join(__dirname, 'fixtures/play-accessibility-entry.tsx')], outfile: 'play-accessibility-fixture.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { ...playActionAliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  const script = result.outputFiles.find(file => file.path.endsWith('.js'))!.text
  const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + ['kids.css', 'kids-tablet.css', 'kids-guardian.css', 'kids-delight.css', 'kids-course-trail.css'].map(name => readFileSync(path.join(web, 'src/components/kids', name), 'utf8')).join('\n') + result.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
  html = `<html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/gi, '<\\/script')}</script></body></html>`
})
async function openSettings(page: Page) {
  await page.getByRole('button', { name: '보호자 기기 설정 열기', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '보호자 기기 설정', exact: true })
  await expect(dialog.getByText('펼치기', { exact: true })).toBeVisible()
  await dialog.getByText('손에 맞는 배치와 움직임', { exact: true }).click()
  await expect(dialog.getByText('접기', { exact: true })).toBeVisible()
  return dialog
}
async function scene(page: Page, value: 'trace' | 'initial' | 'invitation') {
  await page.evaluate(next => (window as unknown as { playAccessibilityFixture: { mount: (scene: string) => void } }).playAccessibilityFixture.mount(next), value)
  await expect(page.locator('[data-fixture-scene]')).toHaveAttribute('data-fixture-scene', value)
}
async function assertDock(page: Page, hand: 'left' | 'right') {
  const guide = await page.locator('.kids-guide').boundingBox(), recovery = await page.locator('.kids-audio-recovery').boundingBox()
  const viewport = page.viewportSize()!
  expect(guide).not.toBeNull(); expect(recovery).not.toBeNull()
  if (hand === 'left') { expect(guide!.x).toBeLessThan(50); expect(recovery!.x).toBeGreaterThan(viewport.width / 2) }
  else { expect(guide!.x).toBeGreaterThan(viewport.width / 2); expect(recovery!.x).toBeLessThan(50) }
  for (const name of ['핍 안내 다시 듣기', '소리 다시 재생']) {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox()
    expect(box!.width).toBeGreaterThanOrEqual(64); expect(box!.height).toBeGreaterThanOrEqual(64)
  }
}
test('device-local hand and motion preferences persist without mirroring letters or answer order', async ({ page }, info) => {
  test.setTimeout(90_000)
  const errors: string[] = [], unexpected: string[] = []
  page.on('pageerror', error => errors.push(error.name))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && url.pathname === '/' && route.request().method() === 'GET') return route.fulfill({ contentType: 'text/html', body: html })
    const file = path.resolve(web, 'public', `.${decodeURIComponent(url.pathname)}`)
    if (url.origin === origin && (url.pathname.startsWith('/kids/') || url.pathname.startsWith('/audio/play-sfx/')) && file.startsWith(path.join(web, 'public') + path.sep) && existsSync(file)) return route.fulfill({ body: readFileSync(file), contentType: file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : file.endsWith('.m4a') ? 'audio/mp4' : 'application/octet-stream' })
    unexpected.push(`${route.request().method()} ${url.pathname}`); return route.abort()
  })
  await page.goto(origin)
  await expect(page.locator('.play-accessibility-scope')).toHaveAttribute('data-play-hand', 'right')
  await assertDock(page, 'right')
  const trace = page.getByRole('application', { name: /^S 따라 그리기/ })
  const originalGuide = await trace.locator('.kids-trace-guide-road').getAttribute('d')
  await page.screenshot({ path: info.outputPath('activity-before.png'), fullPage: true })
  let dialog = await openSettings(page)
  const left = dialog.getByRole('button', { name: '왼손 가까이', exact: true })
  const leftBox = await left.boundingBox()
  expect(leftBox!.width).toBeGreaterThanOrEqual(64); expect(leftBox!.height).toBeGreaterThanOrEqual(64)
  await left.focus(); await page.keyboard.press('Space')
  await expect(left).toHaveAttribute('aria-pressed', 'true')
  const reduced = dialog.getByRole('button', { name: '움직임 더 줄이기', exact: true })
  await reduced.click()
  await expect(reduced).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'on')
  await expect(reduced).toHaveCSS('background-color', 'rgb(220, 235, 207)')
  await expect(dialog.getByRole('button', { name: '기기 설정 따르기', exact: true })).toHaveCSS('background-color', 'rgb(255, 253, 244)')
  await page.screenshot({ path: info.outputPath('guardian-after.png'), fullPage: true })
  await dialog.getByRole('button', { name: '닫기', exact: true }).click()
  await assertDock(page, 'left')
  await expect(trace.locator('.kids-trace-guide-road')).toHaveAttribute('d', originalGuide!)
  await expect(trace).toHaveAttribute('viewBox', '0 0 400 300')
  await trace.focus(); await page.keyboard.press('ArrowRight')
  await expect(trace).toHaveAttribute('data-drawn', 'true')
  await expect(trace).toBeFocused()
  const focus = await trace.evaluate(node => ({ width: getComputedStyle(node).outlineWidth, style: getComputedStyle(node).outlineStyle }))
  expect(focus.width).not.toBe('0px'); expect(focus.style).not.toBe('none')
  await page.screenshot({ path: info.outputPath('activity-after.png'), fullPage: true })
  await page.reload()
  await expect(page.locator('.play-accessibility-scope')).toHaveAttribute('data-play-hand', 'left')
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'on')
  await assertDock(page, 'left')
  await scene(page, 'initial')
  expect(await page.locator('.kids-choices button').allTextContents()).toEqual(['S', 'M', 'A'])
  expect(await page.locator('.kids-choices button').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')))).toEqual(['글자 S', '글자 M', '글자 A'])
  await expect(page.locator('.play-accessibility-scope')).toHaveCSS('transform', 'none')
  await expect(page.locator('.kids-letter .kids-card-art').first()).toHaveCSS('transform', 'none')
  await page.getByRole('button', { name: '글자 S', exact: true }).click()
  await expect(page.getByRole('button', { name: '다음 활동', exact: true })).toBeVisible()
  await scene(page, 'invitation')
  await expect(page.locator('.kids-invitation-art')).toHaveCSS('animation-name', 'kids-arrival-fade')
  dialog = await openSettings(page)
  await dialog.getByRole('button', { name: '기기 설정 따르기', exact: true }).click()
  await dialog.getByRole('button', { name: '오른손 가까이', exact: true }).click()
  await dialog.getByRole('button', { name: '닫기', exact: true }).click()
  await expect(page.locator('.kids-invitation-art')).toHaveCSS('animation-name', 'kids-arrival')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.kids-invitation-art')).toHaveCSS('animation-name', 'kids-arrival-fade')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await assertDock(page, 'right')
  expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await info.attach('ui-only-scope', { body: JSON.stringify({ evidence: 'UI_FIXTURE_ONLY', auth: false, backendWrites: 0, deviceLocalPreferences: true, project: info.project.name }), contentType: 'application/json' })
})
