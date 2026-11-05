// apps/web/src/components/csat/diagnosis/map/__tests__/managed-study-plan-account.test.tsx
// Actual component and auth guard in Chromium; synthetic session source and in-memory API only.
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Browser, Page } from '@playwright/test'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..')
const dependencyWeb = process.env.VFC_TEST_DEPENDENCY_WEB ?? web
const req = createRequire(path.join(dependencyWeb, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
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
const esbuild = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))('esbuild') as {
  build(options: FixtureBuildOptions): Promise<{ outputFiles: { path: string; text: string }[] }>
}
const entry = `
import {createElement as h,StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import {ManagedStudyPlan} from '@/components/csat/diagnosis/map/ManagedStudyPlan'
import {StoryAuthSourceContext} from '@/components/library/story/use-story-auth-guard'
const baselines=[],listeners=new Set(),requests=[]
const source={subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)},currentUserId:()=>new Promise(resolve=>baselines.push(resolve))}
const plan=(owner,workspaceId='first',version=1)=>({workspaceId,releaseId:'release',version,title:owner+' private '+workspaceId,goal:owner+' private goal',createdAt:'2026-11-04',materials:[{id:'saved',title:owner+' saved material',href:'/synthetic/'+owner,role:'practice'}],history:[{version,releaseId:'release',createdAt:'2026-11-04'}]})
const data=owner=>({installed:true,plans:[plan(owner),plan(owner,'second',3)]})
const catalog={releaseId:'release',domains:[],tasks:[],relations:[],materials:[{id:'material',title:'Prepared practice',role:'practice',href:'/synthetic/prepared'}],workspaces:['first','second'].map(id=>({id,name:id,materialIds:['material']}))}
let props={initial:data('A'),catalog,viewerId:'A',initialWorkspace:'first'}
const root=createRoot(document.getElementById('root'))
window.fetch=(url,init)=>new Promise(resolve=>requests.push({method:init?.method??'GET',body:init?.body?JSON.parse(init.body):null,resolve}))
window.__requests=requests
window.__baseline=owner=>{if(!baselines.length)throw Error('NO_BASELINE');baselines.splice(0).forEach(resolve=>resolve(owner))}
window.__event=owner=>listeners.forEach(fn=>fn({event:owner===null?'SIGNED_OUT':'SIGNED_IN',userId:owner}))
window.__update=patch=>{props={...props,...patch};root.render(h(StrictMode,null,h(StoryAuthSourceContext.Provider,{value:source},h(ManagedStudyPlan,props))))}
window.__switch=(owner,workspace='first')=>window.__update({viewerId:owner,initial:data(owner),initialWorkspace:workspace})
window.__resolve=(index,status,body)=>requests[index].resolve(new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}}))
window.__saved=(owner,workspace,version)=>({installed:true,plans:[plan(owner,workspace,version)]})
window.__ready=()=>baselines.length
window.__update({})
`
let browser: Browser, script: string, css: string
beforeAll(async () => {
  const built = await esbuild.build({
    stdin: { contents: entry, loader: 'tsx', resolveDir: web }, outfile: 'managed-plan-test.js', write: false,
    bundle: true, format: 'iife', jsx: 'automatic', nodePaths: [path.join(dependencyWeb, 'node_modules')],
    alias: { '@': path.join(web, 'src') }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent',
    plugins: [{ name: 'plan-transport-only', setup(build) {
      build.onResolve({ filter: /^(next\/link|@\/lib\/(analytics|supabase)\/client)$/ }, args => ({ path: args.path, namespace: 'transport' }))
      build.onLoad({ filter: /.*/, namespace: 'transport' }, args => ({
        contents: args.path === 'next/link'
          ? "import {createElement as h} from 'react';export default function Link({children,...props}){return h('a',props,children)}"
          : args.path.includes('supabase') ? "export function createClient(){throw Error('REAL_AUTH_FORBIDDEN')}" : 'export function track(){}',
        loader: 'js', resolveDir: dependencyWeb,
      }))
    } }],
  })
  script = built.outputFiles!.find(file => file.path.endsWith('.js'))!.text
  css = built.outputFiles!.find(file => file.path.endsWith('.css'))!.text
  browser = await chromium.launch()
}, 60000)
afterAll(async () => { await browser?.close() })

