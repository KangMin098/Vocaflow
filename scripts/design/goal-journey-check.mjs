// scripts/design/goal-journey-check.mjs
// Reproducible browser QA for the real goal components with synthetic data.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const root = process.cwd(),
  req = createRequire(path.join(root, 'apps/web/package.json'))
const { build } = createRequire(req.resolve('vitest/package.json'))('esbuild')
const { chromium } = req('@playwright/test')
const AxeBuilder = req('@axe-core/playwright').default
const phase = process.env.GOAL_CAPTURE_PHASE || 'after'
const out = path.join(root, 'docs/design/shots/goal-redesign', process.env.GOAL_CAPTURE_PHASE || 'after')
fs.mkdirSync(out, { recursive: true })
const cssFile = path.join(root, 'tmp/goal-journey-app.css')
execFileSync(process.execPath, ['src/test/compile-app-css.mjs', cssFile], {
  cwd: path.join(root, 'apps/web'),
  stdio: 'pipe',
})
const bundle = await build({
  entryPoints: ['scripts/design/fixtures/goal-journey.tsx'],
  bundle: true,
  write: false,
  outdir: 'tmp/goal-journey-bundle',
  platform: 'browser',
  format: 'iife',
  jsx: 'automatic',
  tsconfig: 'apps/web/tsconfig.json',
  nodePaths: [path.join(root, 'apps/web/node_modules')],
  define: { 'process.env.NODE_ENV': '"development"' },
  plugins: [
    {
      name: 'no-server',
      setup(b) {
        if (phase === 'before')
          b.onLoad({ filter: /components[\\/]csat[\\/]goal[\\/].*\.tsx$/ }, (a) => ({
            contents: execFileSync(
              'git',
              ['show', `HEAD:${path.relative(root, a.path).replaceAll('\\', '/')}`],
              { encoding: 'utf8' }
            ),
            loader: 'tsx',
            resolveDir: path.dirname(a.path),
          }))
        b.onResolve({ filter: /^next\/(link|navigation)$/ }, (a) => ({ path: a.path, namespace: 'fixture' }))
        b.onResolve({ filter: /^@\/lib\/analytics\/client$/ }, (a) => ({
          path: a.path,
          namespace: 'fixture',
        }))
        b.onResolve({ filter: /^@\/lib\/learner\/dcp-actions$/ }, (a) => ({
          path: a.path,
          namespace: 'fixture',
        }))
        b.onLoad({ filter: /.*/, namespace: 'fixture' }, (a) => ({
          loader: 'jsx',
          resolveDir: path.join(root, 'apps/web'),
          contents:
            a.path === 'next/link'
              ? 'import React from "react"; export default function Link(p){return <a {...p}/>}'
              : a.path === 'next/navigation'
                ? 'export function useRouter(){return {push(){},replace(){},refresh(){}}} export function useSearchParams(){return new URLSearchParams(location.search)} export function usePathname(){return location.pathname}'
                : a.path.endsWith('dcp-actions')
                  ? 'export function gradeDcpItem(){throw Error("Unexpected default grading")} export function recordDcpErrorCause(){throw Error("Unexpected shared recording")}'
                  : 'export function track(){}',
        }))
      },
    },
  ],
})
const js = bundle.outputFiles.find((f) => f.path.endsWith('.js')).text
const fontRoot = path.join(root, 'apps/web/node_modules/@fontsource/ibm-plex-sans-kr')
const fonts = [400, 500, 600]
  .map((w) => fs.readFileSync(path.join(fontRoot, `${w}.css`), 'utf8').replaceAll('./files/', '/fonts/'))
  .join('\n')
const css =
  fs.readFileSync(cssFile, 'utf8') +
  (bundle.outputFiles.find((f) => f.path.endsWith('.css'))?.text || '') +
  fonts +
  ':root{--font-admin-sans:"IBM Plex Sans KR";--font-body-ko:"IBM Plex Sans KR";--font-display-ko:"IBM Plex Sans KR";--font-body-en:"IBM Plex Sans KR";--font-display-en:"IBM Plex Sans KR"} body{font-family:"IBM Plex Sans KR",sans-serif}'
