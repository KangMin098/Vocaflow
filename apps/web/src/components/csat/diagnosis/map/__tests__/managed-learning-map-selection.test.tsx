// apps/web/src/components/csat/diagnosis/map/__tests__/managed-learning-map-selection.test.tsx
// Mount the actual map in Chromium. Only navigation transport and analytics are doubled; no app server, Auth or DB.
import { createRequire } from 'node:module'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Browser, Page } from '@playwright/test'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..')
// A dependency-only checkout can be supplied without redirecting any application source imports.
const dependencyWeb = process.env.VFC_TEST_DEPENDENCY_WEB ?? web
const req = createRequire(path.join(dependencyWeb, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const AxeBuilder = req('@axe-core/playwright').default as typeof import('@axe-core/playwright').default
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))
type MapTransportBuild = {
  onResolve(options: { filter: RegExp }, callback: (args: { path: string }) => { path: string; namespace: string }): void
  onLoad(options: { filter: RegExp; namespace: string }, callback: (args: { path: string }) => { contents: string; loader: 'js'; resolveDir: string }): void
}
type MapEsbuildApi = {
  build(options: Record<string, unknown> & { plugins: Array<{ name: string; setup(build: MapTransportBuild): void }> }): Promise<{ outputFiles: Array<{ path: string; text: string }> }>
}
const esbuild = viteRequire('esbuild') as MapEsbuildApi
const entry = `
import { createElement as h, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { ManagedLearningMap } from '@/components/csat/diagnosis/map/ManagedLearningMap'
import '../../packages/design-tokens/src/tokens.css'
import '../../packages/design-tokens/src/skins/csat-app.css'
const task=(id,name)=>({id,name,domain:'domain',interpretation:'recheck',learner:{meaning:name,action:'Read and compare',practice:'Compare the prepared examples',criterion:'Identify the relation'}})
const tasks=[task('first','First task'),task('second','Second task')]
const catalog={releaseId:'release-one',domains:[{id:'domain',name:'Reading'}],tasks,relations:[],materials:[],workspaces:[{id:'bundle',name:'Reading bundle',goal:'Compare the prepared tasks',core:['first','second']}]}
const states={first:{label:'Not checked',next:{href:'/csat/item/M2706-19?map_task=first&map_av=7',label:'Open first practice'}},second:{label:'Not checked',next:{href:'/csat/item/M2706-20?map_task=second&map_av=7',label:'Open second practice'}}}
let props={catalog,states,initialTask:'first',...window.__initial}
const root=createRoot(document.getElementById('root'))
let pending=null
function Scene(){if(pending)throw pending.promise;return h(ManagedLearningMap,props)}
const render=()=>root.render(h(Suspense,{fallback:h('p',null,'Refresh pending')},h(Scene)))
window.__refreshCalls=0
window.__refresh=()=>{window.__refreshCalls++;let resolve;const promise=new Promise(done=>{resolve=done});pending={promise,resolve};render()}
window.__finishRefresh=patch=>{props={...props,...patch};const previous=pending;pending=null;previous.resolve();render()}
window.__update=patch=>{props={...props,...patch};render()}
window.__catalog=catalog
window.__task=task
window.__update({})
`
let browser: Browser, script: string, css: string
beforeAll(async () => {
  const built = await esbuild.build({
    stdin: { contents: entry, loader: 'tsx', resolveDir: web }, outfile: 'managed-map-test.js', write: false,
    bundle: true, format: 'iife', jsx: 'automatic', nodePaths: [path.join(dependencyWeb, 'node_modules')],
    alias: { '@': path.join(web, 'src') }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent',
    plugins: [{ name: 'map-transport-only', setup(build) {
      build.onResolve({ filter: /^(next\/link|next\/navigation|@\/lib\/analytics\/client)$/ }, args => ({ path: args.path, namespace: 'transport' }))
      build.onLoad({ filter: /.*/, namespace: 'transport' }, args => ({
        contents: args.path === 'next/link'
          ? "import {createElement as h} from 'react';export default function Link({children,...props}){return h('a',props,children)}"
          : args.path === 'next/navigation' ? 'export function useRouter(){return {refresh:()=>window.__refresh()}}'
          : 'export function track(){}', loader: 'js', resolveDir: dependencyWeb,
      }))
    } }],
  })
  script = built.outputFiles!.find(file => file.path.endsWith('.js'))!.text
  css = built.outputFiles!.find(file => file.path.endsWith('.css'))!.text
  browser = await chromium.launch()
}, 60000)
afterAll(async () => { await browser?.close() })

