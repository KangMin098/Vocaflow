// apps/web/src/components/workspace/__tests__/user-book-return.test.tsx
// Actual Header + CompletionButton mounted; only router/action and unrelated header children are doubles.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
const req = createRequire(import.meta.url)
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string }) => { path: string; namespace?: string }): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir?: string }): void
}
const esbuild = createRequire(createRequire(req.resolve('vitest/package.json')).resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}
const base = resolve(process.cwd(), 'src/components/workspace')
const entry = `import React from 'react';import{createRoot}from'react-dom/client';import{UnifiedHeader}from'./UnifiedHeader';import{CompleteChapterButton}from'./CompleteChapterButton';import{WorkspaceBookContext}from'./WorkspaceBookContext';
window.pushes=[];window.saves=0;window.result={ok:true,bookCompleted:true};let root=createRoot(document.getElementById('app'));
window.show=(kind='group',direct=false)=>{const library=kind==='library';const standalone=kind==='standalone';const text={id:'text-current',title:'Own chapter',bookId:library?'library-id':null,userBookGroupId:standalone?null:'group-id',progressPercent:0,totalPages:1,currentPage:1,coverGradient:{from:'#eee',to:'#ddd'},cefrLevel:'A2'};const book=standalone?null:{id:library?'library-id':'group-id',title:'Book',cefrLevel:'A2'};root.render(direct?React.createElement(CompleteChapterButton,{textId:'text-current',currentStatus:'in_progress'}):React.createElement(UnifiedHeader,{text,book,chapters:(window.statuses??['in_progress']).map((status,i)=>({chapterIdx:i+1,textId:i?'text-'+(i+1):'text-current',chapterTitle:'Chapter '+(i+1),status})),currentChapterIdx:standalone?null:1,currentTextId:'text-current',currentChapterStatus:'in_progress',bookWordSetStats:null,isBookmarked:false,onToggleBookmark(){},onToggleInsight(){},onToggleFocus(){},isFocusMode:false,currentMode:'read',modeStatus:{},wordsHref:'/wordvault',flashcardHref:'/flashcard',wordblitzHref:'/wordblitz',arcadeHref:'/arcade'}))};window.showLegacy=statuses=>root.render(React.createElement(WorkspaceBookContext,{bookId:'library-id',bookTitle:'Library',bookAuthor:null,cefrLevel:'A2',chapters:statuses.map((status,i)=>({chapterIdx:i+1,textId:'text-'+i,chapterTitle:'Chapter '+i,status})),currentChapterIdx:1,currentTextId:'text-current',currentChapterStatus:'in_progress'}));window.show();`
let browser: Browser
let bundle: string
async function mounted(width = 1280): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  await page.route('**/*', route => route.abort())
  const css = process.env.APP_CSS ? fs.readFileSync(process.env.APP_CSS, 'utf8') : ''
  await page.setContent(`<html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="app"></div></body></html>`)
  await page.addScriptTag({ content: bundle })
  await page.getByTestId('complete-chapter').waitFor()
  return page
}
const show = (page: Page, kind: string, direct = false) => page.evaluate(([k,d]) => (window as unknown as { show(k: string,d: boolean): void }).show(k as string,d as boolean), [kind,direct] as const)
const pushes = (page: Page) => page.evaluate(() => (window as unknown as { pushes: string[] }).pushes)
beforeAll(async () => {
  const out = await esbuild.build({ stdin: { contents: entry, resolveDir: base, loader: 'tsx' }, bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic', plugins: [{ name: 'isolated-boundaries', setup(b) {
    b.onResolve({ filter: /^(next\/link|next\/navigation|@\/lib\/library\/complete-chapter|@\/lib\/reader\/type-prefs|@\/components\/library\/CEFRBadge|\.\/ModePills|\.\/TypePopover)$/ }, a => ({ path: a.path, namespace: 'double' }))
    b.onLoad({ filter: /.*/, namespace: 'double' }, a => ({ loader: 'jsx', resolveDir: process.cwd(), contents: a.path === 'next/link' ? `import React from'react';export default function Link({prefetch,...p}){return <a {...p}/>}` : a.path === 'next/navigation' ? `export const useRouter=()=>({push:x=>window.pushes.push(x),refresh(){}})` : a.path.includes('complete-chapter') ? `export async function completeChapter(){window.saves++;return window.result}` : a.path.includes('type-prefs') ? `export const applyReaderTypePrefs=()=>{};export const readReaderTypePrefs=()=>({});export const ILLUSTRATED_READER_TYPE_DEFAULT={}` : a.path.includes('CEFRBadge') ? `export const CEFRBadge=()=>null` : a.path.includes('ModePills') ? `export const ModePills=()=>null` : a.path.includes('TypePopover') ? `export const TypePopover=()=>null` : `export const WorkspaceChapterNav=()=>null` }))
  } }] })
  bundle = out.outputFiles[0]!.text
  browser = await chromium.launch()
}, 30_000)
afterAll(async () => { await browser?.close() })

