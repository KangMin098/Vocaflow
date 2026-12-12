// scripts/lcp/sourcing/runs/20261206-stackexchange/probe.mjs
// Robots only. Never fetches question/answer bodies, API post records or dumps.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const results=[]
for(const url of ['https://stackexchange.com/robots.txt','https://stackoverflow.com/robots.txt','https://api.stackexchange.com/robots.txt','https://data.stackexchange.com/robots.txt']){
 try{
  const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (policy research; https://vocaflow.app)'},redirect:'error',signal:AbortSignal.timeout(20000)})
  const body=await r.text(),type=r.headers.get('content-type')||''
  const challenge=/text\/html/i.test(type)&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(body)
  const blocked=[401,403,429].includes(r.status)||challenge
  results.push({url,status:r.status,content_type:type,blocked,challenge,robots_text:r.ok&&!blocked?body:null})
 }catch(e){results.push({url,status:null,error:e.message,robots_text:null})}
 await new Promise(r=>setTimeout(r,1500))
}
fs.writeFileSync(path.join(dir,'robots.json'),JSON.stringify(results,null,2)+'\n')
console.log(JSON.stringify(results.map(r=>({...r,robots_text:r.robots_text?{chars:r.robots_text.length,all_disallow:/Disallow:\s*\/\s*(?:\n|$)/.test(r.robots_text)}:null}))))
