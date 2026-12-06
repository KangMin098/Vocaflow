// scripts/lcp/sourcing/runs/20261206-scp-series/review.mjs
import fs from 'node:fs'
import path from 'node:path'
import { DIR,toRow } from './harvest.mjs'
const dir=path.join(DIR,'cache')
const rows=[];const excluded={}
for(const f of fs.readdirSync(dir).filter(f=>f.startsWith('hub-'))){
 const node=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')).page
 const r=toRow(node,1,'2026-12-06')
 if(r.row)rows.push(r.row);else excluded[r.excluded]=(excluded[r.excluded]||0)+1
}
rows.sort((a,b)=>b.curation_meta.harvest.signals.rating-a.curation_meta.harvest.signals.rating)
console.log(JSON.stringify({eligible:rows.length,excluded}))
for(const r of rows)console.log(`${r.source_id}|${r.title}|${r.curation_meta.harvest.signals.rating}|${r.curation_meta.series.members.length}|${r.subjects.join(',')}|${[...new Set(r.curation_meta.series.members.flatMap(x=>x.tags))].filter(x=>!x.startsWith('_')&&!x.startsWith('crom:')).slice(0,25).join(',')}`)
