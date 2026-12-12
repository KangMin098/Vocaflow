// scripts/lcp/sourcing/runs/20261206-cc-diff-mozilla/probe.mjs
// Robots-only grouped policy check; no lists, feeds, posts, media or APIs.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const out=[]
for(const url of ['https://creativecommons.org/robots.txt','https://diff.wikimedia.org/robots.txt','https://blog.mozilla.org/robots.txt']){
 try{
  const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (policy research; https://vocaflow.app)'},redirect:'error',signal:AbortSignal.timeout(20000)})
  const body=await r.text(),type=r.headers.get('content-type')||''
  const challenge=/text\/html/i.test(type)&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(body)
  const blocked=[401,403,429].includes(r.status)||challenge
  out.push({url,status:r.status,content_type:type,blocked,challenge,robots_text:r.ok&&!blocked?body:null})
 }catch(e){out.push({url,status:null,error:e.message,robots_text:null})}
 await new Promise(r=>setTimeout(r,1500))
}
fs.writeFileSync(path.join(dir,'robots.json'),JSON.stringify(out,null,2)+'\n')
console.log(JSON.stringify(out))
