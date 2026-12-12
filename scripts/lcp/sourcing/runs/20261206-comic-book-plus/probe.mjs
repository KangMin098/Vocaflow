// scripts/lcp/sourcing/runs/20261206-comic-book-plus/probe.mjs
// Robots only. No list, item, image, body, authentication, or download requests.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const url='https://comicbookplus.com/robots.txt'
try {
 const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'},signal:AbortSignal.timeout(30000),redirect:'error'})
 const body=await r.text(),type=r.headers.get('content-type')||''
 const challenge=/text\/html/i.test(type)&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(body)
 const blocked=[401,403,429].includes(r.status)||challenge
 const result={url,status:r.status,content_type:type,blocked,challenge,robots_text:r.ok&&!blocked?body:null,proceed_to_lists:false}
 fs.writeFileSync(path.join(dir,'preflight.json'),JSON.stringify(result,null,2)+'\n')
 console.log(JSON.stringify(result))
}catch(e){const result={url,status:null,error:e.message,proceed_to_lists:false};fs.writeFileSync(path.join(dir,'preflight.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))}