const server = http.createServer((request, response) => {
  if (/^\/fonts\/[\w.-]+\.woff2?$/.test(request.url)) {
    response.setHeader('Content-Type', 'font/woff2')
    response.end(fs.readFileSync(path.join(fontRoot, 'files', path.basename(request.url))))
    return
  }
  response.setHeader(
    'Content-Type',
    request.url === '/app.js'
      ? 'application/javascript'
      : request.url === '/app.css'
        ? 'text/css'
        : 'text/html; charset=utf-8'
  )
  response.end(
    request.url === '/app.js'
      ? js
      : request.url === '/app.css'
        ? css
        : '<!doctype html><html lang="ko" data-skin="tines"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>학습지도 합성 검수</title><link rel="stylesheet" href="/app.css"><body><div id="root"></div><script src="/app.js"></script></body></html>'
  )
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch()
const verified = []
try {
  if (process.env.GOAL_LIVE_URL) {
    req('dotenv').config({ path: 'D:/workspace/Vocaflow-main-serving/apps/web/.env.local', quiet: true })
    for (const file of [
      'D:/workspace/Vocaflow-main-serving/.env.lcp-story-dev-e2e.local',
      'D:/workspace/Vocaflow-main-serving/apps/web/.env.lcp-story-dev-e2e.local',
    ])
      if (fs.existsSync(file)) req('dotenv').config({ path: file, quiet: true })
    let state = process.env.GOAL_LIVE_STATE
    if (!state || !fs.existsSync(state))
      throw new Error('Live storage state is missing; no login acceptance claimed')
    for (const width of [1440, 390]) {
      const context = await browser.newContext({
        storageState: state,
        viewport: { width, height: width === 390 ? 844 : 900 },
        reducedMotion: 'reduce',
      })
      await context.route('**/api/**', (route) =>
        route.request().method() === 'GET' ? route.continue() : route.abort()
      )
      const page = await context.newPage()
      await page.goto(process.env.GOAL_LIVE_URL + '/csat/goal', { timeout: 180000 })
      if (new URL(page.url()).pathname === '/login' && process.env.GOAL_LIVE_LOGIN === '1') {
        const password =
          process.env.PLAYWRIGHT_RUNTIME_PASSWORD ||
          process.env.PLAYWRIGHT_TEST_PASSWORD ||
          process.env.VFC_STORY_DEV_LEARNER_A_PASSWORD
        if (!password) throw new Error('Existing test login configuration unavailable')
        await page
          .locator('input[type="email"]')
          .fill(
            process.env.PLAYWRIGHT_RUNTIME_PASSWORD
              ? 'runtime-test-0705@vocaflow.dev'
              : process.env.PLAYWRIGHT_TEST_PASSWORD
                ? process.env.PLAYWRIGHT_TEST_EMAIL || 'lexicon-test@vocaflow.local'
                : process.env.VFC_STORY_DEV_LEARNER_A_EMAIL
          )
        await page.locator('input[type="password"]').fill(password)
        await page.locator('button[type="submit"]').click()
        await page.waitForURL((url) => url.pathname !== '/login', { timeout: 60000 })
        await context.storageState({ path: path.join(root, 'tmp/goal-live-auth.json') })
        state = path.join(root, 'tmp/goal-live-auth.json')
        await page.goto(process.env.GOAL_LIVE_URL + '/csat/goal', { timeout: 180000 })
      }
      await page.getByTestId('goal-reach').waitFor({ timeout: 120000 })
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `${out}/live-goal-${width}.png` })
      const open = page.locator('[data-testid^="goal-focus-open-"]').first()
      if (await open.count()) {
        await open.click()
        await page.getByRole('dialog').waitFor()
        await page.screenshot({ path: `${out}/live-book-${width}.png` })
        await page.keyboard.press('Escape')
      }
      console.log(`PASS live read-only goal ${width}; no save/grade exercised`)
      await context.close()
    }
  }
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const actions = []
    await page.route('**/api/**', async (route) => {
      if (route.request().url() !== origin + '/api/csat/goal-reach') return route.abort()
      const body = route.request().postDataJSON()
      actions.push(body.action)
      const result = await page.evaluate((body) => window.goalFixture(body), body)
      return route.fulfill({ json: result })
    })
    await page.goto(origin + '/csat/goal')
    await page.getByTestId('goal-reach').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `${out}/goal-${width}.png`, fullPage: false })
    await page.screenshot({ path: `${out}/goal-full-${width}.png`, fullPage: true })
    if (errors.length) throw new Error(errors.join('\n'))
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
      throw new Error(`Overflow at ${width}`)
    console.log(`PASS initial ${width}`)
    if (phase !== 'before') {
      for (const [cell, kind] of [
        ['R2-D2', 'insert'],
        ['R1-D1', 'long_reference'],
      ]) {
        const opener = page.getByTestId(`goal-focus-open-${cell}`)
        await opener.click()
        const dialog = page.getByRole('dialog')
        await dialog.waitFor()
        for (const control of await dialog.locator('button:visible,a[href]:visible').all())
          assert.ok((await control.boundingBox()).height >= 44, 'Dialog controls have 44px targets')
        await page.screenshot({ path: `${out}/book-${kind}-${width}.png` })
        assert.ok(await dialog.getByText('왜 이 자리를 먼저 하나요?').isVisible())
        const firstTab = dialog.getByRole('tab').first()
        await firstTab.focus()
        await page.keyboard.press('ArrowRight')
        assert.equal(await dialog.getByRole('tab').last().getAttribute('aria-selected'), 'true')
        assert.equal(await dialog.getByTestId('judgment-route').getAttribute('data-kind'), kind)
        const before = await dialog.getByTestId('judgment-guidance').textContent()
        await dialog.getByTestId('judgment-step-2').click()
        assert.notEqual(await dialog.getByTestId('judgment-guidance').textContent(), before)
        await page.screenshot({ path: `${out}/judgment-${kind}-${width}.png` })
        const pane = dialog.getByRole('tabpanel')
        const headerY = (await dialog.getByRole('tablist').boundingBox()).y
        const scroll = await pane.evaluate((el) => {
          const body = el.parentElement
          body.scrollTop = body.scrollHeight
          return { top: body.scrollTop, needed: body.scrollHeight > body.clientHeight }
        })
        if (scroll.needed) assert.ok(scroll.top > 0)
        assert.equal((await dialog.getByRole('tablist').boundingBox()).y, headerY, 'Only dialog body scrolls')
        const axe = await new AxeBuilder({ page })
          .include('[data-testid="goal-book-dialog"]')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        assert.deepEqual(
          axe.violations.map((v) => `${v.id}: ${v.nodes.length}`),
          []
        )
        await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'detached' })
        assert.equal(await opener.evaluate((el) => el === document.activeElement), true)
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      }
      console.log(`PASS popup tabs, judgment, Escape and focus restore ${width}`)
      assert.deepEqual(actions, [], 'Exploration never saves or grades')
      const mapBefore = await page
        .getByTestId('map-v2-cell')
        .evaluateAll((nodes) => nodes.map((n) => [n.dataset.cell, n.dataset.tone, n.textContent]))
      await page.getByTestId('goal-focus-open-R2-D2').click()
      await page.getByTestId('goal-book-save').click()
      const start = page.getByTestId('goal-book-start')
      await start.waitFor()
      await page.screenshot({ path: `${out}/book-saved-${width}.png` })
      await start.click()
      await page.getByTestId('dcp-item-start').waitFor()
      await page.getByRole('button', { name: '2번째 위치에 삽입', exact: true }).click()
      await page.screenshot({ path: `${out}/lesson-${width}.png` })
      await page.getByRole('button', { name: '제출', exact: true }).click()
      await page.getByTestId('bank-lesson-finished').waitFor()
      await page.getByRole('button', { name: '마치기', exact: true }).click()
      await page.getByTestId('lesson-filled').waitFor()
      await page.screenshot({ path: `${out}/lesson-finished-${width}.png`, fullPage: true })
      await page.getByRole('link', { name: '지도로 돌아가 재점검' }).click()
      await page.getByTestId('goal-reach').waitFor()
      assert.equal(await page.getByTestId('fold-records').getAttribute('open'), '')
      const mapAfter = await page
        .getByTestId('map-v2-cell')
        .evaluateAll((nodes) => nodes.map((n) => [n.dataset.cell, n.dataset.tone, n.textContent]))
      assert.deepEqual(mapAfter, mapBefore, 'Lesson completion does not change measured cell state')
      assert.deepEqual(actions, ['plan', 'lesson_start', 'lesson_grade', 'lesson_finish'])
      assert.deepEqual(errors, [])
      await page.screenshot({ path: `${out}/return-recheck-${width}.png` })
      console.log(`PASS synthetic plan → real lesson UI → finish → recheck; measured map preserved ${width}`)
    }
    await context.close()
    verified.push({ width, height: width === 390 ? 844 : 900, initial: true, popupAndJourney: phase !== 'before', axe: phase !== 'before' })
  }
  fs.writeFileSync(path.join(out, 'verification.json'), JSON.stringify({ scope: 'Actual React components, fixed synthetic records, mocked API; no shared DB grading or login acceptance', phase, verified, golden: null, portfolio: null, correction: 'Scoped CSAT neutral tokens for mobile goal, dialog and lesson', reference: '../reference', baseline: '../before' }, null, 2))
} finally {
  await browser.close()
  server.close()
}