describe('user book return destinations', () => {
  it('counterexample: synthetic group header returns to own scripts, not nonexistent public book', async () => {
    const page = await mounted()
    try { expect(await page.getByRole('link', { name: '내 글 목록으로 돌아가기' }).getAttribute('href', { timeout: 1500 })).toBe('/text?view=scripts') } finally { await page.close() }
  })
  it('counterexample: final group completion returns to own scripts with truthful label', async () => {
    const page = await mounted()
    try { await page.getByTestId('complete-chapter').click(); await page.getByRole('button', { name: '내 글 목록으로' }).click({ timeout: 1500 }); expect(await pushes(page)).toEqual(['/text?view=scripts']) } finally { await page.close() }
  })
  it('library precedence, standalone and default completion remain unchanged; rerender uses current group destination', async () => {
    const page = await mounted()
    try {
      await show(page, 'library'); expect(await page.getByRole('link', { name: '책으로 돌아가기' }).getAttribute('href')).toBe('/library/books/library-id?preview=1')
      await page.getByTestId('complete-chapter').click(); await page.getByRole('button', { name: 'BookVault로' }).waitFor()
      await show(page, 'group'); await page.getByRole('button', { name: '내 글 목록으로' }).click(); expect(await pushes(page)).toEqual(['/text?view=scripts'])
      await show(page, 'standalone'); expect(await page.getByRole('link', { name: '라이브러리로 돌아가기' }).getAttribute('href')).toBe('/text')
      await show(page, 'library', true); await page.getByTestId('complete-chapter').click(); await page.getByRole('button', { name: 'BookVault로' }).click(); expect(await pushes(page)).toEqual(['/text?view=scripts','/my/books'])
    } finally { await page.close() }
  })
  it('next chapter still routes to read mode and successful completion preserves branch priority', async () => {
    const page = await mounted()
    try {
      await page.evaluate(() => { (window as unknown as { result: unknown }).result = { ok: true, bookCompleted: false, nextChapterTextId: 'next-id' } })
      await page.getByTestId('complete-chapter').click(); await page.getByRole('status').getByRole('button', { name: '다음 장' }).click(); expect(await pushes(page)).toEqual(['/text/next-id?mode=read'])
    } finally { await page.close() }
  })
  for (const width of [1280,1440]) it.skipIf(!process.env.APP_CSS)(`${width}: affected back/result controls native keyboard, focus and 44px`, async () => {
    const page = await mounted(width)
    try {
      const back = page.getByRole('link', { name: '내 글 목록으로 돌아가기' })
      await page.keyboard.press('Tab'); expect(await back.evaluate(el => el === document.activeElement)).toBe(true)
      const b = await back.boundingBox(); expect(b!.height).toBeGreaterThanOrEqual(44); expect(b!.width).toBeGreaterThanOrEqual(44)
      await page.getByTestId('complete-chapter').focus(); await page.keyboard.press('Enter')
      const result = page.getByRole('button', { name: '내 글 목록으로' }); await result.waitFor(); expect(await result.evaluate(el => el === document.activeElement)).toBe(true)
      const r = await result.boundingBox(); expect(r!.height).toBeGreaterThanOrEqual(44)
      expect(await result.evaluate(el => getComputedStyle(el).boxShadow !== 'none' || getComputedStyle(el).outlineStyle !== 'none')).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      if(process.env.APP_SHOTS){ fs.mkdirSync(process.env.APP_SHOTS,{recursive:true}); await page.screenshot({path:resolve(process.env.APP_SHOTS,`user-book-return-${width}.png`)}) }
      await page.keyboard.press('Enter'); expect(await pushes(page)).toEqual(['/text?view=scripts'])
    } finally { await page.close() }
  })

  it('extracted chapters show started clocks with zero completion badges; completed/conquered and destinations remain intact',async()=>{
    const page=await mounted();try{
      await page.evaluate(`window.statuses=['extracted','extracted'];window.show('group')`)
      expect(await page.locator('header[role="banner"]').textContent()).not.toContain('✓')
      expect(await page.getByRole('link',{name:'내 글 목록으로 돌아가기'}).getAttribute('href')).toBe('/text?view=scripts')
      await page.getByRole('button',{name:'목차',exact:true}).click()
      expect(await page.locator('svg[aria-label="완료"]').count()).toBe(0)
      expect(await page.locator('svg[aria-label="진행 중"]').count()).toBe(2)
      expect(await page.getByRole('link',{name:/Chapter 1/}).getAttribute('href')).toBe('/text/text-current?mode=read')
      await page.getByRole('button',{name:'닫기',exact:true}).click()
      await page.evaluate(`window.statuses=['completed','conquered','extracted'];window.show('library')`)
      expect(await page.locator('header[role="banner"]').textContent()).toContain('✓2')
      expect(await page.getByRole('link',{name:'책으로 돌아가기'}).getAttribute('href')).toBe('/library/books/library-id?preview=1')
      await page.getByRole('button',{name:'목차',exact:true}).click()
      expect(await page.locator('svg[aria-label="완료"]').count()).toBe(2)
      expect(await page.locator('svg[aria-label="진행 중"]').count()).toBe(1)
    }finally{await page.close()}
  })
  it('legacy context matching semantics counts no extracted completion and preserves completed/conquered',async()=>{
    const page=await mounted();try{
      await page.evaluate(`window.showLegacy(['extracted','extracted'])`)
      expect(await page.getByRole('banner',{name:'책 컨텍스트'}).textContent()).not.toContain('✓')
      await page.evaluate(`window.showLegacy(['completed','conquered','extracted'])`)
      expect(await page.getByRole('banner',{name:'책 컨텍스트'}).textContent()).toContain('✓2')
    }finally{await page.close()}
  })

})
