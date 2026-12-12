// scripts/lcp/sourcing/runs/20261206-horizon/repair-cache.mjs
// One-time correction: image/title links for each popular article counted twice by initial parser.
import fs from 'node:fs'
import path from 'node:path'
import {DIR,parseList} from './harvest.mjs'
const cache=path.join(DIR,'cache')
for(const file of fs.readdirSync(cache).filter(x=>x.endsWith('.json'))){
 const f=path.join(cache,file);const items=JSON.parse(fs.readFileSync(f,'utf8'));const ranks=items.map(x=>x.popularity).filter(Boolean)
 if(ranks.length===5&&Math.max(...ranks)===10&&ranks.every(x=>x%2===0)){
  for(const it of items)if(it.popularity)it.popularity/=2
  fs.writeFileSync(f,JSON.stringify(items,null,2)+'\n')
 }
}
const raw=path.join(DIR,'list-0.html');if(fs.existsSync(raw))fs.writeFileSync(path.join(cache,'list-0.json'),JSON.stringify(parseList(fs.readFileSync(raw,'utf8')),null,2)+'\n')
