// apps/web/tests/e2e/play-island-one-r50.check.mts
/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated real-controller quality acceptance fixture. */
import { createRequire } from 'node:module'
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..'), req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test'), { build } = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
// Compile the owner's actual components in memory. No change to their worktree or bundle.
const owner = path.resolve(root,'../Vocaflow-play-world/apps/web')
const response = JSON.parse(readFileSync(path.join(root,'art-src/game/quality-r53/response.json'),'utf8'))
const gate = {name:'gate-contact',setup(b:any){
  b.onLoad({filter:/(gate-scene[.]ts|GateBridge[.]tsx|CraneOrder[.]tsx)$/},({path:file}:{path:string})=>{
    let contents=readFileSync(file,'utf8').replaceAll('\r\n','\n')
    if (path.basename(file)==='gate-scene.ts') return {contents:readFileSync(path.join(web,'src/components/kids/papercut/motion/castle/gate-scene.ts'),'utf8'),loader:'ts'}
    const patch=response[path.basename(file)]
    for (const [before,after] of patch.edits) {
      if(contents.split(before).length!==2)throw Error('Review changed gate source')
      contents=contents.replace(before,after)
    }
    return {contents,loader:file.endsWith('.tsx')?'tsx':'ts'}
  })
}}
const bundle = await build({ plugins:[gate], absWorkingDir: owner, stdin: { resolveDir: owner, loader:'tsx', contents: `
import {createRoot} from 'react-dom/client'
import {GateBridge} from './src/components/kids/papercut/motion/castle/GateBridge'
import {GATE_ASSETS,loadGateClip} from './src/components/kids/papercut/motion/day/PlayGateOffer'
import {courseGame} from './src/components/kids/papercut/motion/day/course-game'
import {GateRound} from './src/components/kids/papercut/motion/castle/gate-logic'
import {Round} from './src/components/kids/papercut/motion/crane/round'
import {CraneOrder} from './src/components/kids/papercut/motion/crane/CraneOrder'
import {watchCoursePress} from '${path.join(web,'src/components/kids/papercut/course-press.ts').replaceAll('\\','/')}'
watchCoursePress(document.getElementById('root'))
const seed=3
const offer=courseGame(window.lesson,true)
if(offer?.firstKind!==(window.mode==='gate'?'size':'count')) throw Error('course mapping')
const round=new GateRound(seed,offer.firstKind)
window.goal=round.view().options.indexOf(round.say())
window.attempts=[]
const random=()=>0.14
window.finished=0
window.rest=[]
if (window.mode==='gate') {
  round.pick(window.goal,true)
  while(!round.done){
    const slot=round.view().options.indexOf(round.say())
    window.rest.push(slot)
    round.pick(slot,true)
  }
} else {
  const cargo=new Round(random,offer.firstKind)
  while(!cargo.readyToSail) {
    const slot=cargo.choices.findIndex(o=>o.word===cargo.ask.goal)
    if(slot<0||window.rest.length>6)throw Error('Invalid cargo')
    if(cargo.cargo.length)window.rest.push(cargo.ask.goal)
    cargo.heardEnd()
    cargo.choose(slot)
  }
}
createRoot(document.getElementById('root')).render(window.mode==='gate'?<main style={{position:'fixed',inset:0}}><GateBridge onDone={answers=>{window.attempts=answers;window.finished++}} seed={seed} firstKind={offer.firstKind} reduced={matchMedia('(prefers-reduced-motion: reduce)').matches} assets={GATE_ASSETS} loadClip={loadGateClip}/></main>:<CraneOrder onExit={()=>window.finished++} firstKind={offer.firstKind} random={random} onAttempt={a=>window.attempts.push(a)}/>)
` }, loader:{'.woff2':'dataurl'},bundle:true,write:false,outfile:'test.js',jsx:'automatic',alias:{'@':path.join(owner,'src')}, external:['/kids/*'],define:{'process.env.NODE_ENV':'"development"'},logLevel:'silent'})
const css=bundle.outputFiles.find((f:any)=>f.path.endsWith('.css')).text+'\n'+readFileSync(path.join(web,'src/components/kids/papercut/paper-course-games.css'),'utf8')
const factory=JSON.parse(readFileSync(path.resolve(owner,'../../scripts/play/bundle/dev-channel/letter-island-release.manifest.json'),'utf8'))
const js=bundle.outputFiles.find((f:any)=>f.path.endsWith('.js')).text
const out=path.join(root,'output/island-one-r50',process.argv[2]||'base')
const origin='http://island-one.localhost', lock='D:/workspace/.play-browser.lock'
mkdirSync(out, { recursive: true })
for(let attempt=0;;attempt++){
  try {
    const fd=openSync(lock,'wx')
    writeFileSync(fd,JSON.stringify({owner:'play-papercut-r50',pid:process.pid}))
    closeSync(fd)
    break
  } catch(error) {
    if((error as NodeJS.ErrnoException).code!=='EEXIST'||attempt>=1200)throw error
    await new Promise(resolve=>setTimeout(resolve,500))
  }
}
let browser: any
const results: any[] = [], failures: string[] = [], errors: string[] = [], missing: string[] = [], writes: string[] = []
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'] })
  for(const [width,height] of [[1024,768],[1180,820]])for(const mode of ['gate','crane']){
    if(process.argv.includes('--gate-only')&&mode!=='gate')continue
    const course=factory.courses.find((c:any)=>c.id===(mode==='gate'?'big-small-day-5':'count-picnic-day-1'))
    if(course.activities.length!==6||String(course.revision)!=='1')throw Error('Lesson revision')
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:width===1024?'reduce':'no-preference'})
    page.setDefaultTimeout(30000)
    page.on('pageerror',(err:Error)=>errors.push(err.message))
    await page.route('**/*',async(route:any)=>{
      const url=new URL(route.request().url())
      if(route.request().method()!=='GET'||url.origin!==origin){writes.push(url.pathname);return route.abort()}
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>body{margin:0}*{box-sizing:border-box}'+css+'</style><div id="root"></div><script>window.lesson='+JSON.stringify(course)+';window.mode="'+mode+'";window.process={env:{NODE_ENV:"development"}}</script><script src="/test.js"></script>'})
      if(url.pathname==='/test.js')return route.fulfill({contentType:'text/javascript',body:js})
      // The receiving owner does not yet have the graphics branch's CSS dependencies.
      const local=path.resolve(web,'public','.'+url.pathname)
      const file=url.pathname.startsWith('/kids/papercut/')&&(css.includes(url.pathname)||url.pathname.startsWith('/kids/papercut/quality-r56/'))&&existsSync(local)
        ? local : path.resolve(owner,'public','.'+url.pathname)
      if(/^\/(kids|audio\/play-sfx)\//.test(url.pathname)&&existsSync(file))return route.fulfill({path:file})
      missing.push(url.pathname);return route.fulfill({status:404})
    })
    const snap=async(state:string)=>page.screenshot({path:path.join(out,width+'-'+mode+'-'+state+'.jpg'),quality:92})
    try{
      await page.goto(origin)
      const play=page.getByRole('button',{name:'Play',exact:true})
      await play.waitFor();await snap('start');await play.tap()
      const choices=page.locator(mode==='gate'?'.gb-hit:enabled':'button[aria-label$=" cargo"]:enabled')
      for(const state of ['choose','retry','hint']){
        await choices.first().waitFor()
        const labels=await choices.evaluateAll((els:HTMLElement[])=>els.map(e=>[e.ariaLabel,e.getBoundingClientRect().width,e.getBoundingClientRect().height]))
        // GateRound swaps the two slots after every miss. Cargo recomputes its order.
        const target=mode==='gate'?(await page.evaluate(()=>(window as any).goal) ^ Number(state==='retry')):labels.findIndex(([s]:string[])=>s==='one cargo')
        if(target<0||labels.length!==2||labels.some(([,w,h]:any[])=>w<64||h<64))throw Error(JSON.stringify(labels))
        if(mode==='gate' && state==='hint')await page.waitForTimeout(320)
        if(mode==='crane' && state==='hint' && await choices.nth(target).getAttribute('data-hint')!=='true')failures.push('Missing cargo hint')
        await snap(state)
        results.push({width,mode,state,labels,target,course:course.id})
        const box=await choices.nth(state==='hint'?target:1-target).boundingBox()
        if(!box) throw Error('missing touch bounds')
        const touch=await page.context().newCDPSession(page)
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]})
        await page.locator('[data-course-pressed]').waitFor({timeout:2000})
        await page.waitForTimeout(100)
        await snap(state+'-press')
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await touch.detach()
        if(await page.locator('[data-course-pressed]').count())throw Error('stuck press')
        if (mode==='crane') {
          const mark=state==='hint'?'[data-boats] > strong':'[data-boats] > div[data-side]'
          await page.locator(mark).waitFor({timeout:9000})
        } else await page.waitForTimeout(260)
        const result = await page.locator('[data-course-response]').getAttribute('data-course-response',{timeout:2000})
        if(result!==(state==='hint'?'placed':'retry'))throw Error('unexpected response '+result)
        await snap(state+'-reaction')
      }
      await choices.first().waitFor()
      await snap('next')
      const rest=await page.evaluate(()=>(window as any).rest)
      for (const [step,goal] of rest.entries()) {
        await choices.first().waitFor({timeout:60000})
        if(await page.locator('[data-course-response]').count()) throw Error('response carried over')
        const correct=mode==='gate'?choices.nth(goal):page.getByRole('button',{name:goal+' cargo',exact:true})
        await correct.focus()
        if(!await correct.evaluate((b:HTMLElement)=>b===document.activeElement))throw Error('keyboard focus')
        await page.keyboard.press('Enter')
        await page.locator('[data-course-response="placed"]').waitFor({timeout:4000})
        await snap('placed-'+step)
        await page.locator('[data-course-response]').waitFor({state:'detached',timeout:60000})
      }
      if(mode==='crane'){
        const done=page.getByRole('button',{name:'Done',exact:true})
        await done.waitFor({timeout:90000});await snap('end');await done.tap()
        await play.waitFor();await snap('exit')
      } else {
        await page.locator('.gb-root[data-phase="rest"]').waitFor({timeout:90000})
        await snap('end')
      }
      const finished=await page.evaluate(()=>(window as any).finished)
      if(finished!==1)throw Error('unexpected end count '+finished)
      const attempts=await page.evaluate(()=>(window as any).attempts)
      if(mode==='crane' && (!attempts.length||attempts[0].ask.goal!=='one'||attempts[0].picked!=='two'))failures.push('crane response')
      if(attempts.length!==rest.length+3||!attempts[0].firstTry||attempts[1].firstTry||!attempts[2].hinted||
         attempts.some((a:any,i:number)=>!a.heardFull||(mode==='gate'?a.right:a.picked===a.ask.goal)!==(i>=2))) throw Error('answer trail')
      results.push({width,mode,state:'complete',finished,attempts})
      await page.reload()
      await play.waitFor()
      if(await page.locator('[data-course-response],[data-course-pressed]').count())throw Error('stale entry')
      await snap('return')
      console.log(width,mode,attempts.length,finished)
    }catch(err){failures.push(width+' '+mode+' '+String(err).slice(0,220));await snap('error');console.log(failures,errors.slice(-2),missing.slice(-3))}
    await page.close()
  }
} finally {
  await browser?.close()
  if(existsSync(lock)&&JSON.parse(readFileSync(lock,'utf8')).pid===process.pid)unlinkSync(lock)
  writeFileSync(path.join(out,'results.json'),JSON.stringify({results,failures,errors,missing,writes},null,2))
  console.log({total:results.length,failures:failures.length,errors:errors.slice(0,3),missing:[...new Set(missing)].slice(0,5),writes})
  if(failures.length||errors.length||missing.length||writes.length)process.exitCode=1
}
