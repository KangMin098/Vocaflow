// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/inspect.mjs
import fs from 'node:fs'
import { workKey } from '../../../../../apps/web/src/lib/library/sourcing/work-key.ts'
const rows = JSON.parse(fs.readFileSync(new URL('./catalog-metadata.json', import.meta.url),'utf8'))
const h = rows.filter(r => r.source === 'hathitrust')
const sources = new Set(['gutenberg','standard_ebooks','wikibooks','wikisource','librivox','openstax','simple_wikipedia','storyweaver','pressbooks','gdl','book_dash','faded_page','bloom'])
const other = rows.filter(r => sources.has(r.source)).map(r=>({...r, auditKey:workKey(r.title,r.author)}))
const summary = {}
for (const row of other) { const x = summary[row.source] ??= {total:0,pass:0}; x.total++; if(row.curation_meta?.rights?.verdict==='pass')x.pass++ }
console.log(JSON.stringify(summary))
const matches=[]
for(const r of h){
 const rk=workKey(r.title,r.author), [rt,ra]=rk.split('|')
 const list=other.filter(s => {
  const [st,sa]=s.auditKey.split('|')
  return sa===ra && rt && (rt===st || rt.startsWith(st+' ') || st.startsWith(rt+' '))
 })
 if(list.length)matches.push({h:{id:r.source_id,title:r.title,author:r.author,work:r.curation_meta?.work}, matches:list.map(s=>({id:s.id,source:s.source,sid:s.source_id,title:s.title,author:s.author,rights:s.curation_meta?.rights?.verdict,body:s.curation_meta?.body_source,work:s.curation_meta?.work,keys:Object.keys(s.curation_meta??{})}))})
}
fs.writeFileSync(new URL('./potential-matches.json',import.meta.url),JSON.stringify(matches,null,2)+'\n')
console.log(JSON.stringify({hathiWithPotential:matches.length, pairs:matches.reduce((n,x)=>n+x.matches.length,0)}))
for(const m of matches) console.log(JSON.stringify({h:m.h.id,t:m.h.title,a:m.h.author,m:m.matches.map(x=>[x.source,x.sid,x.title,x.author,x.rights])}))
