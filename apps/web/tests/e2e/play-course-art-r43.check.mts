// apps/web/tests/e2e/play-course-art-r43.check.mts
/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated real-controller quality acceptance fixture. */
import { createRequire } from 'node:module'
import { readFileSync, existsSync, mkdirSync, writeFileSync, openSync, closeSync, unlinkSync } from 'node:fs'
import path from 'node:path'
const web = path.resolve(import.meta.dirname, '../..'), root = path.resolve(web, '../..'), req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test'), { build } = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
const factory = read('output/course-r43/current-factory.json').manifest
const accepted = new Set(['r43','r44','r45','r46','r48'].flatMap(version =>
  read('apps/web/src/lib/play-content/reviewed-phonics-pictures-'+version+'.generated.json').map((item:any)=>item.word)))
const books = new Set(read('art-src/game/quality-r42/word-books.json').books
  .filter((b:any)=>b.pages.every((p:any)=>p.holds.every(([word]:string[])=>accepted.has(word))))
  .map((b:any)=>b.id))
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
const mode = process.argv[2] || 'screens'
const extra = mode==='context'?read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r48.generated.json'):read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r46.generated.json')
const sceneSources = read('apps/web/src/lib/play-content/sentence-picture-sources.json')
const direct = mode === 'pictures' || mode === 'tomato'
const sentences = mode === 'sentences' || mode === 'sentences-final'
const targets: Record<string,string> = mode === 'tomato'?{'i3-l14-u3-day-4-activity-3':'i3-l14-u3-day-4-activity-3'}:mode === 'duet'?{'phone-0':'i3-l13-u3-day-1-activity-5'}:mode === 'pair'?read('art-src/game/quality-r54/targets.json'):mode === 'late'?read('art-src/game/quality-r50/targets.json'):mode === 'context'?read('art-src/game/quality-r48/targets.json'):mode === 'extra' ? read('art-src/game/quality-r46/targets.json') :
  direct ? Object.fromEntries(factory.courses.flatMap((c:any)=>c.activities.filter((a:any)=>a.kind==='sentence-picture').map((a:any)=>[a.id,a.id]))) :
  mode === 'new-art' ? {"draw":"i3-l12-u3-day-1-activity-1","write":"i3-l13-u2-day-1-activity-1","paint":"i3-l14-u1-day-5-activity-2","use":"i3-l13-u4-day-3-activity-2","skate":"i3-l13-u5-day-2-activity-2","open":"i3-l14-u6-day-1-activity-1","warm":"i3-l15-u2-day-5-activity-2","thank":"i3-l12-u1-day-3-activity-2","story":"i3-l12-u4-day-3-activity-2","time":"i3-l13-u2-day-3-activity-2","soft":"i3-l12-u5-day-3-activity-2"} :
  sentences ? Object.fromEntries(factory.courses.flatMap((c:any)=>c.activities.filter((a:any)=>a.kind==='sentence-blank').map((a:any)=>[a.id,a.id]))) :
  {"sing":"i3-l11-u4-day-3-activity-1","hike":"i3-l13-u4-day-3-activity-1","borrow":"i3-l14-u3-day-1-activity-1","compute":"i3-l13-u4-day-1-activity-5","fail":"i3-l14-u1-day-3-activity-1","hope":"i3-l13-u3-day-1-activity-1","like":"i3-l13-u2-day-1-activity-1","print":"i3-l12-u3-day-2-activity-3","sale":"i3-l13-u5-day-1-activity-5","history":"i3-l15-u5-day-2-activity-2","old":"i3-l14-u3-day-1-activity-5","hold":"i3-l14-u3-day-3-activity-1","see":"i3-l14-u6-day-4-activity-2","free":"i3-l14-u2-day-3-activity-1","look":"i3-l14-u4-day-1-activity-1","hard":"i3-l15-u1-day-1-activity-1","hurry":"i3-l15-u3-day-1-activity-1","power":"i3-l14-u5-day-1-activity-1","sing2":"i3-l11-u6-day-4-activity-2"}
