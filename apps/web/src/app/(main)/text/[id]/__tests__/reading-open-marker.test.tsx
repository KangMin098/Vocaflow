// apps/web/src/app/(main)/text/[id]/__tests__/reading-open-marker.test.tsx
// Actual ReaderViewerGate + marker, injected Auth and action only; local Chromium, no application network or DB.
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Browser, Page } from '@playwright/test'
import type { ReactElement } from 'react'

const st = vi.hoisted(() => ({ opened: vi.fn(), started: vi.fn() }))
vi.mock('@/lib/library/mark-progress', () => ({ markTextOpened: st.opened, markChapterStarted: st.started }))
vi.mock('@/lib/library/activate-chapter', () => ({ activateChapterLearning: vi.fn() }))
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('not_found') }, usePathname: () => '/text/t1', useSearchParams: () => new URLSearchParams(), useRouter: () => ({ refresh() {} }) }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({
  auth: { getUser: async () => ({ data: { user: { id: 'owner-a' } }, error: null }) },
  from: (table: string) => {
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'in', 'order', 'limit', 'neq', 'is', 'not', 'gte', 'lte', 'filter', 'match']) b[m] = () => b
    b.maybeSingle = async () => ({ data: table === 'v_text_content' ? { id: 't1', user_id: 'owner-a', title: 'Private text', content: 'The reader opens this text.', status: 'in_progress', library_book_id: null, user_book_group_id: null, chapter_idx: null, chapter_title: null, cefr_level: 'A2', paragraph_offsets: [0], sentence_offsets: [0], chapter_word_count: 5 } : null, error: null })
    b.single = b.maybeSingle
    b.then = (resolve: (value: unknown) => unknown) => resolve({ data: null, error: null })
    return b
  },
}) }))

import TextWorkspaceLayout from '../layout'
import { ReadingOpenMarker } from '../reading-open-marker'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'

const here = path.dirname(fileURLToPath(import.meta.url)), web = path.resolve(here, '../../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))('esbuild') as { build: (options: Record<string, unknown>) => Promise<unknown> }
let browser: Browser, server: http.Server, base: string
const ENTRY = `
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ReaderViewerGate } from '@/app/(main)/text/[id]/reader-viewer-gate'
import { ReadingOpenMarker } from '@/app/(main)/text/[id]/reading-open-marker'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
const w=window;w.__opened=[];w.__reject=false
const source={subscribe(listener){w.__emit=id=>listener({event:id?'SIGNED_IN':'SIGNED_OUT',userId:id});return()=>{}},currentUserId(){return new Promise(resolve=>{w.__resolve=resolve})}}
const root=createRoot(document.getElementById('root'))
w.__replace=(textId,ownerId)=>root.render(<StrictMode><StoryAuthSourceContext.Provider value={source}><ReaderViewerGate key={JSON.stringify([textId,ownerId])} textId={textId} ownerId={ownerId}><ReadingOpenMarker textId={textId} ownerId={ownerId}/><p data-private>reader</p></ReaderViewerGate></StoryAuthSourceContext.Provider></StrictMode>)
w.__unmount=()=>root.unmount();w.__replace('text-a','owner-a')
`
beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reading-open-marker-'))
  fs.writeFileSync(path.join(dir, 'entry.tsx'), ENTRY)
  fs.writeFileSync(path.join(dir, 'actions.ts'), `export function markTextOpened(textId,ownerId){window.__opened.push({textId,ownerId});return window.__reject?Promise.reject(new Error('offline')):Promise.resolve()}`)
  fs.writeFileSync(path.join(dir, 'client.ts'), `export function createClient(){throw new Error('real Auth forbidden')}`)
  fs.writeFileSync(path.join(dir, 'tts.ts'), `export function useTTS(){return {stop(){}}}`)
  await esbuild.build({ entryPoints: [path.join(dir, 'entry.tsx')], outfile: path.join(dir, 'app.js'), bundle: true, format: 'esm', jsx: 'automatic', nodePaths: [path.join(web, 'node_modules')], alias: { '@/lib/library/mark-progress': path.join(dir, 'actions.ts'), '@/lib/supabase/client': path.join(dir, 'client.ts'), '@/lib/workspace/tts-controller': path.join(dir, 'tts.ts'), '@': path.join(web, 'src') }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
  server = http.createServer((q, s) => { s.writeHead(200, { 'content-type': q.url === '/app.js' ? 'text/javascript' : 'text/html' }); s.end(q.url === '/app.js' ? fs.readFileSync(path.join(dir, 'app.js')) : '<!doctype html><div id="root"></div><script type="module" src="/app.js"></script>') })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  base = 'http://127.0.0.1:' + (server.address() as { port: number }).port
  browser = await chromium.launch()
}, 60000)
afterAll(async () => { await browser?.close(); server?.close() })
type W = { __opened: { textId: string; ownerId: string }[]; __resolve: (id: string | null) => void; __replace: (text: string, owner: string) => void; __emit: (id: string | null) => void; __reject: boolean; __unmount: () => void }
async function fresh() { const page = await browser.newPage(); await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort()); await page.goto(base); await page.locator('[data-reader-private="checking"]').waitFor(); return page }
const calls = (page: Page) => page.evaluate(() => (window as unknown as W).__opened)
const settle = (page: Page) => page.evaluate(() => new Promise(resolve => setTimeout(resolve, 40)))

