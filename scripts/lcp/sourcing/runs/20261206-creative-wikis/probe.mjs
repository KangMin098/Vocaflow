// scripts/lcp/sourcing/runs/20261206-creative-wikis/probe.mjs
// Bounded robots-only policy probes; no lists, articles, APIs, images or bodies.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const results=[]
for(const url of ['https://sxlaris.wikidot.com/robots.txt','https://wayward.wikidot.com/robots.txt']){
 try{
  const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (policy research; https://vocaflow.app)'},signal:AbortSignal.timeout(20000),redirect:'error'})
  const body=await r.text(),type=r.headers.get('content-type')||''
  const challenge=/text\/html/i.test(type)&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(body)
  const blocked=[401,403,429].includes(r.status)||challenge
  results.push({url,status:r.status,content_type:type,challenge,blocked,robots_text:r.ok&&!blocked?body:null})
 }catch(e){results.push({url,status:null,error:e.message,robots_text:null})}
 await new Promise(r=>setTimeout(r,1500))
}
fs.writeFileSync(path.join(dir,'robots.json'),JSON.stringify(results,null,2)+'\n')
console.log(JSON.stringify(results))
