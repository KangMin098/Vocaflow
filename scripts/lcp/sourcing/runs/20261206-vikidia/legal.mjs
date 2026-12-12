// scripts/lcp/sourcing/runs/20261206-vikidia/legal.mjs
// Public legal page only. API /w/ is robots-disallowed and is never requested.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url)),url='https://en.vikidia.org/wiki/Vikidia:Copyrights'
try{
 const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'},signal:AbortSignal.timeout(30000),redirect:'error'})
 const text=await r.text();const challenge=/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(text)
 const result={checked_at:new Date().toISOString(),url,status:r.status,challenge,html_title:(text.match(/<title>([^<]*)<\/title>/i)||[])[1]||null,license_links:challenge?[]:[...new Set((text.match(/https?:\/\/creativecommons\.org\/licenses\/[^"'<>\s]+/gi)||[]))],copyright_status:r.ok&&!challenge?'legal page retrieved; item revision attribution not verified':'unverified; no further catalogue requests',api_requests:0,article_body_downloads:0,db_writes:0}
 fs.writeFileSync(path.join(dir,'legal.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))
}catch(e){const result={url,status:null,reason:String(e.message),api_requests:0,article_body_downloads:0,db_writes:0};fs.writeFileSync(path.join(dir,'legal.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))}
