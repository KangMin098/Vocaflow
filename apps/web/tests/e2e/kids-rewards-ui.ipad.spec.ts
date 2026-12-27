// apps/web/tests/e2e/kids-rewards-ui.ipad.spec.ts
// UI FIXTURE ONLY. Run chromium + both ipad-webkit projects with --workers=1.
// Fixed records exercise production projections/components; this is not DB/Auth acceptance.
import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { KidsRewardsState } from '../../src/app/kids/_data/rewards'

import { playActionAliases } from './fixtures/play-action-aliases'
const web=path.resolve(__dirname,'../..'), root=path.resolve(web,'../..')
const requireTool=createRequire(path.join(web,'package.json'))
const origin=new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3200').origin
type Scene='room'|'guardian'|'time-blocked'|'book-resume'
interface BrowserFixture {mount:(scene:Scene)=>void;state:KidsRewardsState;events:string[];audioPlayed:string[];audioFailed:string[];book:{readId:string;pageIndex:number;receipts:{readId:string;pageIndex:number}[];opens:number[]}}
let script:string,css:string
test.use({trace:'off',video:'off',screenshot:'off'})
test.beforeAll(async()=>{
  const {build}=requireTool(requireTool.resolve('esbuild',{paths:[path.join(root,'node_modules/.pnpm/node_modules')]})) as {build:(options:Record<string,unknown>)=>Promise<{outputFiles:{text:string;path:string}[]}>}
  const shim=path.join(__dirname,'fixtures/kids-curriculum-shims.tsx')
  const result=await build({entryPoints:[path.join(__dirname,'fixtures/kids-rewards-entry.tsx')],outfile:'play-legacy-fixture.js',external:['/kids/*'],bundle:true,write:false,format:'iife',jsx:'automatic',alias:{...playActionAliases,'@':path.join(web,'src'),'next/image':shim,'next/link':shim,'next/navigation':shim,'@/lib/analytics/client':shim},define:{'process.env.NODE_ENV':'"development"'}})
  script=result.outputFiles.find(file=>file.path.endsWith('.js'))!.text
  css='html,body{margin:0;padding:0}button,input{font:inherit}button{cursor:pointer}*{box-sizing:border-box}'+['kids.css','kids-tablet.css','kids-guardian.css','kids-delight.css','kids-world.css','kids-course-trail.css','kids-home-dock.css'].map(name=>readFileSync(path.join(web,'src/components/kids',name),'utf8')).join('\n')
  css += result.outputFiles.filter(file => file.path.endsWith('.css')).map(file => file.text).join('\n')
})
const read=(page:Page)=>page.evaluate(()=>(window as unknown as {kidsRewardsFixture:BrowserFixture}).kidsRewardsFixture.state)
async function mount(page:Page,scene:Scene) {
  expect(await page.evaluate(()=>(window as unknown as {kidsRewardsFixture:BrowserFixture}).kidsRewardsFixture.audioFailed)).toEqual([])
  await page.evaluate(value=>(window as unknown as {kidsRewardsFixture:BrowserFixture}).kidsRewardsFixture.mount(value),scene)
  await expect(page.locator('[data-fixture-only="no-db"]')).toHaveAttribute('data-fixture-scene',scene)
}
async function played(page:Page,path:string) {
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {kidsRewardsFixture:BrowserFixture}).kidsRewardsFixture.audioPlayed), { timeout: 15000 }).toContain(`/kids/media/curriculum/${path}.wav`)
}
async function capture(page:Page,info:TestInfo,name:string) {
  const file=info.outputPath(`UI-fixture-only-${name}.png`);await page.screenshot({path:file});await info.attach(`UI-fixture-only-${name}`,{path:file,contentType:'image/png'})
}
async function geometry(page:Page,room:boolean) {
  const facts=await page.evaluate(()=>{
    const dialog=document.querySelector('dialog[open]')!,box=dialog.getBoundingClientRect()
    const controls=[...dialog.querySelectorAll('button,summary,label')].map(element=>{const r=element.getBoundingClientRect();return {name:element.getAttribute('aria-label')||element.textContent,width:r.width,height:r.height}})
    const cards=[...document.querySelectorAll('.kids-room-item')].map(element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right}})
    return {x:box.x,y:box.y,right:box.right,bottom:box.bottom,width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,controls,gaps:cards.slice(1).map((card,index)=>card.left-cards[index].right)}
  })
  expect(facts.scrollWidth).toBeLessThanOrEqual(facts.width+1)
  expect(facts.x).toBeGreaterThanOrEqual(-1);expect(facts.y).toBeGreaterThanOrEqual(-1)
  expect(facts.right).toBeLessThanOrEqual(facts.width+1);expect(facts.bottom).toBeLessThanOrEqual(facts.height+1)
  for(const control of facts.controls) {expect(control.width,`${control.name} width`).toBeGreaterThanOrEqual(room?64:44);expect(control.height,`${control.name} height`).toBeGreaterThanOrEqual(room?64:44)}
  if(room) for(const gap of facts.gaps) expect(gap,'catalog edge gap').toBeGreaterThanOrEqual(23.5)
}