type Harness = Window & {
  __baseline: (owner: string) => void; __event: (owner: string | null) => void
  __switch: (owner: string, workspace?: string) => void; __update: (patch: Record<string, unknown>) => void
  __resolve: (index: number, status: number, body: unknown) => void
  __saved: (owner: string, workspace: string, version: number) => unknown
  __requests: { method: string; body: { workspaceId: string; expectedVersion: number; clientKey: string } }[]
  __ready: () => number
}
async function settle(page: Page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}
async function baseline(page: Page, owner: string) {
  await page.waitForFunction(() => (window as unknown as Harness).__ready() > 0)
  await page.evaluate(value => (window as unknown as Harness).__baseline(value), owner)
  await settle(page)
}
async function fresh(confirmed = true) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', error => { throw error })
  await page.route('**/*', route => route.request().isNavigationRequest() && route.request().url() === 'http://localhost:4179/'
    ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' }) : route.abort())
  await page.goto('http://localhost:4179/')
  await page.addStyleTag({ content: css }); await page.addScriptTag({ content: script })
  await page.waitForFunction(() => (window as unknown as Harness).__ready() > 0)
  if (confirmed) await baseline(page, 'A')
  return page
}
async function switchOwner(page: Page, owner = 'B', workspace = 'first') {
  await page.evaluate(({ owner, workspace }) => (window as unknown as Harness).__switch(owner, workspace), { owner, workspace })
  await settle(page)
}
async function resolveRequest(page: Page, index: number, status = 200, owner?: string, workspace = 'first', version = 1) {
  await page.evaluate(({ index, status, owner, workspace, version }) => {
    const w = window as unknown as Harness
    w.__resolve(index, status, owner ? w.__saved(owner, workspace, version) : status === 200 ? { version: 1 } : { error: 'Synthetic save failure' })
  }, { index, status, owner, workspace, version })
  await settle(page)
}
const saved = (page: Page, owner: string, workspace = 'first', version = 1) => page.getByRole('heading', { name: `${owner} private ${workspace} · 저장 ${version}판`, exact: true })
const save = (page: Page) => page.getByRole('button', { name: '현재 기준으로 새 계획 저장', exact: true })
const requests = (page: Page) => page.evaluate(() => (window as unknown as Harness).__requests.map(({ method, body }) => ({ method, body })))

