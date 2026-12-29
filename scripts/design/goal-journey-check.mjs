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
const baselineRef = process.env.GOAL_BASE_REF || '698bd1bbc7fa02ce690d125943f64ba87d936aec'
const out = path.join(root, 'docs/design/shots', process.env.GOAL_SYSTEM === '1' ? 'goal-system-20261125' : 'goal-redesign', process.env.GOAL_CAPTURE_PHASE || 'after')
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
        b.onResolve({filter:/^(server-only|@\/lib\/csat\/map\/v4\/compose)$/},a=>({path:a.path,namespace:'legacy'}))
        b.onLoad({filter:/.*/,namespace:'legacy'},a=>({loader:'js',contents:a.path==='server-only'?'': 'export function composeV4(){return globalThis.legacyView} export function confirmLinksOf(){return {}} export function savedTransferOf(){return {}}'}))
        if (phase === 'before')
          b.onLoad({ filter: /components[\\/]csat[\\/](goal|diagnosis|authored|factory|listening)[\\/].*\.(tsx|css)$/ }, (a) => ({
            contents: execFileSync(
              'git',
              ['show', `${baselineRef}:${path.relative(root, a.path).replaceAll('\\', '/')}`],
              { encoding: 'utf8' }
            ),
            loader: a.path.endsWith('.css') ? 'local-css' : 'tsx',
            resolveDir: path.dirname(a.path),
          }))
        b.onResolve({filter:/\/use-story-auth-guard$/},a=>({path:a.path,namespace:'fixture'}))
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
            a.path.endsWith('use-story-auth-guard') ? 'export function useStoryAuthGuard(){return {status:"same",guard:{status:"same",subscribe(){return ()=>{}},token(){return 1},isCurrent(){return true}}}}' : a.path === 'next/link'
              ? 'import React from "react"; export default function Link(p){return <a {...p}/>}'
              : a.path === 'next/navigation'
                ? 'export function useRouter(){return {push(href){location.assign(href)},replace(href){location.replace(href)},refresh(){}}} export function useSearchParams(){return new URLSearchParams(location.search)} export function usePathname(){return location.pathname}'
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
async function closePopup(page) {
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({state:'detached'})
  await page.waitForFunction(()=>!history.state?.vocaflowOverlayId)
}
async function checkSystemForms(page, origin, out, width, actions, fail, phase) {
  for (const [label, route] of [
    ['diagnosis','/csat/diagnosis'],['diagnosis-empty','/csat/diagnosis?empty=1'],
    ['diagnosis-records','/csat/diagnosis?tab=records'],['diagnosis-input','/csat/diagnosis?tab=records&modal=new'],
    ['diagnosis-detail','/csat/diagnosis?tab=records&record=synthetic-record'],
    ['managed-map','/csat/diagnosis?tab=map'],['managed-unavailable','/csat/diagnosis?tab=map&failed=1'],
    ['managed-plan','/csat/map-plan'],['authored','/csat/learn/synthetic-material'],
    ['factory','/csat/factory/synthetic'],['listening','/csat/listening']
  ]) {
    await page.goto(origin+route); await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:`${out}/${label}-${width}.png`})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${label} overflow ${width}`)
  }
  if (phase==='before') return
  await page.goto(origin+'/csat/diagnosis?tab=map')
  const task = page.locator('[aria-label="영역별 학습 항목"] section button').first()
  await task.click(); const detail=page.getByTestId('managed-task-dialog');await detail.waitFor()
  await page.screenshot({path:`${out}/managed-detail-${width}.png`})
  await detail.getByRole('tab').first().focus();await page.keyboard.press('ArrowRight')
  assert.equal(await detail.getByRole('tab').last().getAttribute('aria-selected'),'true')
  await page.screenshot({path:`${out}/managed-materials-${width}.png`})
  await page.goBack();await detail.waitFor({state:'detached'})
  assert.equal(await task.evaluate(el=>el===document.activeElement),true)
  assert.equal(new URL(page.url()).searchParams.get('tab'),'map')
  await page.getByLabel('학습 항목 찾기').fill('없는 합성 검색어')
  assert.ok(await page.getByRole('status').getByText('검색한 학습 항목이 없어요.',{exact:false}).isVisible())
  await page.screenshot({path:`${out}/managed-empty-search-${width}.png`})
  await page.goto(origin+'/csat/diagnosis?tab=records&modal=new')
  await page.getByRole('dialog').getByRole('combobox').last().selectOption('synthetic-exam')
  await page.getByRole('tab',{name:'답안',exact:true}).click()
  const body=page.getByTestId('dx-input-body'),head=page.getByRole('tablist',{name:'기록 단계'})
  const y=(await head.boundingBox()).y
  assert.ok(await body.evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop>0}))
  assert.equal((await head.boundingBox()).y,y)
  await page.screenshot({path:`${out}/diagnosis-input-scroll-${width}.png`})
  await closePopup(page)
  assert.equal(new URL(page.url()).searchParams.get('tab'),'records')
  await page.goto(origin+'/csat/goal?case=record')
  await page.getByTestId('open-score').click()
  await page.getByTestId('score-label').fill('합성 시험')
  await page.getByTestId('score-date').fill('2026-11-24')
  await page.getByTestId('score-total').fill('64')
  await closePopup(page)
  await page.getByTestId('open-score').click()
  assert.equal(await page.getByTestId('score-total').inputValue(),'64','Closed score draft retained')
  fail('score_record');await page.getByTestId('score-save').click()
  await page.getByTestId('score-error').waitFor()
  assert.equal(await page.getByTestId('score-total').inputValue(),'64')
  await page.screenshot({path:`${out}/score-save-failed-${width}.png`})
  await page.getByTestId('score-save').click();await page.waitForURL(url=>url.pathname==='/csat/goal');await page.getByRole('dialog').waitFor({state:'detached'});await page.waitForFunction(()=>!history.state?.vocaflowOverlayId)
  await page.getByTestId('open-sheet').click()
  await page.getByTestId('sheet-exam').selectOption('2026')
  await page.getByTestId('sheet-date').fill('2026-11-24')
  await page.getByTestId('sheet-finished-yes').check()
  await page.screenshot({path:`${out}/sheet-exam-${width}.png`})
  await page.getByTestId('sheet-part-answers').click()
  await page.getByTestId('sheet-bulk').fill(Array.from({length:45},(_,i)=>i%5+1).join(''))
  await page.getByTestId('sheet-bulk-fill').click()
  await page.screenshot({path:`${out}/sheet-answers-${width}.png`})
  const sentBefore=actions.length
  await page.getByTestId('sheet-save').click()
  assert.equal(actions.length,sentBefore,'Review step precedes persistence')
  assert.equal(await page.getByTestId('sheet-part-review').getAttribute('aria-current'),'step')
  await page.screenshot({path:`${out}/sheet-review-${width}.png`})
  fail('sheet_precheck');await page.getByTestId('sheet-save').click();await page.getByTestId('sheet-error').waitFor()
  await page.screenshot({path:`${out}/sheet-save-failed-${width}.png`})
  await closePopup(page)
  await page.getByTestId('open-sheet').click();await page.getByTestId('sheet-restored').waitFor()
  await page.getByTestId('sheet-restored-clear').click();await closePopup(page)
  await page.goto(origin+'/csat/goal')
  await page.getByTestId('goal-tab-plan').click()
  await page.getByTestId('plan-book-choose-R2-D2').click()
  const prior=actions.length;await page.getByTestId('goal-book-save').click();await page.getByRole('dialog').waitFor({state:'detached'})
  assert.equal(actions.length,prior,'Choosing a draft book does not save')
  await page.getByTestId('goal-tab-map').click();await page.getByTestId('goal-tab-plan').click()
  assert.ok((await page.getByTestId('plan-material-R2-D2').textContent()).includes('문장 앞뒤'))
  fail('plan');await page.getByTestId('plan-save').click();await page.getByTestId('plan-error').waitFor()
  await page.getByTestId('plan-error').scrollIntoViewIfNeeded()
  await page.screenshot({path:`${out}/plan-save-failed-${width}.png`})
  assert.ok((await page.getByTestId('plan-material-R2-D2').textContent()).includes('문장 앞뒤'))
  await page.evaluate(()=>sessionStorage.clear())
  await page.goto(origin+'/csat/goal?case=basis')
  await page.getByTestId('basis-kice3').check();await page.getByTestId('basis-save').click()
  await page.getByTestId('goal-grade').selectOption('3')
  await page.getByTestId('goal-date').fill('2026-12-30')
  await page.getByTestId('goal-hours').fill('3')
  await page.getByTestId('goal-save').click()
  await page.getByTestId('open-sheet').waitFor()
  await page.getByTestId('goal-tab-map').click();await page.getByTestId('workspace-needs-input').waitFor()
  await page.getByTestId('workspace-needs-input').getByRole('link').click()
  assert.equal(await page.getByTestId('goal-tab-inputs').getAttribute('aria-selected'),'true')
  await page.evaluate(()=>sessionStorage.clear())
  console.log(`PASS input/review, retained drafts, failed-save retry, managed dialog Back/return ${width}`)
}
try {
  if (process.env.GOAL_LIVE_URL) {
    req('dotenv').config({ path: 'D:/workspace/projects/vocaflow/main/apps/web/.env.local', quiet: true })
    for (const file of [
      'D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local',
      'D:/workspace/projects/vocaflow/main/apps/web/.env.lcp-story-dev-e2e.local',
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
    let failAction = null
    await page.route('**/api/**', async (route) => {
      if (route.request().url() === origin + '/api/csat/diagnosis/sessions') return route.fulfill({json:{ok:true,ready:true,sessionId:'synthetic-new-sheet'}})
      if (route.request().url() !== origin + '/api/csat/goal-reach') return route.abort()
      const body = route.request().postDataJSON()
      actions.push(body.action)
      if (failAction === body.action) {failAction=null;return route.fulfill({status:503,json:{error:'합성 검수: 저장 연결 실패'}})}
      const result = await page.evaluate((body) => window.goalFixture(body), body)
      return route.fulfill({ json: result })
    })
    if (process.env.GOAL_RETURN_ONLY==='1') {
      await page.goto(origin+'/csat/goal?case=wrong-return')
      await page.evaluate(()=>sessionStorage.setItem('goal-return-case','wrong-return'))
      const mapBefore=await page.getByTestId('map-v2-cell').evaluateAll(nodes=>nodes.map(n=>[n.dataset.cell,n.dataset.tone,n.textContent]))
      await page.getByTestId('goal-focus-open-R2-D2').click()
      const dialog=page.getByTestId('goal-book-dialog'), book='00000000-0000-4000-8000-000000000099'
      await dialog.locator(`input[value="${book}"]`).check()
      const wrong=dialog.getByRole('link',{name:'내 오답 38번 보기'})
      const outgoing=new URL(await wrong.getAttribute('href'),origin)
      assert.equal(outgoing.searchParams.get('dx'),'11111111-1111-4111-8111-111111111111')
      assert.equal(outgoing.searchParams.get('check'),null)
      assert.equal(outgoing.searchParams.get('goal_book'),book)
      await page.screenshot({path:`${out}/wrong-return-before-${width}.png`})
      await wrong.click();await page.getByTestId('goal-return-item-fixture').waitFor()
      const explicit=page.getByTestId('item-back-map'), href=new URL(await explicit.getAttribute('href'),origin)
      assert.equal(href.pathname,'/csat/goal')
      await explicit.click();await dialog.waitFor()
      assert.equal(new URL(page.url()).pathname,'/csat/goal')
      assert.equal(await page.getByTestId('goal-tab-map').getAttribute('aria-selected'),'true')
      assert.equal(await dialog.locator(`input[value="${book}"]`).isChecked(),true)
      assert.ok(await dialog.getByRole('heading',{name:'연결 · 흐름 · 난도 2',exact:true}).isVisible())
      const mapAfter=await page.getByTestId('map-v2-cell').evaluateAll(nodes=>nodes.map(n=>[n.dataset.cell,n.dataset.tone,n.textContent]))
      assert.deepEqual(mapAfter,mapBefore)
      await page.screenshot({path:`${out}/wrong-return-restored-${width}.png`})
      await closePopup(page)
      assert.equal(await page.getByTestId('map-v2-detail').getAttribute('data-cell'),'R2-D2')
      assert.equal(await page.locator('[data-testid="map-v2-cell"][data-cell="R2-D2"]').evaluate(el=>el===document.activeElement),true,'Returned popup closes to its weakness cell')
      assert.equal(new URL(page.url()).searchParams.has('goal_cell'),false)
      await page.reload();assert.equal(await page.getByTestId('goal-book-dialog').count(),0,'Closed return popup stays closed')
      assert.deepEqual(actions,[],'Wrong-item exploration and return never save or grade')
      assert.deepEqual(errors,[])
      verified.push({width,wrongItemExplicitV5Return:true,scope:'Synthetic item link transport and actual GoalReachScreen; real item route separately contract-tested'})
      console.log(`PASS explicit item link → /csat/goal same cell/book → close ${width}; no save/grade`)
      await context.close();continue
    }
    if (process.env.GOAL_LEGACY_ONLY==='1') {
      await page.goto(origin+'/csat/diagnosis?legacy=1')
      await page.getByTestId('unified-map').waitFor()
      await page.screenshot({path:`${out}/legacy-map-${width}.png`})
      await page.locator('[data-node="r.central_meaning"]').click()
      await page.getByTestId('task-detail').waitFor()
      await page.screenshot({path:`${out}/legacy-task-${width}.png`})
      await page.getByTestId('task-detail').getByRole('tab').first().focus();await page.keyboard.press('ArrowRight')
      await page.screenshot({path:`${out}/legacy-evidence-${width}.png`})
      await closePopup(page)
      for (const popup of ['goal','step']) {
        await page.getByTestId(`legacy-${popup}`).click();await page.getByRole('dialog').waitFor()
        await page.screenshot({path:`${out}/legacy-${popup}-${width}.png`})
        await closePopup(page)
        assert.equal(await page.getByTestId(`legacy-${popup}`).evaluate(el=>el===document.activeElement),true)
      }
      assert.deepEqual(errors,[])
      verified.push({width,legacy:true,closeAndReturn:true})
      console.log(`PASS legacy TASK evidence, goal/step close and return ${width}`)
      await context.close();continue
    }
    if (process.env.GOAL_SYSTEM === '1') {
      for (const scenario of ['basis', 'goal', 'record', 'score-only', 'ready', 'planned', 'checks', 'reached', 'bank-failed']) {
        await page.goto(`${origin}/csat/goal?case=${scenario}`)
        await page.getByTestId('goal-reach').waitFor()
        await page.evaluate(() => document.fonts.ready)
        if (phase !== 'before' && ['planned','checks','reached'].includes(scenario)) await page.getByTestId(`goal-tab-${scenario==='planned'?'plan':'review'}`).click()
        await page.screenshot({ path: `${out}/${scenario}-${width}.png` })
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Overflow ${scenario} ${width}`)
      }
      console.log(`PASS system state captures ${width}`)
      await checkSystemForms(page, origin, out, width, actions, value=>{failAction=value}, phase)
      actions.length=0
      if (phase === 'before') { await context.close(); continue }
    }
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
      const axe=await new AxeBuilder({page}).include('[data-testid="goal-reach"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
      assert.deepEqual(axe.violations.map(v=>`${v.id}: ${v.nodes.length}`),[],'Goal first-screen accessibility')
    }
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
      await start.waitFor().catch(async error => { await page.screenshot({ path: `${out}/save-failure-${width}.png` }); console.log('Synthetic save diagnostics', actions, await page.getByRole('alert').allTextContents()); throw error })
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
      assert.equal(await page.getByTestId('goal-tab-inputs').getAttribute('aria-selected'), 'true')
      assert.equal(await page.getByTestId('records').isVisible(), true)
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
  fs.writeFileSync(path.join(out, process.env.GOAL_RETURN_ONLY==='1'?'wrong-return-verification.json':process.env.GOAL_LEGACY_ONLY==='1'?'legacy-verification.json':'verification.json'), JSON.stringify({ scope: 'Actual React components, fixed synthetic records, mocked API; no shared DB grading or login acceptance', phase, baselineRef, verified, golden: null, portfolio: null, correction: 'Compact mobile goal summary; single-column listening; dedicated learning surfaces', reference: '../../goal-redesign/reference', baseline: '../before' }, null, 2))
} finally {
  await browser.close()
  server.close()
}
