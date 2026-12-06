// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/alias-review.mjs
// Broad lexical suggestions for manual inspection only; never adds candidates.
import fs from 'node:fs'
import {authorsCompatible,titleVariants,identify} from './core.mjs'
const base=new URL('./',import.meta.url)
const rows=JSON.parse(fs.readFileSync(new URL('catalog-metadata.json',base),'utf8'))
const h=rows.filter(r=>r.source==='hathitrust'),o=rows.filter(r=>r.source!=='hathitrust')
const byAuthor=new Map()
for(const r of h){
 const same=o.filter(s=>authorsCompatible(r.author,s.author)||authorsCompatible(r.author,s.curation_meta?.faded_page_legal_name))
 const suggestions=[]
 for(const s of same){
  if(identify(r,s))continue
  const ta=new Set([...titleVariants(r.title).keys()][0].split(' ')),tb=new Set([...titleVariants(s.title).keys()][0].split(' '))
  const overlap=[...ta].filter(t=>tb.has(t)).length,score=overlap/Math.max(ta.size,tb.size)
  if(score>=.25)suggestions.push({source:s.source,source_id:s.source_id,title:s.title,author:s.author,score})
 }
 if(suggestions.length)byAuthor.set(r.source_id,{hathi_source_id:r.source_id,title:r.title,author:r.author,suggestions})
}
const review=[...byAuthor.values()]
fs.writeFileSync(new URL('alias-review.json',base),JSON.stringify(review,null,2)+'\n')
console.log(JSON.stringify({hathi:review.length,pairs:review.reduce((n,r)=>n+r.suggestions.length,0)}))
for(const r of review)console.log(JSON.stringify(r))
