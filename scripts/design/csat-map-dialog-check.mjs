// scripts/design/csat-map-dialog-check.mjs — isolated real UI; no account/DB acceptance claim.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { createRequire } from 'node:module'
const root = process.cwd(), require = createRequire(path.join(root, 'apps/web/package.json'))
const { build } = createRequire(require.resolve('vitest/package.json'))('esbuild')
const { chromium } = require('@playwright/test')
const out = process.env.CSAT_DIALOG_OUT || 'tmp/csat-map-dialog'
const spec = JSON.parse(fs.readFileSync('docs/design/refs/3b/access-map/spec.json', 'utf8')).modal
fs.mkdirSync(out, { recursive: true })
const built = await build({
  entryPoints: ['scripts/design/fixtures/csat-map-dialog.tsx'], bundle: true, write: false, outdir: 'tmp/csat-dialog-built',
  platform: 'browser', format: 'iife', jsx: 'automatic', tsconfig: 'apps/web/tsconfig.json', nodePaths: [path.join(root, 'apps/web/node_modules')],
  define: { 'process.env.NODE_ENV': '"development"' }, plugins: [{ name: 'isolate-data-and-navigation', setup(p) {
    p.onResolve({ filter: /^next\/(link|navigation)$/ }, a => ({ path: a.path, namespace: 'fixture' }))
    p.onResolve({ filter: /\/useCsatRecord$/ }, a => ({ path: a.path, namespace: 'fixture' }))
    p.onResolve({ filter: /^@\/lib\/(analytics\/client|csat\/map\/v4\/compose)$/ }, a => ({ path: a.path, namespace: 'fixture' }))
    p.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ loader: 'jsx', resolveDir: path.join(root, 'apps/web'), contents:
      a.path === 'next/link' ? 'import React from "react";export default function Link({children,onClick,...props}){return <a {...props} onClick={e=>{e.preventDefault();onClick?.(e)}}>{children}</a>}' :
      a.path === 'next/navigation' ? 'export function useRouter(){return {refresh(){},push(){},replace(){}}}' :
      a.path.endsWith('/useCsatRecord') ? 'export function useCsatRecord(){return {record:{completed:[],predictions:[],queue:[],active:null,views:[],sessions:[]},synced:false,dueBefore:0,now:1792594800000}}' :
      a.path.includes('analytics') ? 'export function track(){}' : 'export function composeV4(){return globalThis.fixtureView} export function confirmLinksOf(){return {}} export function savedTransferOf(){return {}}' }))
  } }],
})
const css = fs.readFileSync('apps/web/.next-dev/static/css/app/layout.css', 'utf8') + '\n' + fs.readFileSync('packages/design-tokens/src/skins/csat-reference.css', 'utf8') + '\n' + fs.readFileSync('packages/design-tokens/src/skins/csat-app.css', 'utf8') + '\n' + built.outputFiles.find(f => f.path.endsWith('.css')).text
const js = built.outputFiles.find(f => f.path.endsWith('.js')).text
const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', req.url === '/app.js' ? 'application/javascript' : req.url === '/app.css' ? 'text/css' : 'text/html; charset=utf-8')
  res.end(req.url === '/app.js' ? js : req.url === '/app.css' ? css : '<!doctype html><html lang="ko" data-skin="tines"><meta charset="utf-8"><link rel="stylesheet" href="/app.css"><title>CSAT synthetic UI regression</title><body><div id="root"></div><script src="/app.js"></script></body></html>')
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), results = [], forbidden = []
try {
  for (const width of process.env.CSAT_ENTRY_ONLY || process.env.CSAT_RAIL_ONLY ? [] : [1440, 1280]) for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' })
    await context.route('**/*', route => {
      const req = route.request(), url = new URL(req.url())
      if (req.method() !== 'GET' || url.origin !== base) { forbidden.push(req.method() + ' ' + url.pathname); return route.abort() }
      if (url.pathname === '/api/csat/item-finder') return route.fulfill({ json: { ok: true, catalog: {
        items: [{ id: '2026#20', exam_id: '2026', no: 20, type_id: 'main', points: 2, lecture: false, sec: 0, map: true }],
        exams: [{ id: '2026', label: '합성 검증 회차', kind: 'suneung', year: 2026, month: null, grade: null, items: 1 }],
        types: [{ id: 'main', name: '글의 핵심', status: 'active', items: 1 }],
      } } })
      if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { status: 'installed', rows: [], sources: 0 } })
      return route.continue()
    })
    await context.addInitScript(t => { localStorage.setItem('csat-rail', 'open'); addEventListener('DOMContentLoaded', () => document.documentElement.dataset.theme = t) }, theme)
    const page = await context.newPage(), errors = []
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => { errors.push(e.message); console.error('UI_ERROR', e.stack) })
    await page.goto(base, { waitUntil: 'networkidle' })
    const node = page.locator('[data-node="r.central_meaning"]')
    await node.waitFor()
    const reference = JSON.parse(fs.readFileSync('docs/design/refs/3b/colors-measured.json', 'utf8'))
    const colors = await page.evaluate(expected => Object.entries(expected).map(([name, value]) => {
      const probe = document.createElement('span'), property = name.startsWith('--elevation-') ? 'boxShadow' : 'color'
      probe.style[property] = `var(--csat-ref-${name.slice(2)})`;document.body.append(probe)
      const computed = getComputedStyle(probe)[property];probe.remove()
      return { name, actual: computed, expected: value.computed }
    }), reference.themes.light)
    assert.ok(colors.every(row => row.actual === row.expected), 'All measured 3B token colors/shadows must match; CSAT keeps its light workspace in both app themes')
    results.push({ width, theme, referenceColors: colors, source: reference.asset, scope: 'public app CSS equality, not authenticated reference UI acceptance' })
    if (process.env.CSAT_POPUP_COLORS_ONLY) {
      for (const popup of ['finder','record','record-detail','step','goal','paper']) {
        const popupPage=await context.newPage();await popupPage.goto(base,{waitUntil:'networkidle'})
        await popupPage.getByTestId(`fixture-${popup}`).click()
        if(popup==='paper')await popupPage.getByTestId('paper-reader-open').click()
        const dialog=popupPage.getByRole('dialog');await dialog.waitFor()
        const frame=popup.startsWith('record')?dialog.locator(':scope > div').first():dialog
        const paint=await frame.evaluate(el=>{const s=getComputedStyle(el);return{background:s.backgroundColor,color:s.color,shadow:s.boxShadow}})
        assert.equal(paint.background,reference.themes.light['--surface-primary'].computed,popup+' background')
        assert.equal(paint.color,reference.themes.light['--text-primary'].computed,popup+' text')
        assert.equal(paint.shadow,reference.themes.light['--elevation-low'].computed,popup+' shadow')
        results.push({popup,width,theme,paint,scope:'computed actual component paint versus public 3B stylesheet'})
        console.log(`PASS popup paint ${popup} ${width} ${theme}`)
        await popupPage.close()
      }
      await context.close();continue
    }
    const dimensions = await page.getByTestId('umap-node').evaluateAll(nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return { w: r.width, h: r.height } }))
    assert.ok(dimensions.every(r => r.w <= 206 && r.h === 46 && r.w >= 44), 'Every core TASK uses compact accessible cards')
    const stableContext = [await page.getByTestId('unified-map').getAttribute('data-selected'), page.url()]
    const previewTarget = page.locator('[data-node="r.relation"]')
    const targetBox = await previewTarget.boundingBox()
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y - 5)
    await page.waitForFunction(() => document.querySelector('[data-testid="umap-canvas"]').dataset.preview === 'r.relation')
    const previewLines = await page.locator('path[data-active="true"]').evaluateAll(paths => paths.map(path => [path.dataset.from, path.dataset.to]))
    assert.ok(previewLines.length > 0 && previewLines.every(pair => pair.includes('r.relation')), 'Near a TASK previews only its connections')
    const lineVisibility = await page.locator('path[data-active="true"]').evaluateAll(paths => {
      const luminance = color => {
        const canvas = document.createElement('canvas');canvas.width = canvas.height = 1
        const ctx = canvas.getContext('2d');ctx.fillStyle = color;ctx.fillRect(0, 0, 1, 1)
        const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
        return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722
      }
      const background = luminance(getComputedStyle(document.querySelector('[data-testid="umap-canvas"]')).backgroundColor)
      return paths.map(path => {
        const style = getComputedStyle(path), stroke = luminance(style.stroke)
        return { width: parseFloat(style.strokeWidth), opacity: Number(style.opacity), contrast: (Math.max(background, stroke) + .05) / (Math.min(background, stroke) + .05) }
      })
    })
    assert.ok(lineVisibility.every(line => line.width >= 2.5 && line.opacity === 1 && line.contrast >= 4.5), 'Preview connections must be thick, opaque and high contrast')
    const backgroundLines = await page.locator('path[data-active="false"]').evaluateAll(paths => paths.map(path => Number(getComputedStyle(path).opacity)))
    assert.ok(backgroundLines.every(opacity => opacity >= .35), 'Other connections stay visible while previewing')
    const crossedCards = await page.locator('path[data-active="true"]').evaluateAll(paths => {
      const cards = [...document.querySelectorAll('[data-node]')].map(node => ({ id: node.dataset.node, box: node.getBoundingClientRect() }))
      const crossed = []
      for (const path of paths) {
        const matrix = path.getScreenCTM(), length = path.getTotalLength()
        for (let at = 3; at < length - 3; at += 3) {
          const point = path.getPointAtLength(at).matrixTransform(matrix)
          const blocked = cards.find(card => card.id !== path.dataset.from && card.id !== path.dataset.to && point.x > card.box.left && point.x < card.box.right && point.y > card.box.top && point.y < card.box.bottom)
          if (blocked) { crossed.push(blocked.id); break }
        }
      }
      return crossed
    })
    assert.deepEqual(crossedCards, [], 'Connections never disappear behind unrelated TASK cards')
    assert.deepEqual([await page.getByTestId('unified-map').getAttribute('data-selected'), page.url()], stableContext, 'Preview never changes selection or URL')
    assert.equal(await page.getByRole('dialog').count(), 0)
    await page.screenshot({ path: `${out}/task-near-${width}-${theme}.png`, fullPage: true })
    await page.mouse.move(10, 10)
    await page.waitForFunction(() => document.querySelector('[data-testid="umap-canvas"]').dataset.preview === '')
    const keyboardTarget = page.locator('[data-node="s.chunk_boundary"]')
    await keyboardTarget.focus()
    await page.waitForFunction(() => document.querySelector('[data-testid="umap-canvas"]').dataset.preview === 's.chunk_boundary')
    assert.ok(await page.locator('path[data-active="true"]').count() > 0, 'Keyboard focus also previews connections')
    await page.getByTestId('umap-search').focus()
    await page.waitForFunction(() => document.querySelector('[data-testid="umap-canvas"]').dataset.preview === '')
    results.push({ compactTasks: true, width, theme, height: 46, maxWidth: Math.max(...dimensions.map(r => r.w)), nearPreview: true, keyboardPreview: true, selectionPreserved: true })
    assert.equal(await page.getByRole('dialog').count(), 0)
    assert.equal(await page.getByTestId('ws-list').getAttribute('data-view'), 'list')
    await page.screenshot({ path: `${out}/map-list-${width}-${theme}.png`, fullPage: true })
    await node.click()
    let dialog = page.getByRole('dialog')
    await dialog.waitFor()
    assert.equal(await dialog.count(), 1)
    const hiddenCriterion = dialog.locator('details').filter({ hasText: '무엇을 확인하나요?' }).first()
    assert.equal(await hiddenCriterion.getAttribute('open'), null, 'Detailed criterion starts folded')
    await hiddenCriterion.locator('summary').click()
    assert.equal(await hiddenCriterion.locator('p').isVisible(), true)
    await hiddenCriterion.locator('summary').click()
    assert.equal(await page.getByTestId('task-pop').count(), 0)
    assert.equal(await page.getByTestId('ins-drawer').count(), 0)
    await dialog.evaluate(el => el.dataset.fixturePersistent = 'same-dialog')
    await page.screenshot({ path: `${out}/task-overview-${width}-${theme}.png` })
    await page.getByTestId('detail-tab-evidence').click()
    await page.getByTestId('task-inspector').waitFor()
    assert.equal(await dialog.count(), 1)
    assert.equal(await dialog.getAttribute('data-fixture-persistent'), 'same-dialog')
    await page.screenshot({ path: `${out}/task-evidence-${width}-${theme}.png` })
    const legacy = page.getByTestId('inspector-evidence-detail')
    if (await legacy.count()) {
      const ancestors = dialog.locator('details').filter({ has: legacy })
      for (let i = 0; i < await ancestors.count(); i++) {
        if (await ancestors.nth(i).getAttribute('open') === null) await ancestors.nth(i).locator(':scope > summary').click()
      }
      await legacy.click()
      await page.locator('[data-step-sheet]').waitFor()
      assert.equal(await dialog.count(), 1, 'Legacy evidence stays embedded in the same dialog')
      assert.equal(await page.locator('[data-step-sheet]').getAttribute('role'), 'region')
      await page.getByRole('button', { name: '기출 근거 접기', exact: true }).click()
    }
    await page.getByTestId('ws-tab-plan').click()
    await page.getByTestId('plan-section').waitFor()
    assert.equal(await page.locator('#learning-detail-panel').evaluate(el => el.parentElement.scrollTop), 0, 'A new tab starts at its heading')
    const planExplanation = page.getByTestId('plan-section').locator('details').filter({ hasText: '학습 목표 · 판단 기준' }).first()
    assert.equal(await planExplanation.getAttribute('open'), null)
    await planExplanation.locator('summary').click()
    assert.equal(await planExplanation.locator('p').first().isVisible(), true)
    await planExplanation.locator('summary').click()
    await page.getByTestId('plan-qty').first().waitFor()
    assert.equal(await dialog.count(), 1)
    assert.equal(await dialog.getAttribute('data-fixture-persistent'), 'same-dialog')
    await page.screenshot({ path: `${out}/plan-${width}-${theme}.png` })
    await page.getByTestId('ws-tab-overview').click()
    await page.getByTestId('detail-workspace-link').first().click()
    await page.getByTestId('ws-modal').waitFor()
    assert.equal(await dialog.count(), 1)
    assert.equal(await dialog.getAttribute('data-fixture-persistent'), 'same-dialog')
    await page.screenshot({ path: `${out}/workspace-${width}-${theme}.png` })
    assert.equal(await dialog.locator('ol > li svg').count() >= 4, true, 'Stages have distinct icons')
    // Arrow keys change tabs within the same dialog. Tab remains trapped; Escape restores the node.
    await page.getByTestId('ws-tab-overview').focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.getByTestId('detail-tab-evidence').getAttribute('aria-selected'), 'true')
    await dialog.locator('a[href],button:not([disabled]),input,select,textarea,[tabindex="0"]').last().focus()
    await page.keyboard.press('Tab')
    assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true)
    await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' })
    assert.equal(await node.evaluate(el => document.activeElement === el), true)
    assert.equal(await page.locator('body').evaluate(el => el.style.overflow), '')
    // Workspaces stay in the list; selecting a row opens the same detail surface.
    assert.equal(await page.getByRole('group', { name: 'Workspace 표시 방식' }).count(), 0)
    assert.equal(await page.getByTestId('ws-list').getAttribute('data-view'), 'list')
    await page.screenshot({ path: `${out}/workspace-list-${width}-${theme}.png`, fullPage: true })
    const trigger = page.getByTestId('ws-select').first()
    await trigger.click(); await page.getByTestId('ws-modal').waitFor()
    assert.equal(await dialog.count(), 1)
    await dialog.locator('..').click({ position: { x: 2, y: 2 } })
    await dialog.waitFor({ state: 'detached' })
    assert.equal(await trigger.evaluate(el => document.activeElement === el), true)
    const hold = page.locator('[data-testid="umap-node"][data-hold="true"]').first()
    await hold.click(); await dialog.waitFor()
    assert.equal(await dialog.count(), 1)
    assert.equal(await page.getByTestId('ws-tab-plan').isDisabled(), true)
    await page.getByTestId('detail-tab-evidence').click()
    await page.getByTestId('task-inspector').waitFor()
    await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' })
    assert.equal(await hold.evaluate(el => document.activeElement === el), true)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.equal(overflow, 0)
    assert.deepEqual(errors, [])
    results.push({ width, theme, dialogs: 1, sameDialogAcrossTabs: true, focusRestored: true, overflow, errors })
    const paperPage = await context.newPage()
    await paperPage.goto(base, { waitUntil: 'networkidle' });await paperPage.getByTestId('fixture-paper').click()
    await paperPage.getByTestId('paper-reader-open').click()
    const paperDialog = paperPage.getByRole('dialog');await paperDialog.waitFor()
    const paperColors = await paperDialog.evaluate(el => {
      const reference = document.createElement('span');reference.style.color='var(--csat-ref-surface-primary)';document.body.append(reference)
      const expected=getComputedStyle(reference).color;reference.remove()
      return { background:getComputedStyle(el).backgroundColor, expected }
    })
    assert.equal(paperColors.background,paperColors.expected)
    await paperPage.getByRole('button',{name:'원문 확대',exact:true}).click()
    assert.equal(await paperPage.getByTestId('paper-reader-frame').evaluate(el=>el.style.width),'125%')
    await paperPage.screenshot({path:`${out}/paper-${width}-${theme}.png`})
    await paperPage.keyboard.press('Escape');await paperDialog.waitFor({state:'detached'})
    assert.equal(await paperPage.getByTestId('paper-reader-open').evaluate(el=>el===document.activeElement),true)
    results.push({width,theme,popup:'paper',colors:paperColors,scope:'actual reader component, synthetic image; not actual PDF retrieval'})
    await paperPage.close()
    for (const popup of ['finder', 'record', 'record-detail', 'step', 'goal']) {
      const popupPage = await context.newPage(), popupErrors = []
      popupPage.on('pageerror', e => popupErrors.push(e.message))
      await popupPage.goto(base, { waitUntil: 'networkidle' })
      await popupPage.getByTestId(`fixture-${popup}`).click()
      const popupDialog = popupPage.getByRole('dialog')
      await popupDialog.waitFor()
      const frame = popup.startsWith('record') ? popupDialog.locator(':scope > div').first() : popupDialog
      const measure = async () => frame.evaluate(el => {
        const rect = el.getBoundingClientRect(), head = el.firstElementChild.getBoundingClientRect(), foot = el.lastElementChild.getBoundingClientRect()
        return { box: [rect.width, rect.height], head: head.height, foot: foot.height, overflow: el.scrollWidth - el.clientWidth }
      })
      const dimensions = await measure()
      assert.deepEqual(dimensions, { box: [spec.w, spec.h], head: spec.headH, foot: spec.footH, overflow: 0 }, popup)
      if (popup === 'finder') {
        await popupPage.locator('[data-exam="2026"]').click()
        await popupPage.locator('[data-item="2026#20"]').click()
        await popupPage.getByTestId('item-finder-summary').getByText(/20번 · 글의 핵심/).waitFor()
        await popupPage.getByTestId('item-finder-extra').click()
        assert.equal(await popupPage.getByTestId('item-finder-extra-panel').isVisible(), true)
      }
      if (popup === 'record') {
        await popupPage.locator('select').last().selectOption('synthetic-exam')
        await popupPage.getByRole('button', { name: '답안', exact: true }).click()
      }
      if (popup === 'record-detail') await popupPage.getByRole('button', { name: '답안', exact: true }).click()
      if (popup === 'goal') {
        await popupPage.getByTestId('goal-more').locator('summary').click()
        assert.equal(await popupPage.getByTestId('goal-exam').isVisible(), true)
        await popupPage.keyboard.press('Escape')
        await popupDialog.waitFor({ state: 'detached' })
        assert.equal(await popupPage.getByTestId('fixture-goal').evaluate(el => el === document.activeElement), true)
        await popupPage.getByTestId('fixture-goal').click()
      }
      await popupPage.screenshot({ path: `${out}/${popup}-${width}-${theme}.png` })
      await popupPage.setViewportSize({ width, height: 720 })
      const short = await measure()
      assert.deepEqual(short.box, [spec.w, 656], 'Short PC viewport clamps height')
      assert.equal(short.head, spec.headH); assert.equal(short.foot, spec.footH)
      assert.equal(short.overflow, 0)
      await popupPage.screenshot({ path: `${out}/${popup}-${width}-${theme}-short.png` })
      assert.deepEqual(popupErrors, [])
      results.push({ popup, width, theme, dimensions, shortViewport: short, errors: popupErrors })
      await popupPage.close()
    }
    const homePage = await context.newPage(), homeErrors = []
    homePage.on('pageerror', e => homeErrors.push(e.message))
    await homePage.goto(base + '/?home', { waitUntil: 'networkidle' })
    const flow = homePage.getByRole('list', { name: '첫 학습 순서' })
    await flow.waitFor()
    assert.equal(await flow.getByRole('listitem').count(), 3)
    assert.equal(await flow.locator('svg').count(), 5)
    assert.equal(await homePage.getByTestId('home-banner-art').isVisible(), true)
    assert.equal(await homePage.getByTestId('home-tab-workspace').getAttribute('aria-selected'), 'true')
    assert.equal(await homePage.locator('#umap-h').isVisible(), false, 'First entry shows only the workspace surface')
    assert.equal(await homePage.getByTestId('csat-rail').getByTestId('home-mine').isVisible(), true)
    assert.equal(await homePage.getByTestId('csat-rail').getByTestId('home-finder-open').isVisible(), true)
    assert.ok(await homePage.getByTestId('home-mine').getByRole('link').first().evaluate(el => el.getBoundingClientRect().height) >= 44)
    await homePage.screenshot({ path: `${out}/home-${width}-${theme}.png`, fullPage: true })
    const homeWorkspace = homePage.getByTestId('ws-select').first()
    await homeWorkspace.click()
    assert.equal(await homePage.getByRole('dialog').count(), 1)
    await homePage.keyboard.press('Escape')
    await homePage.getByRole('dialog').waitFor({ state: 'detached' })
    assert.equal(await homeWorkspace.evaluate(el => el === document.activeElement), true)
    assert.equal(await homePage.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
    await homePage.screenshot({ path: `${out}/home-selected-${width}-${theme}.png`, fullPage: true })
    await homePage.getByTestId('home-tab-map').click()
    assert.equal(await homePage.locator('#umap-h').isVisible(), true)
    assert.equal(await homePage.getByTestId('home-workspace-panel').isVisible(), false)
    await homePage.getByTestId('home-tab-map').focus()
    await homePage.keyboard.press('ArrowLeft')
    assert.equal(await homePage.getByTestId('home-tab-workspace').getAttribute('aria-selected'), 'true')
    const homeMapLink = homePage.getByRole('button', { name: /지도에서 관련 TASK 보기/ }).first()
    await homeMapLink.click()
    assert.equal(await homePage.getByTestId('home-tab-map').getAttribute('aria-selected'), 'true')
    await homePage.locator('[data-node="r.central_meaning"]').waitFor({ state: 'visible' })
    await homePage.screenshot({ path: `${out}/home-map-${width}-${theme}.png`, fullPage: true })
    await homePage.getByTestId('home-tab-workspace').click()
    await homePage.goto(base + '/?home&resume', { waitUntil: 'networkidle' })
    assert.equal(await homePage.getByTestId('home-tab-map').getAttribute('aria-selected'), 'true', 'Learning return reveals the map immediately')
    assert.equal(await homePage.locator('#umap-h').isVisible(), true)
    assert.deepEqual(homeErrors, [])
    results.push({ home: true, width, theme, visualSteps: 3, workspaceFirst: true, mapInitiallyHidden: true, keyboardTabs: true, banner: true, errors: homeErrors })
    await homePage.close()
    await context.close()
    console.log(`PASS ${width} ${theme}: single dialog, tabs, workspace links, keyboard, workspace list`)
  }
  for (const width of [1440, 1280]) for (const theme of ['light', 'dark']) {
    const railContext = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' })
    await railContext.route('**/*', route => {
      const request = route.request(), url = new URL(request.url())
      if (request.method() !== 'GET' || url.origin !== base) { forbidden.push(request.method() + ' ' + url.pathname); return route.abort() }
      if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { ok: true, catalog: { items: [], exams: [], types: [] } } })
      return route.continue()
    })
    await railContext.addInitScript(t => addEventListener('DOMContentLoaded', () => document.documentElement.dataset.theme = t), theme)
    const railPage = await railContext.newPage(), railErrors = []
    railPage.on('pageerror', error => railErrors.push(error.message))
    let menu = null
    for (const [place, activeHref] of [['home', '/csat'], ['browse', '/csat/browse'], ['record', '/csat/record'], ['diagnosis', '/csat/diagnosis']]) {
      await railPage.goto(base + '/?rail=' + place, { waitUntil: 'networkidle' })
      const rail = railPage.getByTestId('csat-rail')
      if (place === 'browse') {
        assert.equal(await rail.getAttribute('data-collapsed'), 'true', 'Collapse choice survives a page change')
        assert.equal((await rail.boundingBox()).width, 64)
        await railPage.getByTestId('rail-toggle').click()
        await railPage.waitForFunction(() => document.querySelector('[data-testid="csat-rail"]').dataset.collapsed === 'false')
      }
      const signature = await rail.getByRole('link').evaluateAll(links => links.map(link => [link.getAttribute('href'), link.textContent.replace(/\s+/g, ' ').trim()]))
      if (menu === null) menu = signature
      else assert.deepEqual(signature, menu, 'Same menu items/order on ' + place)
      assert.equal((await rail.boundingBox()).width, 248, 'Shared sidebar width on ' + place)
      assert.equal(await rail.locator('[aria-current="page"]').count(), 1)
      assert.equal(await rail.locator('[aria-current="page"]').getAttribute('href'), activeHref)
      await railPage.getByTestId('home-finder-open').click()
      await railPage.getByRole('dialog').waitFor()
      await railPage.keyboard.press('Escape')
      await railPage.getByRole('dialog').waitFor({ state: 'detached' })
      assert.equal(await railPage.getByTestId('home-finder-open').evaluate(el => document.activeElement === el), true)
      await railPage.screenshot({ path: `${out}/rail-${place}-${width}-${theme}.png` })
      if (place === 'home') {
        await railPage.getByTestId('rail-toggle').click()
        await railPage.waitForFunction(() => document.querySelector('[data-testid="csat-rail"]').dataset.collapsed === 'true' && localStorage.getItem('csat-rail') === 'closed')
      }
    }
    assert.deepEqual(railErrors, [])
    results.push({ sharedMenu: true, width, theme, pages: 4, railWidth: 248, collapsedWidth: 64, finderFocusRestored: true, errors: railErrors })
    await railContext.close()
  }
  const geometryPage = await browser.newPage({ viewport: { width: 2094, height: 950 } })
  await geometryPage.route('**/api/**', r => r.fulfill({ json: { status: 'installed', rows: [], sources: 0 } }))
  await geometryPage.goto(base + '/?full', { waitUntil: 'networkidle' })
  const geometry = await geometryPage.evaluate(() => {
    const node = document.querySelector('[data-testid="umap-node"]').getBoundingClientRect()
    const cols = [...document.querySelectorAll('section[data-domain]')].map(el => el.getBoundingClientRect().x)
    return { node: [node.width, node.height], pitch: cols[1] - cols[0] }
  })
  assert.deepEqual(geometry, { node: [206, 46], pitch: 272 })
  await geometryPage.locator('[data-node="r.central_meaning"]').click()
  await geometryPage.getByRole('dialog').waitFor()
  const modal = await geometryPage.getByRole('dialog').evaluate(el => { const r = el.getBoundingClientRect(); return [r.width, r.height] })
  assert.deepEqual(modal, [spec.w, spec.h])
  results.push({ fullMap: geometry, detailDialog: modal })
  await geometryPage.close()
  const restoredPage = await browser.newPage({ viewport: { width: 1918, height: 982 }, reducedMotion: 'reduce' })
  await restoredPage.route('**/api/**', r => r.fulfill({ json: { status: 'installed', rows: [], sources: 0 } }))
  for (const [task, ws, previewTask] of [['r.relation', 'ws.cohesion', 's.chunk_boundary'], ['s.chunk_boundary', 'ws.sentence-core', 'r.relation']]) {
    await restoredPage.goto(base + '/?map_task=' + task + '&ws=' + ws, { waitUntil: 'networkidle' })
    const selected = restoredPage.getByTestId('unified-map')
    assert.equal(await selected.getAttribute('data-selected'), task)
    const beforeUrl = restoredPage.url()
    const selectedLines = await restoredPage.locator('path[data-active="true"]').evaluateAll(paths => paths.map(path => path.getAttribute('d')))
    const box = await restoredPage.locator(`[data-node="${previewTask}"]`).boundingBox()
    await restoredPage.mouse.move(box.x + box.width / 2, box.y - 5)
    await restoredPage.waitForFunction(t => document.querySelector('[data-testid="umap-canvas"]').dataset.preview === t, previewTask)
    assert.equal(await selected.getAttribute('data-selected'), task)
    assert.equal(restoredPage.url(), beforeUrl)
    await restoredPage.screenshot({ path: `${out}/task-restored-${task}.png` })
    await restoredPage.mouse.move(10, 10)
    await restoredPage.waitForFunction(() => document.querySelector('[data-testid="umap-canvas"]').dataset.preview === '')
    assert.deepEqual(await restoredPage.locator('path[data-active="true"]').evaluateAll(paths => paths.map(path => path.getAttribute('d'))), selectedLines, 'Leaving preview restores the selected TASK connections')
    assert.equal(await restoredPage.getByRole('dialog').count(), 0)
    const coreBox = await restoredPage.locator(`[data-node="${task}"]`).boundingBox()
    assert.deepEqual([coreBox.width, coreBox.height], [206, 46])
    results.push({ restoredTask: task, coreCard: [coreBox.width, coreBox.height], hoverLeavesSelectionIntact: true })
  }
  await restoredPage.close()
  const entryPage = await browser.newPage({ viewport: { width: 1918, height: 982 } })
  await entryPage.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() !== 'GET' || url.origin !== base) { forbidden.push(request.method() + ' ' + url.pathname); return route.abort() }
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { status: 'installed', rows: [], sources: 0 } })
    return route.continue()
  })
  await entryPage.goto(base + '/?home', { waitUntil: 'networkidle' })
  assert.equal(await entryPage.getByTestId('csat-rail').getAttribute('data-collapsed'), 'false', 'First device opens the full home rail')
  assert.equal(await entryPage.getByTestId('home-tab-workspace').getAttribute('aria-selected'), 'true')
  assert.equal(await entryPage.locator('#umap-h').isVisible(), false)
  assert.equal(await entryPage.getByTestId('home-banner-art').isVisible(), true)
  await entryPage.screenshot({ path: `${out}/home-first-entry-1918.png`, fullPage: true })
  results.push({ firstDevice: true, width: 1918, height: 982, workspaceDefault: true, expandedRail: true })
  await entryPage.close()
  const boundary = await browser.newPage({ viewport: { width: 899, height: 900 } })
  await boundary.route('**/*', route => {
    const request=route.request(),url=new URL(request.url())
    if(request.method()!=='GET'||url.origin!==base){forbidden.push(request.method()+' '+url.pathname);return route.abort()}
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{status:'installed',rows:[],sources:0}})
    return route.continue()
  })
  await boundary.goto(base,{waitUntil:'networkidle'})
  const boundaryState=()=>boundary.evaluate(()=>{
    const s=getComputedStyle(document.documentElement)
    return{reference:s.getPropertyValue('--csat-ref-text-primary').trim(),memory:Object.fromEntries(['stable','shaky','risk','new'].map(k=>[k,s.getPropertyValue('--memory-'+k).trim()]))}
  })
  const small=await boundaryState();assert.equal(small.reference,'')
  await boundary.setViewportSize({width:900,height:900})
  const pc=await boundaryState();assert.notEqual(pc.reference,'');assert.deepEqual(pc.memory,small.memory)
  await boundary.evaluate(()=>document.querySelector('[data-design-scope="csat"]').removeAttribute('data-design-scope'))
  const outside=await boundaryState();assert.equal(outside.reference,'');assert.deepEqual(outside.memory,small.memory)
  results.push({boundary:'PC 900px, CSAT marker, memory semantics',small,pc,outside})
  await boundary.close()
  assert.deepEqual(forbidden, [], 'No account, DB or mutation requests')
  console.table(results.filter(r => r.compactTasks || r.restoredTask).map(r => ({ 화면: r.restoredTask || `${r.width} ${r.theme}`, '참조 높이(px)': 46, '구현 높이(px)': r.height || r.coreCard[1], '최대 폭(px)': r.maxWidth || r.coreCard[0], '근접/포커스': 'PASS' })))
  console.table(results.filter(r => r.dimensions && r.width === 1440 && r.theme === 'light').map(r => ({ 팝업: r.popup, '참조(px)': `${spec.w}×${spec.h} / ${spec.headH} / ${spec.footH}`, '구현(px)': `${r.dimensions.box.join('×')} / ${r.dimensions.head} / ${r.dimensions.foot}` })))
} finally { await browser.close(); server.close(); fs.writeFileSync(`${out}/result.json`, JSON.stringify({ results, forbidden }, null, 2)) }
