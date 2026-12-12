// scripts/lcp/sourcing/runs/20261206-horizon/probe.mjs
// First robots eligibility request only; no article body, images or DB requests.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url)),url='https://projects.research-and-innovation.ec.europa.eu/robots.txt'
const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'},signal:AbortSignal.timeout(30000)})
const text=await r.text();const blocked=[401,403,429].includes(r.status)||(/text\/html/i.test(r.headers.get('content-type')||'')&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(text))
const result={url,status:r.status,blocked,robots_text:r.ok&&!blocked?text:null,article_body_downloads:0,db_writes:0}
fs.writeFileSync(path.join(dir,'robots.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))
