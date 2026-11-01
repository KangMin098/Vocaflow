// 원본: AI-Control runtime/execution-coordinator/librivox-error-repro (repro.mjs f2ea7394…08ff · inactive-ended.mjs a631d34a…a6c3) — 경로 · 결과 파일명만 바꾼 사본
// One bounded acceptance-3 reproduction against the implementer's already built actual-component fixture.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const here=dirname(fileURLToPath(import.meta.url))
const req=createRequire('D:/workspace/Vocaflow-main-serving/apps/web/package.json')
const {chromium}=req('@playwright/test')
const dist='D:/workspace/vocaflow-diagnostic-unknown-words/output/claude-team/librivox-playback-recovery/harness/dist'
const server=createServer((q,s)=>{const p=new URL(q.url,'http://x').pathname;try{const f=resolve(dist,p==='/'?'index.html':p.slice(1));s.writeHead(200,{'content-type':({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[extname(f)]??'application/octet-stream'});s.end(readFileSync(f))}catch{s.writeHead(404);s.end()}})
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch();const page=await browser.newPage();const errors=[]
page.on('pageerror',e=>errors.push(String(e)))
await page.addInitScript(()=>{
  window.__plays=[]
  const P=HTMLMediaElement.prototype
  Object.defineProperty(P,'paused',{configurable:true,get(){return this.__paused??true}})
  P.play=function(){window.__plays.push(this.getAttribute('src'));this.__paused=false;this.dispatchEvent(new Event('play'));return Promise.resolve()}
  P.pause=function(){this.__paused=true;this.dispatchEvent(new Event('pause'))}
  P.load=function(){}
})
await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
try{
  await page.goto(origin+'/');await page.waitForSelector('audio',{state:'attached'})
  await page.getByRole('button',{name:'재생',exact:true}).last().click()
  await page.locator('#h-src-browser').evaluate(e=>e.click())
  await page.waitForTimeout(30)
  const before=await page.evaluate(()=>({plays:[...window.__plays],src:document.querySelector('audio').getAttribute('src')}))
  await page.locator('audio').evaluate(e=>e.dispatchEvent(new Event('ended')))
  await page.waitForTimeout(50)
  const after=await page.evaluate(()=>({plays:[...window.__plays],src:document.querySelector('audio').getAttribute('src')}))
  const result={actualComponentFixture:dist,case:'active native play, switch to browser source, queued ended from old native playback',before,after,nativePlayRestarted:after.plays.length>before.plays.length,errors,media:'synthetic, no real audio/Auth/DB'}
  writeFileSync(resolve(here,'root-inactive-ended-final-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2))
}finally{await browser.close();server.close()}
