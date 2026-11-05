// apps/web/src/components/csat/diagnosis/map/__tests__/managed-learning-map-selection.test.tsx
// Mount the actual map in Chromium. Only Link and analytics are doubled; no app server, Auth or DB.
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Browser, Page } from '@playwright/test'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..')
// A dependency-only checkout can be supplied without redirecting any application source imports.
const dependencyWeb = process.env.VFC_TEST_DEPENDENCY_WEB ?? web
const req = createRequire(path.join(dependencyWeb, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const viteRequire = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))
// esbuild belongs to Vite's dependency tree; describe only this fixture's used API.
type TransportBuild = {
  onResolve(options: { filter: RegExp }, callback: (args: { path: string }) => { path: string; namespace: string }): void
  onLoad(options: { filter: RegExp; namespace: string }, callback: (args: { path: string }) => { contents: string; loader: 'js'; resolveDir: string }): void
}
type FixtureBuildOptions = {
  stdin: { contents: string; loader: 'tsx'; resolveDir: string }
  outfile: string; write: false; bundle: true; format: 'iife'; jsx: 'automatic'
  nodePaths: string[]; alias: Record<string, string>; define: Record<string, string>; logLevel: 'silent'
  plugins: { name: string; setup(build: TransportBuild): void }[]
}
const esbuild = viteRequire('esbuild') as {
  build(options: FixtureBuildOptions): Promise<{ outputFiles: { path: string; text: string }[] }>
}
const entry = `
import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { ManagedLearningMap } from '@/components/csat/diagnosis/map/ManagedLearningMap'
const task=(id,name)=>({id,name,domain:'domain',interpretation:'recheck',learner:{meaning:name,action:'Read and compare',practice:'Compare the prepared examples',criterion:'Identify the relation'}})
const tasks=[task('first','First task'),task('second','Second task')]
const catalog={releaseId:'release-one',domains:[{id:'domain',name:'Reading'}],tasks,relations:[],materials:[],workspaces:[]}
const states={first:{label:'Not checked',next:{href:'/csat/item/M2706-19?map_task=first&map_av=7',label:'Open first practice'}},second:{label:'Not checked',next:{href:'/csat/item/M2706-20?map_task=second&map_av=7',label:'Open second practice'}}}
let props={catalog,states,initialTask:'first',...window.__initial}
const root=createRoot(document.getElementById('root'))
window.__update=patch=>{props={...props,...patch};root.render(h(ManagedLearningMap,props))}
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
      build.onResolve({ filter: /^(next\/link|@\/lib\/analytics\/client)$/ }, args => ({ path: args.path, namespace: 'transport' }))
      build.onLoad({ filter: /.*/, namespace: 'transport' }, args => ({
        contents: args.path === 'next/link'
          ? "import {createElement as h} from 'react';export default function Link({children,...props}){return h('a',props,children)}"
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
}
async function fresh(initial: Record<string, unknown> = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.route('**/*', route => route.request().isNavigationRequest()
    && route.request().url() === 'http://managed-map.test/csat/diagnosis?tab=map&map_task=first&map_av=7'
    ? route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' })
    : route.abort())
  await page.goto('http://managed-map.test/csat/diagnosis?tab=map&map_task=first&map_av=7')
  await page.evaluate(value => { (window as unknown as Harness).__initial = value }, initial)
  await page.addStyleTag({ content: css })
  await page.addScriptTag({ content: script })
  await page.locator('[data-testid="managed-learning-map"]').waitFor()
  return page
}
async function update(page: Page, patch: Record<string, unknown>) {
  await page.evaluate(async value => {
    ;(window as unknown as Harness).__update(value)
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }, patch)
}
const heading = (page: Page) => page.locator('#managed-task-title').textContent()

describe('managed map selection continuity', () => {
  it('follows a changed valid route restore in the same mounted instance', async () => {
    const page = await fresh()
    try {
      expect(await heading(page)).toBe('First task')
      await update(page, { initialTask: 'second' })
      expect(await heading(page)).toBe('Second task')
      expect(await page.getByRole('button', { name: /^Second task/ }).getAttribute('aria-pressed')).toBe('true')
      expect(await page.getByRole('link', { name: 'Open second practice' }).getAttribute('href')).toContain('map_task=second&map_av=7')
    } finally { await page.close() }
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
    } finally { await page.close() }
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
    } finally { await page.close() }
  })
  it('ignores an invalid restore while the manual choice remains available', async () => {
    const page = await fresh()
    try {
      await page.getByRole('button', { name: /^Second task/ }).click()
      await update(page, { initialTask: 'missing' })
      expect(await heading(page)).toBe('Second task')
    } finally { await page.close() }
  })
  it('handles empty catalogs and later restores a valid task without retaining a removed choice', async () => {
    const page = await fresh({ catalog: { releaseId: 'empty', domains: [], tasks: [], relations: [], materials: [], workspaces: [] }, initialTask: 'missing' })
    try {
      expect(await page.locator('#managed-task-title').count()).toBe(0)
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
    } finally { await page.close() }
  })
})
