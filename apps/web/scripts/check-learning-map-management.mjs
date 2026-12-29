// apps/web/scripts/check-learning-map-management.mjs
// Read-only live UI inspection. Never writes a shared DB or prints auth material.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'dotenv'
import { createServerClient } from '@supabase/ssr'
const base=process.env.PLAYWRIGHT_BASE_URL??'http://localhost:3000'
const auth=process.env.PLAYWRIGHT_ADMIN_STORAGE_STATE??'playwright-auth/.auth-design-capture.json'
const out='../../docs/design/shots/learning-map-management'
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true})
try {
  const context=await browser.newContext({storageState:fs.existsSync(auth)?auth:undefined,viewport:{width:1440,height:1000}})
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(`${base}/admin/csat/diagnosis`,{waitUntil:'domcontentloaded',timeout:150000})
  if(new URL(page.url()).pathname!=='/admin/csat/diagnosis') {
    const accountPath=process.env.MAP_DEV_ACCOUNT_FILE??'D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local'
    if(!fs.existsSync(accountPath))throw Error('Authenticated admin state unavailable; login was not treated as a valid screen.')
    const account=parse(fs.readFileSync(accountPath))
    const email=account.VFC_STORY_DEV_REVIEWER_EMAIL,password=account.VFC_STORY_DEV_REVIEWER_PASSWORD
    if(!email||!password)throw Error('Configured reviewer credentials unavailable.')
    const env=parse(fs.readFileSync('.env.local'));let signedCookies=[]
    const client=createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{cookies:{getAll:()=>[],setAll:values=>{signedCookies=values}}})
    const signIn=await client.auth.signInWithPassword({email,password})
    if(signIn.error)throw Error('Configured reviewer password authentication failed.')
    await context.addCookies(signedCookies.map(({name,value,options})=>({name,value,domain:new URL(base).hostname,path:options.path??'/',httpOnly:options.httpOnly??false,secure:options.secure??false,sameSite:options.sameSite===true?'Strict':typeof options.sameSite==='string'?options.sameSite[0].toUpperCase()+options.sameSite.slice(1):'Lax'})))
    await page.goto(`${base}/admin/csat/diagnosis`,{waitUntil:'domcontentloaded',timeout:150000})
    if(new URL(page.url()).pathname!=='/admin/csat/diagnosis')throw Error('Configured reviewer has no active admin access.')
    await context.storageState({path:'playwright-auth/.auth-map-management.json'})
  }
  await page.screenshot({path:path.join(out,'before-diagnosis.png'),fullPage:true})
  await page.goto(`${base}/admin/csat/learning-map`,{waitUntil:'domcontentloaded',timeout:150000})
  await page.getByRole('heading',{name:'학습지도',exact:true,level:1}).waitFor({timeout:60000})
  await page.screenshot({path:path.join(out,'education-1440.png'),fullPage:true})
  for(const tab of ['학습 구성','개정·적용','운영 확인']) {
    await page.getByRole('navigation',{name:'학습지도 관리',exact:true}).getByRole('button',{name:tab,exact:true}).click()
    await page.screenshot({path:path.join(out,`tab-${['학습 구성','개정·적용','운영 확인'].indexOf(tab)}.png`),fullPage:true})
  }
  await page.setViewportSize({width:1280,height:900})
  await page.getByRole('navigation',{name:'학습지도 관리',exact:true}).getByRole('button',{name:'교육체계',exact:true}).click()
  await page.screenshot({path:path.join(out,'education-1280.png'),fullPage:true})
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
  const api=await context.request.get(`${base}/api/admin/csat/learning-map`)
  if(api.status()!==200)throw Error(`Admin API status ${api.status()}`)
  const body=await api.json()
  const invalid=await context.request.post(`${base}/api/admin/csat/learning-map`,{headers:{origin:base},data:{action:'invalid',input:{}}})
  if(invalid.status()!==400)throw Error(`Real authenticated invalid-action boundary ${invalid.status()}`)
  const plans=await context.request.get(`${base}/api/csat/learning-map/plan`)
  if(plans.status()!==200)throw Error(`Personal plan read status ${plans.status()}`)
  await page.goto(`${base}/csat/map-plan`,{waitUntil:'domcontentloaded',timeout:150000})
  if(new URL(page.url()).pathname!=='/csat/map-plan')throw Error('Personal plan route did not remain authenticated.')
  await page.getByRole('heading',{name:'정한 순서대로 이어가기',exact:true}).waitFor({timeout:60000})
  await page.screenshot({path:path.join(out,'personal-plan-1280.png'),fullPage:true})
  if(overflow||errors.length)throw Error(`UI verification failed: overflow=${overflow}, runtime errors=${errors.length}`)
  console.log(JSON.stringify({status:'PASS',authenticatedRoute:true,api:api.status(),invalidMutation:invalid.status(),personalPlans:plans.status(),installed:body.installed,activeRelease:body.control.active_release,tabs:4,viewportWidths:[1440,1280],overflow,errors,screenshots:out}))
} finally {await browser.close()}