describe('managed plan owner isolation', () => {
  it('hides private plans and links while checking, including BFCache, and after sign-out', async () => {
    const page = await fresh(false)
    try {
      expect(await saved(page, 'A').count()).toBe(0)
      expect(await page.locator('a[href="/synthetic/A"]').count()).toBe(0)
      await baseline(page, 'A'); expect(await saved(page, 'A').count()).toBe(1)
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
      await settle(page)
      expect(await saved(page, 'A').count()).toBe(0)
      expect(await page.locator('a[href="/synthetic/A"]').count()).toBe(0)
      await baseline(page, 'A')
      await page.evaluate(() => (window as unknown as Harness).__event(null)); await settle(page)
      expect(await saved(page, 'A').count()).toBe(0)
      expect(await page.locator('a[href="/synthetic/A"]').count()).toBe(0)
      expect(await requests(page)).toHaveLength(0)
    } finally { await page.close() }
  })
  it('uses only the new owner data and initial workspace after new server props', async () => {
    const page = await fresh()
    try {
      await switchOwner(page, 'B', 'second')
      expect(await saved(page, 'A').count()).toBe(0)
      await baseline(page, 'B')
      expect(await saved(page, 'B', 'second', 3).count()).toBe(1)
      expect(await page.getByRole('combobox').inputValue()).toBe('second')
      expect(await page.locator('a[href="/synthetic/A"]').count()).toBe(0)
      expect(await save(page).isEnabled()).toBe(true)
    } finally { await page.close() }
  })
  it('ignores a late old POST without fetching its result or retaining busy/pending state', async () => {
    const page = await fresh()
    try {
      await save(page).click(); const old = (await requests(page))[0].body
      await switchOwner(page); await baseline(page, 'B')
      await resolveRequest(page, 0)
      expect(await requests(page)).toHaveLength(1)
      expect(await saved(page, 'B').count()).toBe(1)
      expect(await save(page).isEnabled()).toBe(true)
      await save(page).click()
      const next = (await requests(page))[1].body
      expect(next.clientKey).not.toBe(old.clientKey)
      expect(next.expectedVersion).toBe(1)
    } finally { await page.close() }
  })
  it('ignores an old result GET after switching owners and clears old success messages', async () => {
    const page = await fresh()
    try {
      await save(page).click(); await resolveRequest(page, 0)
      expect(await requests(page)).toHaveLength(2)
      await switchOwner(page); await baseline(page, 'B')
      await resolveRequest(page, 1, 200, 'A', 'first', 9)
      expect(await saved(page, 'B').count()).toBe(1)
      expect(await saved(page, 'A', 'first', 9).count()).toBe(0)
      expect(await page.getByRole('status').count()).toBe(0)
      expect(await save(page).isEnabled()).toBe(true)
    } finally { await page.close() }
  })
  it('preserves same-owner manual choice, version and retry key, then displays the saved version', async () => {
    const page = await fresh()
    try {
      await page.getByRole('combobox').focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter')
      await page.evaluate(() => (window as unknown as Harness).__update({ initialWorkspace: 'first' })); await settle(page)
      expect(await page.getByRole('combobox').inputValue()).toBe('second')
      expect(await page.getByRole('combobox').evaluate(node => node === document.activeElement)).toBe(true)
      await save(page).click(); await resolveRequest(page, 0, 409)
      const old = (await requests(page))[0].body
      expect(old.workspaceId).toBe('second'); expect(old.expectedVersion).toBe(3)
      expect(await page.getByRole('alert').textContent()).toBe('Synthetic save failure')
      await save(page).click()
      expect((await requests(page))[1].body.clientKey).toBe(old.clientKey)
      await resolveRequest(page, 1); await resolveRequest(page, 2, 200, 'A', 'second', 4)
      expect(await saved(page, 'A', 'second', 4).count()).toBe(1)
      expect(await page.getByRole('status').count()).toBe(1)
      await switchOwner(page); await baseline(page, 'B')
      expect(await page.getByRole('status').count()).toBe(0)
      expect(await page.getByRole('alert').count()).toBe(0)
      for (const width of [1280, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      }
    } finally { await page.close() }
  })
  it('clears a failed owner request and cannot revive its pending key after switching away and back', async () => {
    const page = await fresh()
    try {
      await save(page).click(); await resolveRequest(page, 0, 409)
      const oldKey = (await requests(page))[0].body.clientKey
      await switchOwner(page); await baseline(page, 'B')
      expect(await page.getByRole('alert').count()).toBe(0)
      await switchOwner(page, 'A'); await baseline(page, 'A')
      await save(page).click()
      expect((await requests(page))[1].body.clientKey).not.toBe(oldKey)
    } finally { await page.close() }
  })
  it('releases busy after a same-owner BFCache recheck and retains the uncertain save retry key', async () => {
    const page = await fresh()
    try {
      await save(page).click()
      const key = (await requests(page))[0].body.clientKey
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
      await settle(page)
      expect(await saved(page, 'A').count()).toBe(0)
      await baseline(page, 'A'); await resolveRequest(page, 0)
      expect(await requests(page)).toHaveLength(1)
      expect(await save(page).isEnabled()).toBe(true)
      await save(page).click()
      expect((await requests(page))[1].body.clientKey).toBe(key)
      await resolveRequest(page, 1); await resolveRequest(page, 2, 200, 'A', 'first', 2)
      expect(await saved(page, 'A', 'first', 2).count()).toBe(1)
    } finally { await page.close() }
  })
})