test('Kids B5 UI fixture: real room purchases, guardian reports and time boundary',async({page},info)=>{
  test.setTimeout(90000)
  const unexpected:string[]=[],runtime:string[]=[],media:{path:string;status:number}[]=[]
  page.on('pageerror',error=>runtime.push(error.message))
  page.on('response',response=>{const url=new URL(response.url());if(url.pathname.startsWith('/kids/'))media.push({path:url.pathname,status:response.status()})})
  await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url())
    if(request.method()!=='GET'||url.origin!==origin){unexpected.push(`${request.method()} ${url.pathname}`);return route.abort()}
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'})
    if(url.pathname==='/favicon.ico')return route.fulfill({status:204,body:''})
    if(url.pathname==='/__kids-rewards-fixture.js')return route.fulfill({contentType:'application/javascript',body:script})
    const file=path.resolve(web,'public',`.${decodeURIComponent(url.pathname)}`)
    if(!(url.pathname.startsWith('/kids/')||['/kids/pip-guide.png','/kids/pip-listening-v2.webp','/kids/pip-happy-v2.webp'].includes(url.pathname))||!file.startsWith(path.resolve(web,'public')+path.sep)||!existsSync(file)||! /\.(wav|png|webp|svg)$/.test(file)){unexpected.push(`asset ${url.pathname}`);return route.abort()}
    return route.continue()
  })
  await page.goto(origin)
  await page.setContent(`<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div></body></html>`)
  await page.evaluate(()=>{(window as unknown as {kidsRewardsFixture:Partial<BrowserFixture>}).kidsRewardsFixture={events:[],audioPlayed:[],audioFailed:[]}})
  await page.addScriptTag({url:`${origin}/__kids-rewards-fixture.js`})
  try {
    await expect(page.getByRole('dialog',{name:'핍의 방'})).toBeVisible()
    const initial=await read(page)
    expect(initial.earnedStars).toBe(21);expect(initial.balance).toBe(21);expect(initial.purchasedItemIds).toEqual([])
    await expect(page.locator('.kids-room-installed')).toHaveCount(0)
    await geometry(page,true);await capture(page,info,'room-empty-inventory')
    await page.getByRole('button',{name:'방 꾸미기 안내 듣기'}).click();await played(page,'room-intro')
    await page.getByTestId('kids-room-item-shell-seat').click()
    expect((await read(page)).balance).toBe(21)
    await page.getByRole('button',{name:'별 3개로 조개 의자 구입',exact:true}).click()
    await expect(page.getByTestId('kids-room-balance')).toHaveAttribute('aria-label','쓸 수 있는 별 18개')
    await played(page,'room-buy');await capture(page,info,'room-purchased')
    await expect(page.locator('.kids-room-installed')).toHaveCount(0)
    await page.getByRole('button',{name:'조개 의자 놓기',exact:true}).click()
    await expect(page.getByRole('img',{name:'조개 의자 놓여 있음'})).toBeVisible()
    await played(page,'room-equipped');await geometry(page,true);await capture(page,info,'room-equipped')
    expect((await read(page)).equipped.seat).toBe('shell-seat')
    expect((await read(page)).balance).toBe(18)

    await mount(page,'guardian')
    await expect(page.locator('.kids-guardian-dates')).toContainText('2026.12.07')
    await expect(page.locator('.kids-guardian-evidence li')).toHaveText(['sun','moon','star','rain'])
    await expect(page.locator('.kids-guardian-records')).toContainText('3분 30초')
    await geometry(page,false);await capture(page,info,'guardian-today')
    await page.getByRole('button',{name:'지난주 월–일',exact:true}).click()
    await expect(page.locator('.kids-guardian-dates')).toContainText('2026.11.30 – 2026.12.06')
    await expect(page.locator('.kids-guardian-records')).toContainText('6분 0초')
    await expect(page.locator('.kids-guardian-evidence li')).toHaveCount(0)
    await capture(page,info,'guardian-last-week')
    await page.locator('.kids-guardian-settings label').filter({hasText:'15분'}).click()
    await page.getByRole('button',{name:'사용 시간 저장',exact:true}).click()
    await expect(page.getByRole('status').filter({hasText:'하루 15분'})).toHaveText('하루 15분으로 저장했어요.')
    expect((await read(page)).timeBudget.limitMinutes).toBe(15)
    await page.locator('.kids-guardian-settings').scrollIntoViewIfNeeded();await capture(page,info,'guardian-time-setting')

    await mount(page,'time-blocked')
    const blocked=await read(page)
    expect(blocked.timeBudget).toMatchObject({usedSeconds:900,limitReached:true,mayStartCourse:false,mayContinueCourse:false})
    const goodbye=page.getByRole('button',{name:'오늘은 여기까지. 핍 인사 듣기',exact:true})
    await expect(goodbye).toBeVisible();await goodbye.click();await played(page,'time-goodbye')
    await expect(page.locator('.kids-wallet')).toHaveAttribute('aria-label','남은 별 0개')
    await capture(page,info,'time-blocked-home')

    await test.step('five-page book resumes the confirmed page across an actual dialog remount',async()=>{
      const bookState=()=>page.evaluate(()=>(window as unknown as {kidsRewardsFixture:BrowserFixture}).kidsRewardsFixture.book)
      const hearPage=async()=>{
        const count=()=>page.evaluate(()=>(window as unknown as {kidsRewardsFixture:BrowserFixture}).kidsRewardsFixture.audioPlayed.length)
        const before=await count()
        await page.getByRole('button',{name:'이 장면 읽어 주기',exact:true}).click()
        await expect.poll(count).toBeGreaterThan(before)
      }
      await mount(page,'book-resume')
      await expect(page.locator('.kids-book-scene')).toHaveAttribute('data-book-ready','true')
      await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page','2')
      await hearPage();await geometry(page,true);await capture(page,info,'book-confirmed-page-2')
      await page.getByRole('button',{name:'다음 활동',exact:true}).click()
      await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page','3')
      expect((await bookState()).receipts).toEqual([{readId:'fixture-confirmed-colors-read',pageIndex:2}])
      await page.getByRole('button',{name:'Close the book',exact:true}).click()
      await expect(page.getByRole('dialog',{name:'Read the book again'})).toHaveCount(0)
      // React key changes and mounts a fresh BookActivity; only the fixture receipt survives.
      await mount(page,'book-resume')
      await expect(page.locator('.kids-book-scene')).toHaveAttribute('data-book-ready','true')
      await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page','3')
      await hearPage();await geometry(page,true);await capture(page,info,'book-resumed-page-3')
      await page.getByRole('button',{name:'다음 활동',exact:true}).click()
      await expect(page.locator('.kids-book-picture')).toHaveAttribute('data-page','4')
      await hearPage()
      await page.getByRole('button',{name:'다음 활동',exact:true}).click()
      await expect(page.getByRole('dialog',{name:'Read the book again'})).toHaveCount(0)
      const finalBook=await bookState()
      expect(finalBook.opens).toEqual([2,3])
      expect(finalBook.pageIndex).toBe(5)
      expect(finalBook.receipts).toEqual([2,3,4].map(pageIndex=>({readId:'fixture-confirmed-colors-read',pageIndex})))
      expect(finalBook.receipts.some(receipt=>receipt.pageIndex<2)).toBe(false)
    })
    expect(unexpected).toEqual([]);expect(runtime).toEqual([])
    expect(media.filter(item=>item.status>=400)).toEqual([])
    expect(await page.evaluate(()=>(window as unknown as {kidsRewardsFixture:BrowserFixture}).kidsRewardsFixture.audioFailed)).toEqual([])
  } finally {
    await info.attach('UI-fixture-scope',{body:JSON.stringify({scope:'UI_FIXTURE_ONLY',backendWrites:0,realAccount:false,serverGrading:false,unexpected,runtime,media}),contentType:'application/json'})
  }
})