type Harness = Window & {
  __initial: Record<string, unknown>
  __update: (patch: Record<string, unknown>) => void
  __catalog: { tasks: unknown[]; releaseId: string }
  __task: (id: string, name: string) => unknown
  __refreshCalls: number
  __finishRefresh: (patch: Record<string, unknown>) => void
}
const errors: string[] = [], unexpectedRequests: string[] = []
const fixtureUrl = 'http://managed-map.test/csat/diagnosis?tab=map&map_task=first&map_av=7&returnTo=%2Fcsat%3Ftab%3Dmap&context=return'
async function fresh(initial: Record<string, unknown> = {}, width = 1280) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => route.request().isNavigationRequest()
    && route.request().url() === fixtureUrl
    ? route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html lang="ko" data-skin="tines"><head><title>Managed map component fixture</title></head><body><main data-design-scope="csat"><div id="root"></div></main></body></html>' })
    : (unexpectedRequests.push(route.request().url()), route.abort()))
  await page.goto(fixtureUrl)
  await page.evaluate(value => { (window as unknown as Harness).__initial = value }, initial)
  await page.addStyleTag({ content: css })
  const globals = fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8')
  const font = fs.readFileSync(path.join(dependencyWeb, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64')
  await page.addStyleTag({ content: `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font})} :root{${globals.match(/--csat-fs-scale:[^;]+;/)![0]}${globals.match(/--csat-fs-min:[^;]+;/)![0]}--font-admin-sans:Inter}body{margin:0;background:var(--bg);color:var(--t1);font-family:Inter,system-ui,sans-serif}main{padding:24px 32px}*{box-sizing:border-box}` })
  await page.addScriptTag({ content: script })
  await page.locator('[data-testid="managed-learning-map"]').waitFor()
  return page
}
async function finishRefresh(page: Page, patch: Record<string, unknown>) {
  await page.evaluate(async value => {
    ;(window as unknown as Harness).__finishRefresh(value)
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }, patch)
}
async function capture(page: Page, name: string) {
  const output = process.env.VFC_MAP_EVIDENCE_DIR
  if (output) { fs.mkdirSync(output, { recursive: true }); await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true }) }
}
async function update(page: Page, patch: Record<string, unknown>) {
  await page.evaluate(async value => {
    ;(window as unknown as Harness).__update(value)
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }, patch)
}
const heading = (page: Page) => page.locator('#managed-task-title').textContent()

