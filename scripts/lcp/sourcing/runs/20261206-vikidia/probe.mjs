// scripts/lcp/sourcing/runs/20261206-vikidia/probe.mjs
// robots/terms eligibility only; no article bodies, catalog writes or DB access.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const url='https://en.vikidia.org/robots.txt'
const ua='VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'
try{
 const r=await fetch(url,{headers:{'user-agent':ua},signal:AbortSignal.timeout(30000),redirect:'error'})
 const text=await r.text();const blocked=[401,403,429].includes(r.status)||(/text\/html/i.test(r.headers.get('content-type')||'')&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(text))
 const result={checked_at:new Date().toISOString(),url,status:r.status,blocked,content_type:r.headers.get('content-type'),robots_text:r.ok&&!blocked?text:null,reason:blocked?'robots eligibility unavailable or explicit bot challenge; no API/catalog requests attempted':r.ok?'robots obtained; API and licensing still unverified':'robots request failed; no catalog requests attempted',article_body_downloads:0,catalog_rows:0,db_writes:0}
 fs.writeFileSync(path.join(dir,'eligibility.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))
}catch(e){const result={checked_at:new Date().toISOString(),url,status:null,blocked:true,reason:String(e.message),article_body_downloads:0,catalog_rows:0,db_writes:0};fs.writeFileSync(path.join(dir,'eligibility.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))}
