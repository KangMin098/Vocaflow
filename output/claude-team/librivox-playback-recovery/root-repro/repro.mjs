// 원본: AI-Control runtime/execution-coordinator/librivox-error-repro (repro.mjs f2ea7394…08ff · inactive-ended.mjs a631d34a…a6c3) — 경로 · 결과 파일명만 바꾼 사본
// Isolated read-only product reproduction: actual FloatingAudioPlayer, synthetic media only.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const web = resolve(here, '../../../../apps/web') // 이 worktree 의 최종 소스
const requireWeb = createRequire(resolve(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const viteRequire = createRequire(requireWeb.resolve('vitest/package.json'))
const esbuild = createRequire(viteRequire.resolve('vite'))('esbuild')
const sourcePath = resolve(web, 'src/components/workspace/FloatingAudioPlayer.tsx')
const entry = `import React from 'react'; import {createRoot} from 'react-dom/client';
import {FloatingAudioPlayer} from '@/components/workspace/FloatingAudioPlayer';
const parts=[{url:'/synthetic-a.mp3',title:'A',reader:'Synthetic',secs:30},{url:'/synthetic-b.mp3',title:'B',reader:'Synthetic',secs:30}];
const audio={...parts[0],parts,librivoxUrl:null,consistency:'solo',sectionNumber:1,sectionCount:1};
createRoot(document.getElementById('root')).render(<FloatingAudioPlayer sentences={[]} isVisible={true} source="librivox" onSourceChange={()=>{}} onClose={()=>{}} chapterAudio={audio}/>);`
const ttsDouble = `const n=()=>{};const t={state:{state:'idle',mode:'all',rate:1,totalSentences:0,currentSentenceIdx:0,currentText:'',repeatCountdown:null,repeatTotalSec:0},stop:n,pause:n,resume:n,playFromMode:n,setMode:n,setRate:n,stepReplay:n,stepAdvance:n,prevSentence:n,nextSentence:n};export const useTTS=()=>t;`
const out = await esbuild.build({ stdin:{contents:entry,resolveDir:web,loader:'jsx'},bundle:true,write:false,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"development"'},nodePaths:[resolve(web,'node_modules')],plugins:[{name:'readonly-doubles',setup(b){
  b.onResolve({filter:/tts-controller$/},()=>({path:'tts',namespace:'double'}))
  b.onResolve({filter:/VoicePickerPopover$/},()=>({path:'voice',namespace:'double'}))
  b.onLoad({filter:/.*/,namespace:'double'},a=>({contents:a.path==='tts'?ttsDouble:'export const VoicePickerPopover=()=>null;',loader:'jsx',resolveDir:web}))
  b.onResolve({filter:/^@\//},a=>b.resolve('./src/'+a.path.slice(2),{resolveDir:web,kind:a.kind}))
}}]})
const html='<!doctype html><html><body><div id="root"></div><script>'+out.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script></body></html>'
const server=createServer((q,s)=>{if(q.url!=='/'){s.writeHead(404);s.end();return}s.writeHead(200,{'content-type':'text/html'});s.end(html)})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch()
const results=[]
try {
  for(const scenario of ['manual-reject','native-error','auto-next-reject']){
    const page=await browser.newPage();const errors=[];const external=[]
    page.on('pageerror',e=>errors.push(String(e)))
    await page.route('**/*',r=>r.request().url()===origin+'/'?r.continue():(external.push(r.request().url()),r.abort()))
    await page.addInitScript(()=>{
      window.__plays=0
      HTMLMediaElement.prototype.play=function(){window.__plays++;return Promise.reject(new DOMException('Synthetic playback rejected','NotAllowedError'))}
      HTMLMediaElement.prototype.pause=function(){}
    })
    await page.goto(origin+'/')
    await page.waitForSelector('audio',{state:'attached'})
    await page.waitForTimeout(50)
    if(scenario==='manual-reject') await page.getByRole('button',{name:'재생',exact:true}).last().click()
    if(scenario==='native-error') await page.locator('audio').evaluate(a=>a.dispatchEvent(new Event('error')))
    if(scenario==='auto-next-reject') await page.locator('audio').evaluate(a=>a.dispatchEvent(new Event('ended')))
    await page.waitForTimeout(80)
    results.push({scenario,plays:await page.evaluate(()=>window.__plays),pageErrors:errors,visibleErrorText:await page.getByText(/재생하지 못|재생.*실패|다시 눌러/).count(),visibleStatus:await page.locator('[role="status"],[role="alert"]').allTextContents(),externalRequests:external})
    await page.close()
  }
} finally {await browser.close();server.close()}
const result={source:sourcePath,sourceSha256:createHash('sha256').update(readFileSync(sourcePath)).digest('hex'),actualComponent:true,auth:false,db:false,audioNetwork:false,results}
writeFileSync(resolve(here,'root-repro-final-result.json'),JSON.stringify(result,null,2))
console.log(JSON.stringify(result,null,2))