describe('Reader actual entry marker', () => {
  it('RSC/prefetch returns the gated marker descriptor and SSR makes no open action', async () => {
    st.opened.mockClear(); st.started.mockClear()
    const tree = await TextWorkspaceLayout({ params: { id: 't1' }, children: <p>reader</p> })
    const gate = (tree as ReactElement<{ children: ReactElement<{ children: ReactElement[] }> }>).props.children
    expect(gate.props.children.some(node => node?.type === ReadingOpenMarker)).toBe(true)
    const source = { subscribe: () => () => {}, currentUserId: async () => 'owner-a', testOnlyKnownUserId: () => 'owner-a' }
    renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source}>{tree}</StoryAuthSourceContext.Provider>)
    expect(st.opened).not.toHaveBeenCalled(); expect(st.started).toHaveBeenCalledTimes(1)
  })
  it('checking writes zero; confirmed displayed entry is StrictMode-safe and rerenders do not repeat', async () => {
    const page = await fresh(); expect(await calls(page)).toEqual([])
    await page.evaluate(() => (window as unknown as W).__resolve('owner-a'))
    await page.locator('[data-private]').waitFor(); await settle(page)
    expect(await calls(page)).toEqual([{ textId: 'text-a', ownerId: 'owner-a' }])
    await page.evaluate(() => (window as unknown as W).__replace('text-a', 'owner-a')); await settle(page)
    expect(await calls(page)).toHaveLength(1)
    await page.evaluate(() => (window as unknown as W).__replace('text-b', 'owner-a'))
    await page.locator('[data-reader-private="checking"]').waitFor(); expect(await calls(page)).toHaveLength(1)
    await page.evaluate(() => (window as unknown as W).__resolve('owner-a')); await page.locator('[data-private]').waitFor(); await settle(page)
    expect(await calls(page)).toEqual([{ textId: 'text-a', ownerId: 'owner-a' }, { textId: 'text-b', ownerId: 'owner-a' }])
    await page.evaluate(() => (window as unknown as W).__emit('owner-b')); await page.locator('[data-reader-private="changed"]').waitFor(); expect(await calls(page)).toHaveLength(2)
    await page.evaluate(() => (window as unknown as W).__replace('text-c', 'owner-b')); await page.locator('[data-reader-private="checking"]').waitFor(); expect(await calls(page)).toHaveLength(2)
    await page.evaluate(() => (window as unknown as W).__resolve('owner-b')); await page.locator('[data-private]').waitFor(); await settle(page)
    expect(await calls(page)).toEqual([{ textId: 'text-a', ownerId: 'owner-a' }, { textId: 'text-b', ownerId: 'owner-a' }, { textId: 'text-c', ownerId: 'owner-b' }]); await page.close()
  })
  it('unmount while checking and wrong-owner confirmation never mount the marker', async () => {
    const page = await fresh(); await page.evaluate(() => { const w=window as unknown as W;w.__unmount();w.__resolve('owner-a') });await settle(page);expect(await calls(page)).toEqual([]);await page.close()
    const changed = await fresh();await changed.evaluate(() => (window as unknown as W).__resolve('owner-b'));await changed.locator('[data-reader-private="changed"]').waitFor();expect(await calls(changed)).toEqual([]);await changed.close()
  })
  it('failed best-effort action does not retry or block visible reader', async () => {
    const page = await fresh(); const errors: string[]=[];page.on('pageerror', e=>errors.push(String(e)))
    await page.evaluate(() => { const w=window as unknown as W;w.__reject=true;w.__resolve('owner-a') });await page.locator('[data-private]').waitFor();await settle(page)
    expect(await calls(page)).toHaveLength(1);expect(errors).toEqual([]);await page.close()
  })
})
