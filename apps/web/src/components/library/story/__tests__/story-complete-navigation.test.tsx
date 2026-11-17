// apps/web/src/components/library/story/__tests__/story-complete-navigation.test.tsx
// 실제 StoryReader의 합성 브라우저 회귀: 완료 RSC 표시가 먼저 와도 완료 액션이 끝나기 전 다음 위치 요청을 겹치지 않는다.
// Next 라우터/서버/Auth/DB는 대역이다. 실제 Next의 완료→이동 여정은 별도 live E2E가 검증한다.
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { AddressInfo } from 'node:net'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { KEY_A, VIEWER, readyState } from './fixtures'

const here = path.dirname(fileURLToPath(import.meta.url)), web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build(o: Record<string, unknown>): Promise<{ outputFiles: { path: string; text: string }[] }> }
const doubles: Record<string, string> = {
 'next/navigation': `export function useRouter(){return {push(){},refresh(){}}}`,
 'next/link': `import {createElement} from 'react';export default function Link({href,children,prefetch,...rest}){return createElement('a',{href,...rest},children)}`,
 '@/lib/analytics/client': `export function track(){}`,
}
const entry = `import {createElement} from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';import {StoryReader} from '__reader__';
const root=createRoot(document.getElementById('root'));
const auth={subscribe:()=>()=>{},currentUserId:()=>new Promise(()=>{}),testOnlyKnownUserId:()=>${JSON.stringify(VIEWER)}};
window.__recordCalls=[];window.__navigations=[];
const actions={recordPosition:async input=>{window.__recordCalls.push(input);return {ok:true,data:{viewerId:${JSON.stringify(VIEWER)},releaseKey:input.releaseKey,lastUnitIndex:input.unitIndex,furthestUnitIndex:input.unitIndex,completedUnitCount:2,unitCount:3,completed:false}}},completeUnit:input=>new Promise(resolve=>{window.__finishComplete=()=>resolve({ok:true,data:{viewerId:${JSON.stringify(VIEWER)},releaseKey:input.releaseKey,unitIndex:input.unitIndex,completedUnitCount:2,unitCount:3,completed:false,completionLabel:'adapted_full_work'}})})};
window.__render=(state,native=false)=>flushSync(()=>root.render(createElement(StoryReader,{state,releaseKey:${JSON.stringify(KEY_A)},actions,authGuard:auth,onEvent:()=>{},...(native?{}:{navigate:href=>window.__navigations.push(href)})})));
window.__ready=true;`
let server: http.Server | undefined, browser: Browser | undefined, page: Page, origin = ''
const pageErrors: string[] = []
beforeAll(async () => {
 const names = Object.keys(doubles).map(k => k.replace(/[/@.-]/g, c => `\\${c}`)).join('|')
 const bundle = await esbuild.build({
  stdin: { contents: entry, resolveDir: web, loader: 'jsx' }, bundle: true, write: false, outdir: path.join(web, '.tmp-story-navigation'), format: 'iife', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' }, banner: { js: 'var process={env:{NODE_ENV:"development"}};' }, nodePaths: [path.join(web, 'node_modules')], loader: { '.tsx': 'tsx', '.ts': 'ts', '.module.css': 'local-css', '.svg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' },
  plugins: [{ name: 'reader-navigation-doubles', setup(b: { onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => unknown): void; onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => unknown): void; resolve(p: string, o: { resolveDir: string; kind: string }): Promise<unknown> }) {
   b.onResolve({ filter: /^__reader__$/ }, () => ({ path: path.join(web, 'src/components/library/story/StoryReader.tsx') }))
   b.onResolve({ filter: new RegExp(`^(${names})$`) }, a => ({ path: a.path, namespace: 'double' }))
   b.onLoad({ filter: /.*/, namespace: 'double' }, a => ({ contents: doubles[a.path]!, loader: 'jsx', resolveDir: web }))
   b.onResolve({ filter: /^@\// }, a => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
  } }],
 })
 const js = bundle.outputFiles.find(f => f.path.endsWith('.js'))!.text, css = bundle.outputFiles.filter(f => f.path.endsWith('.css')).map(f => f.text).join('\n')
 const html = `<!doctype html><html><head><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
 server = http.createServer((_request, response) => { response.setHeader('Content-Type', 'text/html; charset=utf-8'); response.end(html) })
 await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve)); origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
 browser = await chromium.launch({ headless: true }); page = await browser.newPage()
 page.on('pageerror', error => pageErrors.push(error.message))
 await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
}, 40_000)
afterAll(async () => { await browser?.close(); if (server?.listening) await new Promise<void>(resolve => server!.close(() => resolve())) })

it('RSC의 읽음 표시가 먼저 보여도 완료 응답 전 이동 링크가 잠기고, 응답 뒤 한 번만 이동한다', async () => {
 await page.goto(origin); await page.waitForFunction(() => (window as unknown as { __ready: boolean }).__ready)
 const initial = readyState()
 await page.evaluate(state => (window as unknown as { __render(s: unknown): void }).__render(state), initial)
 await page.locator('[data-story-complete="ready"][data-unit="1"]').click()
 await page.locator('[data-story-complete="pending"][data-unit="1"]').waitFor()
 const rsc = structuredClone(initial)
 rsc.context.toc[1]!.completed = true
 rsc.context.progress!.completedUnitCount = 2
 await page.evaluate(state => (window as unknown as { __render(s: unknown): void }).__render(state), rsc)
 await page.locator('[data-story-complete="marked"][data-unit="1"]').waitFor()
 const next = page.locator('[data-story-go="next"][data-unit="2"]')
 expect(await next.getAttribute('aria-disabled')).toBe('true')
 await next.evaluate(element => (element as HTMLAnchorElement).click())
 expect(await page.evaluate(() => (window as unknown as { __recordCalls: unknown[] }).__recordCalls.length)).toBe(0)
 await page.evaluate(() => (window as unknown as { __finishComplete(): void }).__finishComplete())
 await page.waitForFunction(() => !document.querySelector('[data-story-go="next"][data-unit="2"]')?.hasAttribute('aria-disabled'))
 await next.click()
 await page.waitForFunction(() => (window as unknown as { __navigations: unknown[] }).__navigations.length === 1)
 expect(await page.evaluate(() => (window as unknown as { __recordCalls: unknown[] }).__recordCalls.length)).toBe(1)
 expect(await page.evaluate(() => (window as unknown as { __navigations: string[] }).__navigations)).toEqual([`/library/stories/${KEY_A}?unit=2`])
 expect(pageErrors).toEqual([])
})

it('기본 다음 단위 행동은 저장 성공 뒤 검증된 내부 URL로 새 문서 GET을 연다', async () => {
 await page.goto(origin); await page.waitForFunction(() => (window as unknown as { __ready: boolean }).__ready)
 await page.evaluate(state => (window as unknown as { __render(s: unknown, native: boolean): void }).__render(state, true), readyState())
 const target = `/library/stories/${KEY_A}?unit=2`
 const request = page.waitForRequest(r => r.isNavigationRequest() && new URL(r.url()).pathname + new URL(r.url()).search === target)
 await page.locator('[data-story-go][data-unit="2"]').first().click()
 expect((await request).method()).toBe('GET')
 await page.waitForURL(origin + target)
 expect(page.url()).toBe(origin + target)
 expect(pageErrors).toEqual([])
})
