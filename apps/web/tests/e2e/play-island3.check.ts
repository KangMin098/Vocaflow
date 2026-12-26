// apps/web/tests/e2e/play-island3.check.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- Standalone, read-only browser verification of real map components. */
// Run from apps/web: node --experimental-strip-types tests/e2e/play-island3.check.ts
import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync, mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web=path.resolve(import.meta.dirname,'../..'),root=path.resolve(web,'../..')
const req=createRequire(path.join(web,'package.json')),{chromium}=req('@playwright/test')
const {build}=req(req.resolve('esbuild',{paths:[path.join(root,'node_modules/.pnpm/node_modules')]}))
const out=path.join(root,'output/play-island3/r27'),base='http://play-map.localhost'
mkdirSync(out,{recursive:true})
const shim=path.join(import.meta.dirname,'fixtures/kids-curriculum-shims.tsx')
const bundle=await build({entryPoints:[path.join(import.meta.dirname,'fixtures/play-island3-entry.tsx')],outfile:'map.js',bundle:true,write:false,metafile:true,format:'iife',jsx:'automatic',external:['/kids/*'],loader:{'.woff2':'dataurl','.woff':'dataurl'},alias:{'@':path.join(web,'src'),'next/image':shim,'next/link':shim,'next/navigation':shim,'@/lib/analytics/client':shim},define:{'process.env.NODE_ENV':'"development"'},logLevel:'silent'})
if(Object.keys(bundle.metafile.inputs).some((file:string)=>file.replace(/\\/g,'/').endsWith('/server-only/index.js')))throw Error('Client fixture imports server-only code')
if(process.argv.includes('--bundle-check')){console.log('Island-three read-only fixture bundle passed');process.exit(0)}
const css=readFileSync(path.join(root,'packages/design-tokens/src/tokens.css'),'utf8')+['kids.css','kids-tablet.css','play-motion.css'].map(f=>readFileSync(path.join(web,'src/components/kids',f),'utf8')).join('\n')+bundle.outputFiles.filter((f:any)=>f.path.endsWith('.css')).map((f:any)=>f.text).join('\n')
const js=bundle.outputFiles.find((f:any)=>f.path.endsWith('.js')).text
const html=`<html><head><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};</script><script>${js.replace(/<\/script/g,'<\\/script')}</script></body></html>`
const lock='D:/workspace/.play-browser.lock'
const fd=openSync(lock,'wx');writeFileSync(fd,JSON.stringify({owner:'play-island3-map',pid:process.pid}));closeSync(fd)
const errors:string[]=[],missing:string[]=[],writes:string[]=[],failures:string[]=[],results:any[]=[]
let browser:any,page:any
try{
  browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--mute-audio']})
  for(const [w,h]of [[1180,820],[1194,834],[1024,768]])for(const reduced of [true,false]){
    const name=`${w}x${h}-${reduced?'reduced':'normal'}`
    const context=await browser.newContext({viewport:{width:w,height:h},hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'})
    await context.route('**/*',(route:any)=>{
      const request=route.request(),url=new URL(request.url())
      if(request.method()!=='GET'){writes.push(request.method()+' '+url.pathname);return route.abort()}
      if(url.origin!==base)return route.abort()
      if(url.pathname==='/__map')return route.fulfill({contentType:'text/html',body:html})
      const file=path.resolve(web,'public','.'+decodeURIComponent(url.pathname))
      if(!file.startsWith(path.join(web,'public')+path.sep)||!existsSync(file)){if(/\.(webp|png|svg|woff2?)$/.test(url.pathname))missing.push(url.pathname);return route.fulfill({status:404,body:''})}
      const types:Record<string,string>={'.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.wav':'audio/wav','.m4a':'audio/mp4','.mp3':'audio/mpeg','.json':'application/json'}
      return route.fulfill({contentType:types[path.extname(file)]??'application/octet-stream',body:readFileSync(file)})
    })
    page=await context.newPage();page.on('pageerror',(error:any)=>errors.push(String(error)))
    await page.goto(`${base}/__map?play_gameart=on`)
    const sea=page.locator('[data-map-view="sea"]')
    await sea.waitFor()
    await page.locator('[data-island-index="2"], [data-island-no="3"]').first().count().then(async(n:number)=>{
      if(n)await page.locator('[data-island-index="2"], [data-island-no="3"]').first().click({force:true})
      else await page.getByRole('button',{name:/파닉스.*섬|파닉스.*길/}).first().click({force:true})
    })
    const map=page.locator('[data-map-view="island"][data-island-no="3"]')
    await map.waitFor()
    await page.waitForFunction(()=>{const s=document.querySelector('[data-game-bg="island3-level-map"]');return !!s&&!s.hasAttribute('data-bg-wait')&&s.getAttribute('data-canvas')==='on'},{},{timeout:30000})
    await page.waitForTimeout(reduced?200:2200)
    const nodes=map.locator('.gm-node')
    if(await nodes.count()!==30)throw Error(name+' wrong node count')
    const measure=async()=>page.evaluate(()=>{
      const all=[...document.querySelectorAll<HTMLElement>('[data-map-view="island"][data-island-no="3"] .gm-node')]
      return all.map(el=>{
        const b=el.getBoundingClientRect(),cx=b.x+b.width/2,cy=b.y+b.height/2
        const samples=[[cx,cy],[cx-b.width*.4,cy],[cx+b.width*.4,cy],[cx,cy-b.height*.4],[cx,cy+b.height*.4]]
        return{id:el.dataset.nodeId,state:el.dataset.node,x:b.x,y:b.y,w:b.width,h:b.height,hit:samples.map(([x,y])=>document.elementFromPoint(x,y)?.closest<HTMLElement>('.gm-node')?.dataset.nodeId??null)}
      })
    })
    let rectangles=await measure()
    for(const b of rectangles){
      if(b.w<63.9||b.h<63.9||b.x<0||b.y<0||b.x+b.w>w||b.y+b.h>h)failures.push(`${name} clipped/small ${b.id}`)
      if(b.hit.some((id:string)=>id!==b.id))failures.push(`${name} occluded ${b.id}: ${b.hit.join(',')}`)
    }
    await page.screenshot({path:path.join(out,`${name}-start.png`)})
    // Every target is pressed. Only the current unit may invoke navigation.
    for(let i=0;i<30;i++)await nodes.nth(i).tap({force:true})
    const navigation=await page.evaluate(()=>window.__island3.navigations)
    if(navigation.length!==1||!navigation[0].includes('unit='+rectangles[0].id))failures.push(name+' navigation gating')
    // DOM order is also keyboard order, including folded and completed positions.
    await nodes.first().focus()
    for(let i=0;i<30;i++){
      const focused=await page.evaluate(()=>document.activeElement?.getAttribute('data-node-id'))
      if(focused!==rectangles[i].id)failures.push(name+' focus '+i)
      await page.keyboard.press('Tab')
    }
    for(const progress of [6,12,18,24,29,30]){
      await page.evaluate((n:number)=>window.__island3.progress(n),progress)
      await page.waitForFunction((n:number)=>document.querySelectorAll('[data-island-no="3"] .gm-node[data-node="done"]').length===n,progress)
      await page.waitForFunction(()=>document.querySelector('[data-game-bg="island3-level-map"]')?.getAttribute('data-canvas')==='on')
      await page.waitForTimeout(reduced?180:2000)
      rectangles=await measure()
      if(rectangles.some((b:any)=>b.hit.some((id:string)=>id!==b.id)))failures.push(`${name} completed-flag occlusion at ${progress}`)
      await page.screenshot({path:path.join(out,`${name}-unit-${progress+1}.png`)})
    }
    // A progress change is local fixture input, never a DB/Storage operation.
    const stats=await page.evaluate(()=>window.__pcMotion?.island3??null)
    results.push({name,rectangles,navigation,canvas:await map.locator('canvas').count(),stats})
    await map.getByRole('button',{name:'바다 지도로',exact:true}).click({force:true});await sea.waitFor()
    await context.close();page=null
  }
  if(errors.length||writes.length||missing.length)failures.push('runtime errors, network writes or missing images')
  writeFileSync(path.join(out,'results.json'),JSON.stringify({fixtureOnly:true,writes,missing,errors,failures,results},null,2))
  console.log(JSON.stringify({configurations:results.length,unitsPerMap:30,failures,writes:writes.length,missing:missing.length,errors:errors.length}))
  if(failures.length)process.exitCode=1
}catch(error){
  if(page){await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});writeFileSync(path.join(out,'failure.html'),await page.content().catch(()=>''))}
  writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(error),errors,missing,writes,results},null,2));throw error
}finally{
  await browser?.close()
  if(existsSync(lock)){const owner=JSON.parse(readFileSync(lock,'utf8'));if(owner.pid===process.pid)unlinkSync(lock)}
}
