// scripts/lcp/sourcing/runs/20261206-horizon/inspect-list.mjs
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url)),url='https://projects.research-and-innovation.ec.europa.eu/en/horizon-magazine'
const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'},signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(`HTTP ${r.status}`)
const text=await r.text();fs.writeFileSync(path.join(dir,'list-0.html'),text)
console.log('articles', [...text.matchAll(/<article[\s>]/g)].length,'times', [...text.matchAll(/<time[\s>]/g)].length)
const first=text.indexOf('<article');console.log(text.slice(first,first+7000))
console.log('pager', [...text.matchAll(/href="([^"]*\?page=[^"]*)"/g)].map(x=>x[1]).slice(-8))
