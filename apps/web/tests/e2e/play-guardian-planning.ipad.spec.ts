// apps/web/tests/e2e/play-guardian-planning.ipad.spec.ts
// Real guardian component, local callback observations only; never DB/Auth acceptance.
import { playActionAliases } from './fixtures/play-action-aliases'
import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { PlayBundle } from '../../src/app/kids/_data/bundles'
import type { PlayGuardianPreview } from '../../src/lib/play-content/guardian-preview'
import type { PlayLearningSchedule } from '../../src/app/kids/_data/learning-schedule'
const web = path.resolve(__dirname, '../..'), root = path.resolve(web, '../..')
const requireTool = createRequire(path.join(web, 'package.json'))
const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3215').origin
let script: string, css: string, preview: PlayGuardianPreview[]
interface BrowserFixture { preview: PlayGuardianPreview[]; calls: PlayLearningSchedule[]; mount: (mode: 'ready' | 'unavailable') => void; settle: (result: 'success' | 'failure') => void }
test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })
test.beforeAll(async () => {
  const { build } = requireTool(requireTool.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] })) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string; path: string }[] }> }
  const shim = path.join(__dirname, 'fixtures/kids-curriculum-shims.tsx')
  const projection = await build({ stdin: { resolveDir: web, loader: 'ts', contents: "export { projectGuardianPreview } from './src/lib/play-content/guardian-preview';" }, bundle: true, write: false, format: 'cjs', platform: 'node', alias: { '@': path.join(web, 'src') }, jsx: 'automatic' })
  const projector = { exports: {} as { projectGuardianPreview: (catalog: PlayBundle) => PlayGuardianPreview[] } }
  new Function('module', 'exports', 'require', projection.outputFiles[0].text)(projector, projector.exports, requireTool)
  const authored = JSON.parse(readFileSync(path.join(root, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8')) as PlayBundle
  preview = projector.exports.projectGuardianPreview(authored)
  expect(preview.flatMap(island => island.levels.flatMap(level => level.units))).toHaveLength(authored.units.length)
  expect(preview.flatMap(island => island.levels.flatMap(level => level.units.flatMap(unit => unit.books))).length).toBeGreaterThan(0)
  expect(JSON.stringify(preview)).not.toMatch(/"(?:answer|promptAudio|checks|questions)":/)
  const result = await build({ entryPoints: [path.join(__dirname, 'fixtures/play-guardian-planning-entry.tsx')], outfile: 'play-guardian-planning-fixture.js', external: ['/kids/*'], bundle: true, write: false, format: 'iife', jsx: 'automatic', alias: { ...playActionAliases, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' } })
  script = result.outputFiles.find(file => file.path.endsWith('.js'))!.text
  css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + 'html,body{margin:0;padding:0}*{box-sizing:border-box}' + ['kids.css', 'kids-tablet.css', 'kids-guardian.css'].map(file => readFileSync(path.join(web, 'src/components/kids', file), 'utf8')).join('\n') + result.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
})
test('guardian plan: weekday/time validation, pending duplicate guard, retry and authored curriculum preview', async ({ page }, info) => {
  test.setTimeout(90_000)
  const errors: string[] = [], unexpected: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => { const url = new URL(route.request().url()); if (url.origin === origin && url.pathname === '/' && route.request().method() === 'GET') return route.fulfill({ contentType: 'text/html', body: '<html></html>' }); unexpected.push(`${route.request().method()} ${url.pathname}`); return route.abort() })
  await page.goto(origin)
  await page.setContent(`<html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div></body></html>`)
  await page.evaluate(data => { (window as unknown as { playGuardianFixture: Partial<BrowserFixture> }).playGuardianFixture = { preview: data, calls: [] } }, preview)
  await page.addScriptTag({ content: script })
  const plan = page.getByRole('region', { name: '학습 요일과 시간대' })
  const save = plan.getByRole('button', { name: '학습 계획 저장', exact: true })
  for (const day of ['월요일', '수요일', '금요일']) await expect(plan.getByRole('checkbox', { name: day, exact: true })).toBeChecked()
  await expect(plan.getByRole('checkbox', { name: '월요일', exact: true })).toHaveCSS('height', '20px')
  await expect(plan.getByRole('checkbox', { name: '월요일', exact: true })).toHaveCSS('min-height', '20px')
  await expect(plan.getByRole('checkbox', { name: '월요일', exact: true })).toHaveCSS('padding-top', '0px')
  await expect(plan.getByLabel('시작 시간', { exact: true })).toHaveValue('17:00')
  await expect(plan.getByLabel('마치는 시간', { exact: true })).toHaveValue('18:00')
  await expect(page.locator('.play-preview-words')).toHaveCSS('list-style-type', 'none')
  await expect(page.locator('.play-preview-words li').first()).toHaveCSS('padding-left', '8px')
  for (const label of await plan.locator('.play-plan-days label').all()) {
    await expect(label).toHaveCSS('flex-direction', 'row')
    const size = await label.boundingBox()
    expect(size!.width).toBeGreaterThanOrEqual(44); expect(size!.height).toBeGreaterThanOrEqual(44)
  }
  await page.screenshot({ path: info.outputPath('guardian-after.png'), fullPage: true })
  for (const day of ['월요일', '수요일', '금요일']) await plan.getByRole('checkbox', { name: day, exact: true }).uncheck()
  await save.click()
  await expect(plan.getByRole('alert')).toContainText('요일을 하나 이상')
  expect(await page.evaluate(() => (window as unknown as { playGuardianFixture: BrowserFixture }).playGuardianFixture.calls)).toEqual([])
  await plan.getByRole('checkbox', { name: '월요일', exact: true }).check()
  await plan.getByLabel('시작 시간', { exact: true }).fill('19:00')
  await save.click()
  await expect(plan.getByRole('alert')).toContainText('마치는 시간을 더 늦게')
  expect(await page.evaluate(() => (window as unknown as { playGuardianFixture: BrowserFixture }).playGuardianFixture.calls)).toEqual([])
  await plan.getByLabel('시작 시간', { exact: true }).fill('17:30')
  await plan.getByLabel('마치는 시간', { exact: true }).fill('18:15')
  await save.dblclick()
  await expect(plan.getByRole('button', { name: '학습 계획 저장 중…' })).toBeDisabled()
  expect(await page.evaluate(() => (window as unknown as { playGuardianFixture: BrowserFixture }).playGuardianFixture.calls)).toEqual([{ days: [1], startMinute: 1050, endMinute: 1095 }])
  await page.evaluate(() => (window as unknown as { playGuardianFixture: BrowserFixture }).playGuardianFixture.settle('failure'))
  await expect(plan.getByRole('alert')).toContainText('입력은 그대로')
  await expect(plan.getByLabel('시작 시간', { exact: true })).toHaveValue('17:30')
  await expect(plan.getByRole('checkbox', { name: '월요일', exact: true })).toBeChecked()
  await save.click()
  expect(await page.evaluate(() => (window as unknown as { playGuardianFixture: BrowserFixture }).playGuardianFixture.calls.length)).toBe(2)
  await page.evaluate(() => (window as unknown as { playGuardianFixture: BrowserFixture }).playGuardianFixture.settle('success'))
  await expect(plan.getByRole('status')).toHaveText('학습 계획을 저장했어요.')
  const curriculum = page.getByRole('region', { name: '커리큘럼 미리보기' })
  for (const island of preview) for (const level of island.levels) {
    await curriculum.getByRole('combobox', { name: '여행 묶음 미리보기', exact: true }).selectOption(level.id)
    await expect(curriculum.locator('.play-preview-units button')).toHaveCount(level.units.length)
    for (const unit of level.units) {
      const currentUnit = preview[0]?.levels[0]?.units[0]?.id
      await curriculum.getByRole('button', { name: unit.id === currentUnit ? `${unit.title} · 지금 위치` : unit.title, exact: true }).click()
      const detail = curriculum.locator('.play-preview-detail')
      await expect(detail.getByRole('heading', { name: unit.title, exact: true })).toBeVisible()
      await expect(detail).toContainText(`코스 ${unit.courseCount}개 · 만날 낱말 ${unit.words.length}개 · 그림책 활동 ${unit.books.length}개`)
      await expect(detail.locator('.play-preview-words li')).toHaveCount(unit.words.length)
      for (const word of unit.words) await expect(detail.locator('.play-preview-words')).toContainText(`${word.word} · ${word.ko}`)
      for (const book of unit.books) await expect(detail).toContainText(`${book.title} · ${book.pageCount}장면`)
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  expect(await page.locator('dialog[open]').evaluate(dialog => dialog.scrollWidth - dialog.clientWidth)).toBeLessThanOrEqual(1)
  await page.evaluate(() => (window as unknown as { playGuardianFixture: BrowserFixture }).playGuardianFixture.mount('unavailable'))
  await expect(page.locator('[data-fixture-mode]')).toHaveAttribute('data-fixture-mode', 'unavailable')
  await expect(plan.getByRole('button', { name: '학습 계획 저장', exact: true })).toBeDisabled()
  await expect(plan.getByRole('status')).toContainText('현재 코스와 이어하기는 그대로')
  await info.attach('ui-only-scope', { body: JSON.stringify({ evidence: 'UI_FIXTURE_ONLY', backendWrites: 0, auth: false, nativeScheduleStorage: false, projectedUnits: preview.flatMap(island => island.levels.flatMap(level => level.units)).length, project: info.project.name }), contentType: 'application/json' })
  expect(errors).toEqual([]); expect(unexpected).toEqual([])
  await page.close({ runBeforeUnload: false })
})