describe('managed map selection continuity', () => {
  it('offers a visible retry instead of treating failed reads as empty records', async () => {
    const page = await fresh({ states: {}, readError: true })
    try {
      const output = process.env.VFC_MAP_EVIDENCE_DIR
      if (output) { fs.mkdirSync(output, { recursive: true }); await page.screenshot({ path: path.join(output, 'read-error-before-or-after-1280.png'), fullPage: true }) }
      expect(await page.getByRole('status').textContent()).toContain('수행 기록을 불러오지 못했어요')
      expect(await page.getByRole('button', { name: '수행 기록 다시 불러오기', exact: true }).count()).toBe(1)
      expect(await page.locator('aside').textContent()).toContain('기록을 확인할 수 없어요')
      expect(await page.locator('[aria-label="영역별 학습 항목"]').textContent()).not.toContain('아직 확인하지 않았어요')
    } finally { await page.context().close() }
  })
  it.each([1280, 1440])('recovers records at %ipx while retaining selection, URL, query, details and keyboard focus', async width => {
    const page = await fresh({ readError: true }, width)
    try {
      await page.getByRole('button', { name: /^Second task/ }).click()
      await page.getByRole('textbox').fill('Second')
      await page.getByText('연습 방법·확인 범위', { exact: true }).click()
      const beforeUrl = page.url()
      const retry = page.getByRole('button', { name: '수행 기록 다시 불러오기', exact: true })
      expect(await page.locator('aside').textContent()).toContain('기록을 확인할 수 없어요')
      expect(await page.getByRole('link', { name: 'Open second practice' }).count()).toBe(0)
      const box = await retry.boundingBox()
      expect(box!.width).toBeGreaterThanOrEqual(44); expect(box!.height).toBeGreaterThanOrEqual(44)
      await retry.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab')
      expect(await retry.evaluate(element => element === document.activeElement)).toBe(true)
      expect(await retry.evaluate(element => getComputedStyle(element).outlineStyle)).not.toBe('none')
      expect(await new AxeBuilder({ page }).include('[data-testid="managed-learning-map"]').analyze().then(result => result.violations)).toEqual([])
      await capture(page, `error-focus-${width}`)
      await page.keyboard.press('Enter')
      await page.getByRole('status').filter({ has: page.locator('[aria-disabled="true"]') }).waitFor()
      const loading = page.getByRole('button', { name: '다시 불러오는 중…', exact: true })
      expect(await loading.evaluate(element => element === document.activeElement)).toBe(true)
      // Dispatch twice in the same turn, including a click while aria-disabled, to exercise the synchronous latch.
      await loading.evaluate(element => { (element as HTMLButtonElement).click(); (element as HTMLButtonElement).click() })
      expect(await page.evaluate(() => (window as unknown as Harness).__refreshCalls)).toBe(1)
      expect(await page.getByRole('status').getAttribute('aria-busy')).toBe('true')
      await capture(page, `loading-${width}`)
      await finishRefresh(page, { readError: false, states: { second: { label: 'Review due', next: { href: '/csat/item/M2706-20?map_task=second&map_av=7', label: 'Open second practice' } } } })
      expect(await heading(page)).toBe('Second task')
      expect(page.url()).toBe(beforeUrl)
      expect(new URL(page.url()).searchParams.get('returnTo')).toBe('/csat?tab=map')
      expect(new URL(page.url()).searchParams.get('context')).toBe('return')
      expect(await page.getByRole('textbox').inputValue()).toBe('Second')
      expect(await page.locator('details').first().getAttribute('open')).not.toBeNull()
      const selected = page.getByRole('button', { name: /^Second task/ })
      expect(await selected.evaluate(element => element === document.activeElement)).toBe(true)
      expect(await selected.textContent()).toContain('Review due')
      expect(await page.getByRole('link', { name: 'Open second practice' }).getAttribute('href')).toBe('/csat/item/M2706-20?map_task=second&map_av=7')
      expect(await page.getByRole('status').count()).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      const styles = await selected.evaluate(element => ({ color: getComputedStyle(element).color, token: getComputedStyle(document.documentElement).getPropertyValue('--csat-ink'), fontSize: getComputedStyle(element).fontSize }))
      expect(styles.token.trim()).not.toBe(''); expect(parseFloat(styles.fontSize)).toBeGreaterThanOrEqual(10)
      expect(await new AxeBuilder({ page }).include('[data-testid="managed-learning-map"]').analyze().then(result => result.violations)).toEqual([])
      await capture(page, `success-${width}`)
    } finally { await page.context().close() }
  })
  it.each([1280, 1440])('allows an explicit second retry at %ipx after continued failure, preserves the workspace view and distinguishes an empty successful read', async width => {
    const page = await fresh({ states: {}, readError: true }, width)
    try {
      await page.getByRole('button', { name: '학습 묶음', exact: true }).click()
      await page.getByRole('button', { name: 'Second task', exact: true }).click()
      const beforeUrl = page.url()
      await page.getByRole('button', { name: '수행 기록 다시 불러오기', exact: true }).click()
      await page.getByRole('button', { name: '다시 불러오는 중…', exact: true }).waitFor()
      await finishRefresh(page, { readError: true, states: {} })
      const retry = page.getByRole('button', { name: '수행 기록 다시 불러오기', exact: true })
      expect(await retry.evaluate(element => element === document.activeElement)).toBe(true)
      expect(await page.getByRole('button', { name: '학습 묶음', exact: true }).getAttribute('aria-pressed')).toBe('true')
      expect(await heading(page)).toBe('Second task'); expect(page.url()).toBe(beforeUrl)
      expect(await page.locator('aside').textContent()).toContain('기록을 확인할 수 없어요')
      await capture(page, `continued-failure-${width}`)
      await page.keyboard.press('Space')
      await page.getByRole('button', { name: '다시 불러오는 중…', exact: true }).waitFor()
      expect(await page.evaluate(() => (window as unknown as Harness).__refreshCalls)).toBe(2)
      await finishRefresh(page, { readError: false, states: {} })
      expect(await page.locator('aside').textContent()).toContain('아직 확인하지 않았어요')
      expect(await page.locator('aside').textContent()).not.toContain('기록을 확인할 수 없어요')
      expect(await page.getByRole('button', { name: 'Second task', exact: true }).evaluate(element => element === document.activeElement)).toBe(true)
      expect(page.url()).toBe(beforeUrl)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await capture(page, `empty-records-${width}`)
    } finally { await page.context().close() }
  })
  it('follows a changed valid route restore in the same mounted instance', async () => {
    const page = await fresh()
    try {
      expect(await heading(page)).toBe('First task')
      await update(page, { initialTask: 'second' })
      expect(await heading(page)).toBe('Second task')
      expect(await page.getByRole('button', { name: /^Second task/ }).getAttribute('aria-pressed')).toBe('true')
      expect(await page.getByRole('link', { name: 'Open second practice' }).getAttribute('href')).toContain('map_task=second&map_av=7')
    } finally { await page.context().close() }
  })
  it('falls back to an available task when a replacement catalog removes the selected task', async () => {
    const page = await fresh()
    try {
      await page.evaluate(async () => {
        const w = window as unknown as Harness
        w.__update({ catalog: { ...w.__catalog, releaseId: 'release-two', tasks: [w.__task('third', 'Third task')] } })
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      expect(await heading(page)).toBe('Third task')
    } finally { await page.context().close() }
  })
  it('keeps a valid manual choice, query, focus and return URL through unrelated props', async () => {
    const page = await fresh()
    try {
      await page.getByRole('button', { name: /^Second task/ }).focus()
      await page.keyboard.press('Enter')
      await page.getByRole('textbox').fill('Second')
      await page.evaluate(async () => {
        const w = window as unknown as Harness
        w.__update({ catalog: { ...w.__catalog, releaseId: 'release-two', tasks: [...w.__catalog.tasks] }, states: { second: { label: 'Review due', next: null } } })
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      expect(await heading(page)).toBe('Second task')
      expect(await page.getByRole('textbox').inputValue()).toBe('Second')
      expect(await page.getByRole('textbox').evaluate(element => element === document.activeElement)).toBe(true)
      expect(await page.getByRole('button', { name: /^Second task/ }).textContent()).toContain('Review due')
      const url = new URL(page.url())
      expect(url.searchParams.get('map_task')).toBe('second')
      expect(url.searchParams.get('map_av')).toBe('7')
    } finally { await page.context().close() }
  })
  it('ignores an invalid restore while the manual choice remains available', async () => {
    const page = await fresh()
    try {
      await page.getByRole('button', { name: /^Second task/ }).click()
      await update(page, { initialTask: 'missing' })
      expect(await heading(page)).toBe('Second task')
    } finally { await page.context().close() }
  })
  it.each([1280, 1440])('handles empty catalogs at %ipx and later restores a valid task without retaining a removed choice', async width => {
    const page = await fresh({ catalog: { releaseId: 'empty', domains: [], tasks: [], relations: [], materials: [], workspaces: [] }, initialTask: 'missing' }, width)
    try {
      expect(await page.locator('#managed-task-title').count()).toBe(0)
      await capture(page, `empty-catalog-${width}`)
      await page.evaluate(async () => {
        const w = window as unknown as Harness
        w.__update({ catalog: w.__catalog, initialTask: 'second' })
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      expect(await heading(page)).toBe('Second task')
      await update(page, { catalog: { releaseId: 'empty-again', domains: [], tasks: [], relations: [], materials: [], workspaces: [] } })
      expect(await page.locator('#managed-task-title').count()).toBe(0)
      await page.evaluate(async () => {
        const w = window as unknown as Harness
        w.__update({ catalog: { ...w.__catalog, tasks: [w.__task('third', 'Third task')] }, initialTask: 'missing' })
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      expect(await heading(page)).toBe('Third task')
    } finally { await page.context().close() }
  })
  it('keeps the component fixture offline and free of browser execution errors', () => {
    expect(unexpectedRequests).toEqual([])
    expect(errors).toEqual([])
  })
})
