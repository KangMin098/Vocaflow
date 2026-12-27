// apps/web/tests/e2e/play-course-art-r43.check.mts
/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated real-controller quality acceptance fixture. */
import { createRequire } from 'node:module'
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..'), req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test'), { build } = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
const factory = read('output/course-r43/current-factory.json').manifest
const sharp = req('sharp')
const stories = read('apps/web/src/lib/play-content/reviewed-story-art.generated.json')
const legacy = req('typescript').transpileModule(readFileSync(path.join(web,'src/components/kids/papercut/story-books.ts'),'utf8'),{compilerOptions:{module:req('typescript').ModuleKind.CommonJS}}).outputText
const data:any = {}
new Function('exports',legacy)(data)
const selections: Record<string,any> = {}
for (const course of factory.courses) for (const [index,activity] of course.activities.entries()) {
  const key=activity.kind==='book' ? 'word-'+course.id : activity.kind
  if (!selections[key]) selections[key]={activity,activities:course.activities,index,courseId:course.id,unitId:course.unitId}
}
for(const [id,pages] of Object.entries({...Object.fromEntries(data.STORY_BOOKS.map((b:any)=>[b.id,b.pages])),...stories}) as [string,any[]][]){
 const activity={id,kind:'book',instruction:'',instructionAudio:'',pages:pages.map((p,i)=>({image:stories[id]?'/own-stories/'+id+'/p'+(i+1)+'.webp':p.src,imageAlt:p.text,audio:'',wordArt:false,words:[],hotspots:[],line:{text:p.text,cues:[]}}))}
 const base=Object.values(selections).find((s:any)=>s.activity.kind==='book')
 selections[id]={...base,activity,expected:pages,activities:base.activities.map((a:any)=>a.kind==='book'?activity:a)}
}
const targets:Record<string,string>={"sing":"i3-l11-u4-day-3-activity-1","hike":"i3-l13-u4-day-3-activity-1","borrow":"i3-l14-u3-day-1-activity-1","compute":"i3-l13-u4-day-1-activity-5","fail":"i3-l14-u1-day-3-activity-1","hope":"i3-l13-u3-day-1-activity-1","like":"i3-l13-u2-day-1-activity-1","print":"i3-l12-u3-day-2-activity-3","sale":"i3-l13-u5-day-1-activity-5","history":"i3-l15-u5-day-2-activity-2","old":"i3-l14-u3-day-1-activity-5","hold":"i3-l14-u3-day-3-activity-1","see":"i3-l14-u6-day-4-activity-2","free":"i3-l14-u2-day-3-activity-1","look":"i3-l14-u4-day-1-activity-1","hard":"i3-l15-u1-day-1-activity-1","hurry":"i3-l15-u3-day-1-activity-1","power":"i3-l14-u5-day-1-activity-1","sing2":"i3-l11-u6-day-4-activity-2"}
if(['priority','changes'].includes(process.argv[2]||'')){
 for(const [key,id] of Object.entries(targets)){
  const course=factory.courses.find((c:any)=>c.activities.some((a:any)=>a.id===id))
  const index=course.activities.findIndex((a:any)=>a.id===id)
  selections[key]={activity:course.activities[index],activities:course.activities,index,courseId:course.id,unitId:course.unitId}
 }
}
const shim = path.join(import.meta.dirname, 'fixtures/kids-curriculum-shims.tsx')
const bundle = await build({ absWorkingDir: root, entryPoints: [path.join(import.meta.dirname, 'fixtures/play-quality-r41-r2-entry.tsx')], outfile: 'quality.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@/app/kids/_data/output-confirmation-actions': path.join(import.meta.dirname, 'fixtures/play-output-forbidden.ts'), '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', REUSE_ACTIVITIES: 'window.selected', REUSE_WORDS: '[]' }, logLevel: 'silent' })
if (Object.keys(bundle.metafile.inputs).some(file => file.replaceAll('\\', '/').endsWith('/server-only/index.js'))) throw Error('Server code in isolated preview')
const css = readFileSync(path.join(root, 'packages/design-tokens/src/tokens.css'), 'utf8') + ["kids.css","kids-tablet.css","kids-guardian.css","kids-delight.css","kids-world.css","play-board.css","kids-course-trail.css","kids-home-dock.css","play-library.css","play-screens.css","play-landscape.css","play-motion.css","play-rotate.css"].map(file => readFileSync(path.join(web, 'src/components/kids', file), 'utf8')).join('\n') + bundle.outputFiles.filter((file: any) => file.path.endsWith('.css')).map((file: any) => file.text).join('\n')
const js = bundle.outputFiles.find((file: any) => file.path.endsWith('.js')).text
const html = (key:string) => `<html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.selected=${JSON.stringify({[key]:selections[key]})};window.process={env:{NODE_ENV:'development'}};</script><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
const out = path.join(root, 'output/course-r43/r2', process.argv[2]||'screens'), origin = 'http://quality-r41.localhost', lock = 'D:/workspace/.play-browser.lock'
mkdirSync(out, { recursive: true })
for(let attempt=0;;attempt++){
  try {
    const fd=openSync(lock,'wx')
    writeFileSync(fd,JSON.stringify({owner:'play-papercut-r43',pid:process.pid}))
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
  browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'] })
  const mode = process.argv[2] || 'screens'
  const items = Object.entries(selections).filter(([key,s]) => mode==='changes'?['sing','sing2','hike'].includes(key):mode==='priority'?!!targets[key]:mode==='screens'?!targets[key]&&s.activity.kind!=='book':mode==='story-final'?['unit-fit-family-trip','unit-fit-together-review','unit-fit-sky-things'].includes(key):mode==='stories'?!!s.expected:mode==='words'?key.startsWith('word-')&&read('art-src/game/quality-r42/word-books.json').books.some((b:any)=>b.id===s.courseId&&b.pages.every((p:any)=>!p.holds.length)):s.activity.kind!=='book')
  for (const [width,height] of [[1024,768],[1180,820]]) {
    const context=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:width===1024?'reduce':'no-preference'})
    await context.route('**/*',(route:any)=>{
      const request=route.request(),url=new URL(request.url())
      if(request.method()!=='GET'){writes.push(url.pathname);return route.abort()}
      if(url.origin!==origin)return route.abort()
      if(url.pathname==='/__quality')return route.fulfill({contentType:'text/html',body:html(url.searchParams.get('case')!)})
      const file=path.resolve(web,'public','.'+decodeURIComponent(url.pathname))
      if(!file.startsWith(path.join(web,'public')+path.sep)||!existsSync(file)){missing.push(url.pathname);return route.abort()}
      return route.fulfill({body:readFileSync(file),contentType:({'.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.wav':'audio/wav'} as Record<string,string>)[path.extname(file)]||'application/octet-stream'})
    })
    const queue=[...items]
    await Promise.all(Array.from({length:2},async()=>{
      const page=await context.newPage()
      page.setDefaultTimeout(5000)
      page.on('pageerror',(error:any)=>errors.push(String(error)))
      while(queue.length){
        const [key,s]=queue.shift()!
        const files:string[]=[]
        try{
          await page.goto(origin+'/__quality?case='+key+'&play_gameart=on')
          await page.locator('.pc-root[data-course-material]').waitFor()
          if(await page.evaluate(()=>document.characterSet)!=='UTF-8') throw Error('Encoding mismatch')
          await page.getByRole('button',{name:'안내 듣고 활동 시작',exact:true}).tap()
          await page.waitForFunction(()=>!document.querySelector('[data-pc-held="true"],.pc-invite'))
          if(s.activity.kind==='word-change')await page.locator('.pc-change-ready').waitFor()
          const pages=s.activity.kind==='book'?s.activity.pages:[null]
          for(const [i,p] of pages.entries()){
            if(p)await page.locator('.pb-page[data-page="'+i+'"]').waitFor()
            await page.evaluate(async()=>{
              await Promise.all([...document.images].map(img=>img.decode()))
              await Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))
            })
            const info=await page.evaluate(async()=>{
              const backgrounds = [...document.querySelectorAll<HTMLElement>('.kids-word-picture')].map(el=>el.style.backgroundImage.split('"')[1])
              await Promise.all(backgrounds.map(src=>{const img=new Image();img.src=src;return img.decode()}))
              await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
              const image=document.querySelector<HTMLImageElement>('.pb-picture')
              const controls=[...document.querySelectorAll<HTMLElement>('.pb-tools button,.pb-spot,.kids-answer')]
              const bad=controls.filter(el=>{
                const b=el.getBoundingClientRect()
                return b.width>0&&(b.left<0||b.top<0||b.right>innerWidth+1||b.bottom>innerHeight+1||b.width<63||b.height<63||!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
              }).map(el=>el.className)
              return {backgrounds,src:image?.getAttribute('src'),line:document.querySelector('.pb-line')?.textContent?.trim(),bad,trail:document.querySelectorAll('.pc-foot').length}
            })
            if(p?.wordArt && !info.backgrounds.length) failures.push(key+' no word pictures')
            if(s.expected&&(info.src!==s.expected[i].src||info.line!==s.expected[i].text))failures.push(key+' page mismatch '+i)
            if(info.bad.length)failures.push(key+' '+width+' '+i+' '+info.bad)
            const file=width+'-'+key+'-'+(i+1)+'.jpg'
            await page.screenshot({path:path.join(out,file),quality:92,type:'jpeg'})
            files.push(file)
            results.push({key,width,i,file,...info})
            if(s.activity.kind==='word-change'){
              const wrong=s.activity.choices.find((x:any)=>x.letter!==s.activity.answer).letter
              for(const [choice,state] of [[wrong,'retry'],[s.activity.answer,'solved']]){
                const button=page.getByRole('button',{name:'글자 '+choice,exact:true})
                await button.tap()
                await page.locator('.kids-word-change[data-state="'+state+'"]').waitFor()
                const spelling=page.locator('.kids-change-prompt .kids-spelling')
                if(await spelling.textContent()!==(state==='retry'?s.activity.from.word:s.activity.target.word))failures.push(key+' wrong spelling')
                if(await spelling.evaluate((el:HTMLElement)=>el.offsetHeight>el.offsetWidth))failures.push(key+' wrapped spelling')
                await page.evaluate(async()=>{await Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))})
                await page.screenshot({path:path.join(out,width+'-'+key+'-'+state+'.jpg'),quality:92,type:'jpeg'})
              }
              await page.locator('.kids-next').tap()
              const attempt=await page.evaluate(()=>window.__reuseTest.attempts[0])
              if(attempt.firstCorrect!==false||attempt.firstResponse?.[0]!==wrong)failures.push(key+' first answer')
            }
            if(p){
              await page.locator('.pb-tools .kids-next').tap()
              await page.waitForFunction((n:number)=>window.__reuseTest.pages.includes(n),i)
            }
          }
          if(s.activity.kind==='book')await page.waitForFunction(()=>window.__reuseTest.attempts.length===1)
        }catch(err){failures.push(width+' '+key+' '+String(err).slice(0,210))}
        if(files.length>1){
          const tiles=await Promise.all(files.map(async(file,i)=>({input:await sharp(path.join(out,file)).resize(400,300,{fit:'contain'}).toBuffer(),left:i%3*400,top:Math.floor(i/3)*300})))
          await sharp({create:{width:1200,height:Math.ceil(files.length/3)*300,channels:3,background:'#222'}}).composite(tiles).jpeg({quality:92}).toFile(path.join(out,width+'-'+key+'.jpg'))
        }
      }
    }))
    await context.close()
    console.log(width,results.length,failures.slice(0,2))
  }
} finally {
  await browser?.close()
  if(existsSync(lock)&&JSON.parse(readFileSync(lock,'utf8')).pid===process.pid)unlinkSync(lock)
  writeFileSync(path.join(out,'results.json'),JSON.stringify({results,failures,errors,missing,writes},null,2))
  console.log({total:results.length,failures:failures.length,errors:errors.slice(0,3),missing:[...new Set(missing)].slice(0,5),writes})
  if(failures.length||errors.length||missing.length||writes.length)process.exitCode=1
}
