// apps/web/tests/e2e/play-art-runtime.check.ts
/* eslint-disable @typescript-eslint/no-explicit-any -- Read-only browser evidence for real client component fixtures. */
// node --experimental-strip-types tests/e2e/play-art-runtime.check.ts
// No app server, credentials, database or Storage connection. Every non-GET is blocked.
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'

const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const { build } = requireWeb(requireWeb.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const base = 'http://play-art.localhost', out = path.join(root, 'output/play-art-runtime/r24')
const stageFilter = process.argv.find(arg => arg.startsWith('--stages='))?.slice('--stages='.length).split(',')
mkdirSync(out, { recursive: true })
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const actions=Object.fromEntries(['guide','scope','output-confirmation','monthly-collection','today-book'].map(n=>[`@/app/kids/_data/${n}-actions`,path.join(import.meta.dirname,'fixtures/play-server-actions.ts')]))
const bundle = await build({ entryPoints: [path.join(import.meta.dirname, 'fixtures/play-art-runtime-entry.tsx')], outfile: 'art.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { ...actions, '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'silent' })
const serverOnly=Object.keys(bundle.metafile.inputs).find((p:string)=>p.replace(/\\/g,'/').endsWith('/server-only/index.js'))
if(serverOnly)throw Error('Fixture imports a server module: '+Object.entries(bundle.metafile.inputs).filter(([,v]:any)=>v.imports.some((i:any)=>i.path===serverOnly)).map(([p])=>p).join(','))
if(process.argv.includes('--bundle-check')){console.log('Read-only client fixture bundle passed');process.exit(0)}
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ['kids.css','kids-tablet.css','play-motion.css'].map(f => readFileSync(path.join(web,'src/components/kids',f),'utf8')).join('\n') + bundle.outputFiles.filter((f: any) => f.path.endsWith('.css')).map((f: any) => f.text).join('\n')
const js = bundle.outputFiles.find((f: any) => f.path.endsWith('.js')).text
const original = JSON.parse(readFileSync(path.join(root,'art-src/game/judge/codex-r23/input-initial.json'),'utf8'))
const cardData = Object.fromEntries(original.cards.filter((c:any)=>c.crop).map((c:any)=>[c.word,{src:'/kids/media/phonics-island/'+path.basename(c.image),x:c.crop[0]/200,y:c.crop[1]/200,columns:4,rows:4}]))
const html = `<html><head><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.process={env:{NODE_ENV:'development'}};window.__playArtCards=${JSON.stringify(cardData)};</script><script>${js.replace(/<\/script/g,'<\\/script')}</script></body></html>`
const lock = 'D:/workspace/.play-browser.lock'
const fd = openSync(lock, 'wx'); writeFileSync(fd, JSON.stringify({ owner: 'play-art-runtime-r24', pid: process.pid, started: new Date().toISOString() })); closeSync(fd)
const failures: string[] = [], writes: string[] = [], missing: string[] = [], errors: string[] = [], results: any[] = []
let browser: any
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu'] })
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, reducedMotion: 'reduce', hasTouch: true })
  await ctx.route('**/*', (route: any) => {
    const req = route.request(), url = new URL(req.url())
    if (req.method() !== 'GET') { writes.push(req.method()+' '+url.pathname); return route.abort() }
    if (url.origin !== base) return route.abort()
    if (url.pathname === '/__art') return route.fulfill({ contentType:'text/html', body:html })
    const file = path.resolve(web, 'public', '.'+decodeURIComponent(url.pathname))
    if (!file.startsWith(path.join(web,'public')+path.sep) || !existsSync(file)) { if (/\.(webp|png|svg|woff2?)$/.test(url.pathname)) missing.push(url.pathname); return route.fulfill({ status:404, body:'' }) }
    const types: Record<string,string> = { '.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json','.wav':'audio/wav' }
    return route.fulfill({ contentType:types[path.extname(file)]??'application/octet-stream',body:readFileSync(file) })
  })
  const page = await ctx.newPage()
  page.on('pageerror',(e: any)=>errors.push(String(e)))
  const open = async (hash: string) => { await page.goto(`${base}/__art?play_gameart=on&location=${encodeURIComponent(hash)}#${hash}`); await page.locator('[data-art-location]').waitFor({state:'attached'}) }
  const snap = async (name: string) => { await page.screenshot({ path:path.join(out,name.replace(/[^a-zA-Z0-9_-]/g,'-')+'.png') }) }

  // Actual BookActivity -> PaperBook, advancing through every accepted page.
  const stories = JSON.parse(readFileSync(path.join(web,'src/lib/play-content/reviewed-story-art.generated.json'),'utf8'))
  for (const [id,pages] of (stageFilter ? [] : Object.entries(stories)) as [string,any[]][]) {
    await open(`book/${id}/1`)
    for (let i=0;i<pages.length;i++) {
      const expected=pages[i].src
      await page.waitForFunction((src: string)=>{const im=document.querySelector('.pb-picture') as HTMLImageElement|null;return im?.getAttribute('src')===src&&im.complete&&im.naturalWidth>0},expected,{timeout:20000})
      const box=await page.locator('.pb-picture').boundingBox()
      const ok=box&&box.width>=300&&box.height>=200&&box.x>=0&&box.y>=0&&box.x+box.width<=1181&&box.y+box.height<=821
      results.push({kind:'book',id,page:i+1,src:expected,inView:!!ok})
      if(!ok)failures.push(`${id}/p${i+1} out of view`)
      if(i===0||id==='unit-fit-snack-party'||id==='unit-fit-island-review')await snap(`${id}-p${i+1}`)
      if(i+1<pages.length)await page.getByRole('button',{name:'다음 장면',exact:true}).click()
    }
  }

  const manifest=JSON.parse(readFileSync(path.join(root,'art-src/game/delivery-r23.json'),'utf8'))
  const pics=manifest.groups.filter((g:any)=>g.kind==='cards'&&g.id.startsWith('pic:')).map((g:any)=>g.id.slice(4))
  const cards=['grow','try','cross','travel','pretty','dry','bright','brave','spaghetti','swim','stand','smile','speak','study','start','stop','teacher','colour','birthday','beautiful','crocodile','goat','turtle','hen','tortoise','mango','angry','butterfly','snail','horn','crow','feather','pumpkin','firefly','creature','coconut','sparrow','golden','trunk','eagle','bicycle','kitten','bucket','warthog','yard','hungry','farmer']
  for(const [kind,words]of (stageFilter ? [] : [['cards',cards],['pics',pics]]) as [string,string[]][])for(let i=0;i<words.length;i+=8){
    const list=words.slice(i,i+8);await open(kind+'/'+list.join(','));await page.waitForTimeout(200)
    const boxes=await page.locator('[data-art-word] .kids-word-picture').evaluateAll((els:any[])=>els.map(el=>{const s=getComputedStyle(el),b=el.getBoundingClientRect();return{image:s.backgroundImage,position:s.backgroundPosition,visible:b.width>0&&b.height>0&&b.bottom<=innerHeight}}))
    if(boxes.length!==list.length||boxes.some((b:any)=>!b.visible||b.image==='none'||b.position.includes('NaN')))failures.push(kind+' '+i+' missing crop')
    results.push({kind,words:list,boxes});await snap(kind+'-'+i)
  }
  const stages=[...['horse','cow','bird','fish','mouse','cat','dog','bear'].map(n=>'animal/'+n),...['pip','hedgehog','frog','squirrel','penguin','owl'].map(n=>'rig/'+n),...['bus','taxi','van','truck','train','bike','boat'].map(n=>'ride/'+n),...['banana','carrot','apple','pizza','cookie','candy','meat','hamburger','grape','potato','doughnut'].map(n=>'snack/'+n),...['elephant','bee','duck','lion','fox','pig','puppy','tiger','rabbit','monkey','bat'].map(n=>'beast/'+n),...[1,2,3,4,5,6].map(n=>'unit/'+n)]
  for(const stage of stages){
    if(stageFilter && !stageFilter.includes(stage)) continue
    await open(stage)
    await page.waitForFunction(()=>window.__playArtCheck?.ready||window.__playArtCheck?.fallback,{timeout:30000})
    const status=await page.evaluate(()=>window.__playArtCheck)
    if(status.fallback)failures.push(stage+': '+status.fallback)
    // The animal enters at 960 ms and acts at 1800 ms; a first-frame capture misses it.
    await page.waitForTimeout(stage.startsWith('rig/') ? 450 : 2700)
    if(!await page.locator('canvas').count())failures.push(stage+' no canvas')
    results.push({kind:'stage',id:stage,...status});await snap(stage)
  }
  for(const kind of ['home','map','complete','today','choices','meet','retell','readaloud'].filter(kind=>!stageFilter||stageFilter.includes(kind))){
    await open(kind);await page.waitForTimeout(kind==='complete'?2700:500)
    const images=await page.locator('img').evaluateAll((imgs:any[])=>imgs.filter(im=>im.getBoundingClientRect().width>0).map(im=>({src:im.getAttribute('src'),loaded:im.complete&&im.naturalWidth>0})))
    if(images.some((im:any)=>!im.loaded))failures.push(kind+' image not loaded')
    results.push({kind,images});await snap(kind)
  }
  // Decode every derived image with the browser, including pages/cards not shown in a screenshot.
  const runtime=JSON.parse(readFileSync(path.join(root,'art-src/game/runtime-r24.json'),'utf8'))
  const urls=runtime.outputs.filter((r:any)=>r.file.startsWith('apps/web/public/')&&/\.(webp|png)$/.test(r.file)).map((r:any)=>'/'+r.file.slice('apps/web/public/'.length))
  const decoded=await page.evaluate(async(urls:string[])=>{const out=[];for(const src of urls){const im=new Image();im.src=src;try{await im.decode();out.push({src,w:im.naturalWidth,h:im.naturalHeight})}catch{out.push({src,w:0,h:0})}}return out},urls)
  failures.push(...decoded.filter((v:any)=>!v.w||!v.h).map((v:any)=>v.src+' decode failed'))
  if(writes.length||missing.length||errors.length)failures.push('network writes, missing media or runtime errors')
  writeFileSync(path.join(out,stageFilter?'results-stages.json':'results.json'),JSON.stringify({viewport:{width:1180,height:820},fixtureOnly:true,dbWrites:0,storageWrites:0,writes,missing,errors,decoded,results,failures,entry_sha256:createHash('sha256').update(readFileSync(path.join(import.meta.dirname,'fixtures/play-art-runtime-entry.tsx'))).digest('hex')},null,2))
  console.log(JSON.stringify({bookPages:results.filter(r=>r.kind==='book').length,stages:stages.length,decoded:decoded.length,failures,writes: writes.length,missing:missing.length,errors:errors.length}))
  if(failures.length)process.exitCode=1
} catch(error) {
  const page=browser?.contexts()[0]?.pages()[0]
  if(page){await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});writeFileSync(path.join(out,'failure.html'),await page.content().catch(()=>''))}
  writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:String(error),errors,missing,writes,results},null,2))
  console.error(JSON.stringify({errors,missing,writes}))
  throw error
} finally {
  if(browser)await browser.close()
  if(existsSync(lock)&&JSON.parse(readFileSync(lock,'utf8')).pid===process.pid)unlinkSync(lock)
}