if(mode==='duet'||mode==='pair'||mode==='late'||direct||sentences||mode==='context'||mode==='extra'||['priority','changes','new-art','sentences'].includes(process.argv[2]||'')){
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
const out = path.join(root, 'output/course-r43/r2', ['duet','tomato'].includes(mode)?mode+'-r56':mode), origin = 'http://quality-r41.localhost', lock = 'D:/workspace/.play-browser.lock'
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
  const remainingBooks = new Set<string>(read('art-src/game/quality-r51/books.json'))
  const previousBooks = new Set<string>(mode === 'more-books'
    ? read('art-src/game/quality-r47/wordbooks.json').ids : [])
  const items = Object.entries(selections).filter(([key, s]) => {
    if (mode === 'changes') return ['sing','sing2','hike'].includes(key)
    if (mode==='duet' || direct || sentences || ['pair','late','context','extra','priority','new-art'].includes(mode)) return !!targets[key]
    if (['words','entries','more-books'].includes(mode)) {
      return key.startsWith('word-i3-') && books.has(s.courseId) && !previousBooks.has(s.courseId)
    }
    if (mode === 'remaining') return key.startsWith('word-i3-') && remainingBooks.has(s.courseId)
    if (mode === 'edges') return ['repeat','word-change'].includes(key)
    if (mode === 'refit') return ['listen','repeat','odd-one-out','word-bingo','word-change','sentence-picture','picture-match'].includes(key)
    if (['screens','stage'].includes(mode)) return !targets[key] && s.activity.kind !== 'book'
    if (mode === 'story-final') return ['unit-fit-family-trip','unit-fit-together-review','unit-fit-sky-things'].includes(key)
    if (mode === 'stories') return !!s.expected
    return s.activity.kind !== 'book'
  })
  for (const [width,height] of [[1024,768],[1180,820]]) {
    if(mode==='entries'&&width!==1180)continue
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
    await Promise.all(Array.from({length:Math.min(4,items.length)},async()=>{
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
          const start=page.getByRole('button',{name:'안내 듣고 활동 시작',exact:true})
          await start.waitFor()
          const centre=await start.evaluate((el:HTMLElement)=>{
            const b=el.getBoundingClientRect(), x=b.x+b.width/2, y=b.y+b.height/2
            if (!el.contains(document.elementFromPoint(x,y))) throw Error('Covered invitation')
            return {x,y}
          })
          await page.touchscreen.tap(centre.x,centre.y)
          await page.waitForFunction(()=>!document.querySelector('[data-pc-held="true"],.pc-invite'))
          if(mode==='pair'||mode==='late'||mode==='edges'||mode==='context'||mode==='refit'||mode==='stage'&&["picture-card","initial","final","chant","sound-compare","rhyme-match","odd-one-out","missing-letter","read-pick","word-bingo","read-match","spell-pick","listen-order","word-sort","picture-match"].includes(s.activity.kind))await page.locator('.pc-root[data-phonics-material]').waitFor()
          if(['sentence-blank','sentence-picture','word-change'].includes(s.activity.kind))await page.locator('.pc-change-ready').waitFor()
          if(sentences){
            const words = await page.locator('.kids-answer').allTextContents()
            if(JSON.stringify(words)!==JSON.stringify(s.activity.choices.map((w:any)=>w.word)))failures.push(key+' incorrect labels')
            const invalid = await page.locator('.pc-sentence-option').evaluateAll((nodes:HTMLElement[])=>nodes.some(el=>{
              const b=el.getBoundingClientRect(), box=el.closest('button')!.getBoundingClientRect()
              return b.left<box.left||b.right>box.right||b.top<box.top||b.bottom>box.bottom
            }))
            if(invalid)failures.push(key+' clipped text')
          }
          let seenTarget=false
          const pages=s.activity.kind==='book'?s.activity.pages:[null]
          for(const [i,p] of (mode==='entries'?pages.slice(0,1):pages).entries()){
            if(p)await page.locator('.pb-page[data-page="'+i+'"]').waitFor()
            await page.evaluate(async()=>{
              await Promise.all([...document.images].map(img=>img.decode()))
              await Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))
            })
            if(p?.wordArt && i===0)await page.evaluate(async()=>{
              const moves=document.querySelector('.pb-pip')?.getAnimations({subtree:true})??[]
              await Promise.all(moves.filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))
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
              const scenes = [...document.querySelectorAll<HTMLImageElement>('.kids-choices .kids-scene-art img')].map(img=>img.getAttribute('src'))
              return {audioOnly:[...document.querySelectorAll('.pb-audio-only strong')].map(el=>el.textContent),scenes,backgrounds,src:image?.getAttribute('src'),line:document.querySelector('.pb-line')?.textContent?.trim(),bad,trail:document.querySelectorAll('.pc-foot').length}
            })
            if(direct){
              const expected = s.activity.choices.map((x:any)=>sceneSources.find((r:any)=>r.refs.includes(key)&&r.src===x.image&&r.alt===x.imageAlt)?.display||x.image)
              if(JSON.stringify(info.scenes)!==JSON.stringify(expected))failures.push(key+' scene mismatch')
            }
            if(mode==='pair' && info.backgrounds.some((s:string)=>s.endsWith('/reviewed-r54/'+key.split('-')[0]+'.webp')))seenTarget=true
            if(mode==='late'&&!info.backgrounds.some((s:string)=>s.endsWith('/reviewed-r50/late.webp')))failures.push(key+' missing late')
            if(mode==='context'&&info.backgrounds.includes(extra.find((r:any)=>r.word===key.replace('-listen','')).picture.src))seenTarget=true
            if(mode==='extra'&&!info.backgrounds.includes(extra.find((r:any)=>r.word===key).picture.src))failures.push(key+' missing new source')
            if(mode==='new-art'&&!info.backgrounds.some((url:string)=>url.endsWith('/reviewed-r45/'+key+'.webp')))failures.push(key+' artwork not visible')
            if(p?.wordArt && !info.backgrounds.length && !info.audioOnly.length) failures.push(key+' no word pictures')
            if(s.expected&&(info.src!==s.expected[i].src||info.line!==s.expected[i].text))failures.push(key+' page mismatch '+i)
            if(info.bad.length)failures.push(key+' '+width+' '+i+' '+info.bad)
            const file=width+'-'+key+'-'+(i+1)+'.jpg'
            await page.screenshot({path:path.join(out,file),quality:92,type:'jpeg'})
            files.push(file)
            results.push({key,width,i,file,...info})
            if(mode==='duet') {
              if(info.backgrounds.filter((url:string)=>url.endsWith('/reviewed-r54/phone.webp')).length!==2)failures.push('chant pair')
              if(!info.backgrounds.some((url:string)=>url.endsWith('/reviewed-r56/note.webp')))failures.push('chant note')
              for (const [index,word] of s.activity.words.entries()) {
                await page.locator('.play-exposure-cards button').nth(index).tap()
                const audio=await page.evaluate(()=>window.__reuseTest.audio)
                if(audio.at(-1)!==word.audio)failures.push('chant audio '+index)
              }
            }
            if(mode==='tomato'||s.activity.kind==='word-change'||(sentences&&key.includes('i3-l11-u4-day-5'))||(direct&&key==='i3-l11-u6-day-4-activity-1')){
              const sentence = sentences
              const answer = sentence?s.activity.target.word:s.activity.answer
              const options = s.activity.choices.map((x:any)=>sentence?x.word:direct?x.image:x.letter)
              const wrong=options.find((value:string)=>value!==answer)
              for(const [choice,state] of [[wrong,'retry'],[answer,'solved']]){
                const button=page.locator('.kids-choices .kids-answer').nth(options.indexOf(choice))
                await button.tap()
                await page.locator('.pc-change-ready[data-state="'+state+'"]').waitFor()
                if(sentence) {
                  const blank=await page.locator('.kids-sentence-text [data-blank]').textContent()
                  if(!blank?.includes(state==='retry'?'____':answer))failures.push(key+' incorrect sentence feedback')
                } else if(!direct) {
                const spelling=page.locator('.kids-change-prompt .kids-spelling')
                if(await spelling.textContent()!==(state==='retry'?s.activity.from.word:s.activity.target.word))failures.push(key+' wrong spelling')
                if(await spelling.evaluate((el:HTMLElement)=>el.offsetHeight>el.offsetWidth))failures.push(key+' wrapped spelling')
                }
                await page.evaluate(async()=>{await Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))})
                await page.screenshot({path:path.join(out,width+'-'+key+'-'+state+'.jpg'),quality:92,type:'jpeg'})
              }
              await page.locator('.kids-next').tap()
              const attempt=await page.evaluate(()=>window.__reuseTest.attempts[0])
              if(attempt.firstCorrect!==false||attempt.firstResponse?.[0]!==wrong)failures.push(key+' first answer')
            }
            if(mode==='remaining'){
              const spots=page.locator('.pb-spot')
              if(await spots.count()!==p.hotspots.length || info.audioOnly.length+info.backgrounds.length!==p.hotspots.length)failures.push(key+' incomplete page '+i)
              for(const [at,spot] of p.hotspots.entries()){
                const before=await page.evaluate(()=>window.__reuseTest.audio.length)
                await spots.nth(at).tap()
                const actual=await page.evaluate(()=>window.__reuseTest.audio)
                if(actual.length!==before+1 || actual[before]!==p.words[spot.wordIndex].audio)failures.push(key+' audio '+i+' '+at)
              }
            }
            if(mode==='entries'){
              const before=await page.evaluate(()=>window.__reuseTest.audio.length)
              await page.locator('.pb-spot').first().tap()
              await page.waitForFunction((n:number)=>window.__reuseTest.audio.length>n,before,{timeout:2500})
            }else if(p){
              await page.locator('.pb-tools .kids-next').tap()
              await page.waitForFunction((n:number)=>window.__reuseTest.pages.includes(n),i)
            }
          }
          if((mode==='context'||mode==='pair')&&!seenTarget)failures.push(key+' missing lesson image')
          if(mode!=='entries'&&s.activity.kind==='book')await page.waitForFunction(()=>window.__reuseTest.attempts.length===1)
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
