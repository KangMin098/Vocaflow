// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/metadata-inspect.mjs
import fs from 'node:fs'
const file=new URL('./catalog-metadata.json',import.meta.url)
const rows=JSON.parse(fs.readFileSync(file,'utf8'))
const keys=['rights','work','body_source','body_lookup','hathitrust','book','openlibrary','original_story','original_publication','original_language','is_translation','license','license_url','license_evidence','rights_hold_reason','content_type','faded_page_legal_name']
const safe=rows.map(r=>({...r,curation_meta:Object.fromEntries(keys.filter(k=>Object.hasOwn(r.curation_meta??{},k)).map(k=>[k,r.curation_meta[k]])),not_a_work:r.not_a_work??Boolean(r.curation_meta?.value?.not_a_work)}))
fs.writeFileSync(file,JSON.stringify(safe,null,2)+'\n')
for(const key of ['book','openlibrary','original_story','original_publication','body_source']){
const samples=safe.filter(r=>r.curation_meta?.[key]).slice(0,3).map(r=>({source:r.source,[key]:r.curation_meta[key]}))
console.log(JSON.stringify(samples))
}
const books=JSON.parse(fs.readFileSync(new URL('./books-metadata.json',import.meta.url),'utf8'))
console.log(JSON.stringify({books:books.filter(r=>/Wharton|Cather|Chesterton|Walpole|Sayers|Milne|Colum|Faulkner|Buchan|Atherton|Brown/.test(r.author??'')).map(r=>({title:r.title,author:r.author,source:r.source,sid:r.source_id,status:r.status,rights:r.rights_review,attr:r.attribution}))}))
