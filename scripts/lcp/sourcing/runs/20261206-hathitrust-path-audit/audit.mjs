// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/audit.mjs
// Offline audit only. All database access is isolated in the SELECT-only snapshot scripts.
import fs from 'node:fs'
import crypto from 'node:crypto'
import { BOOK_BODY_SOURCES } from '../../../../../apps/web/src/lib/library/sourcing/committable.ts'
import { workKey, WORK_ALIASES } from '../../../../../apps/web/src/lib/library/sourcing/work-key.ts'
import { identify, titleVariants, pathEligibility, authorsCompatible } from './core.mjs'
const base=new URL('./',import.meta.url)
const read=name=>JSON.parse(fs.readFileSync(new URL(name,base),'utf8'))
const write=(name,data)=>fs.writeFileSync(new URL(name,base),JSON.stringify(data,null,2)+'\n')
const catalog=read('catalog-metadata.json'),books=read('books-metadata.json')
const sourceFile=new URL('../catalog/hathitrust.jsonl',base)
const sourceBytes=fs.readFileSync(sourceFile)
const originals=sourceBytes.toString('utf8').trim().split(/\r?\n/).map(JSON.parse)
const hathi=catalog.filter(r=>r.source==='hathitrust')
if(hathi.length!==641||originals.length!==641)throw new Error('Expected 641 HathiTrust rows')
if(new Set(hathi.map(r=>r.source_id)).size!==641)throw new Error('Duplicate HathiTrust source ids')
const byHathi=new Map(hathi.map(r=>[r.source_id,r]))
if(originals.some(r=>!byHathi.has(r.source_id)))throw new Error('Source file and DB identities differ')
const other=catalog.filter(r=>r.source!=='hathitrust')
const titleIndex=new Map(),workIndex=new Map(),idIndex=new Map()
for(const r of other){
 for(const key of titleVariants(r.title).keys()){const list=titleIndex.get(key)??[];list.push(r);titleIndex.set(key,list)}
 const k=workKey(r.title,r.author),list=workIndex.get(k)??[];list.push(r);workIndex.set(k,list)
 idIndex.set(`${r.source}:${r.source_id}`,r)
}
const hathiIdentifiers=new Set(hathi.flatMap(r=>[...(r.curation_meta?.hathitrust?.htids??[]),...(r.curation_meta?.hathitrust?.oclc??[]).map(v=>'oclc:'+v)]))
const identifierReferences=[]
function refs(value,path=''){
 if(typeof value==='string'){
  // Numeric ids are meaningful only inside their own namespace.
  const ht=value.match(/https?:\/\/(?:catalog\.)?hathitrust\.org\/(?:Record\/|cgi\/pt\?id=)([^/?&#\s]+)/)
  if(ht)identifierReferences.push({namespace:'hathitrust',id:ht[1],path})
  if(/oclc/i.test(path)&&/^\d+$/.test(value)&&hathiIdentifiers.has('oclc:'+value))identifierReferences.push({namespace:'oclc',id:value,path})
 }else if(Array.isArray(value))value.forEach((v,i)=>refs(v,path+'.'+i))
 else if(value&&typeof value==='object')for(const[k,v]of Object.entries(value))refs(v,path+'.'+k)
}
for(const r of other)refs({source_url:r.source_url,meta:r.curation_meta},r.id)
const result=[],titleAuthorConflicts=[]
const pick=r=>({id:r.id,source:r.source,source_id:r.source_id,source_url:r.source_url,title:r.title,author:r.author})
for(const r of hathi){
 const proposed=new Map()
 for(const key of titleVariants(r.title).keys())for(const s of titleIndex.get(key)??[])proposed.set(s.id,s)
 // Existing curated alias/group keys supplement the index, never prove identity alone.
 for(const s of workIndex.get(workKey(r.title,r.author))??[])proposed.set(s.id,s)
 for(const alt of r.curation_meta?.work?.alternates??[]){const s=idIndex.get(`${alt.source}:${alt.source_id}`);if(s)proposed.set(s.id,s)}
 const matches=[],unresolved=[]
 for(const s of proposed.values()){
  let identity=identify(r,s)
  if(!identity&&workKey(r.title,r.author)===workKey(s.title,s.author)){
   const mapped=Object.keys(WORK_ALIASES).some(k=>workKey(r.title,r.author)===WORK_ALIASES[k])
   if(mapped&&authorsCompatible(r.author,s.author))identity={type:'curated_work_alias',work_key:workKey(r.title,r.author),evidence:'apps/web/src/lib/library/sourcing/work-key.ts WORK_ALIASES plus compatible full author'}
   else if(mapped)unresolved.push({...pick(s),reason:'curated_work_alias_requires_full_author_confirmation',work_key:workKey(r.title,r.author)})
  }
  if(!identity){
   if((r.curation_meta?.work?.alternates??[]).some(a=>a.source===s.source&&a.source_id===s.source_id))unresolved.push({...pick(s),reason:'existing_work_alternate_link_without_confirmed_title_and_author'})
   titleAuthorConflicts.push({hathi_source_id:r.source_id,hathi_title:r.title,hathi_author:r.author,target:pick(s)});continue
  }
  const path=pathEligibility(s,[...BOOK_BODY_SOURCES])
  const owned=books.filter(b=>b.source===s.source&&b.source_id===s.source_id).map(b=>({id:b.id,status:b.status}))
  matches.push({...pick(s),identity,path,rights:s.curation_meta?.rights??null,owned_books:owned})
 }
 const ownedMatches=books.filter(b=>identify(r,b)).map(b=>({...pick(b),status:b.status,copyright_safe_in_kr:b.copyright_safe_in_kr,catalog_rights:idIndex.get(`${b.source}:${b.source_id}`)?.curation_meta?.rights??null}))
 const eligible=matches.filter(m=>m.path.eligible)
 result.push({hathi:pick(r),hathi_rights:r.curation_meta?.rights??null,hathi_body_source:r.curation_meta?.body_source??null,disposition:eligible.length?'existing_supported_path':matches.length?'identity_match_but_blocked':unresolved.length?'unresolved_identity':'no_identified_path',matches,unresolved,owned_matches:ownedMatches})
}
const candidates=result.filter(r=>r.disposition==='existing_supported_path').map(r=>({hathi:r.hathi,paths:r.matches.filter(m=>m.path.eligible),owned_matches:r.owned_matches,note:'Use the target edition with its own rights decision. HathiTrust hold and body_source=null remain unchanged; no body access was tested.'}))
write('all-641.json',result)
write('candidates.json',candidates)
write('identity-conflicts.json',titleAuthorConflicts)
const counts={}
for(const r of result)counts[r.disposition]=(counts[r.disposition]??0)+1
const report={audit_date:'2026-12-06',input:{hathitrust_file:'scripts/lcp/sourcing/runs/catalog/hathitrust.jsonl',hathitrust_sha256:crypto.createHash('sha256').update(sourceBytes).digest('hex'),catalog_metadata_sha256:crypto.createHash('sha256').update(fs.readFileSync(new URL('catalog-metadata.json',base))).digest('hex'),books_metadata_sha256:crypto.createHash('sha256').update(fs.readFileSync(new URL('books-metadata.json',base))).digest('hex'),catalog_rows:catalog.length,books_rows:books.length,hathitrust_rows:hathi.length,hathitrust_rights_pass:hathi.filter(r=>r.curation_meta?.rights?.verdict==='pass').length},supported_sources:[...BOOK_BODY_SOURCES],counts,candidate_paths:candidates.reduce((n,r)=>n+r.paths.length,0),all_identity_matches:result.reduce((n,r)=>n+r.matches.length,0),title_author_conflicts:titleAuthorConflicts.length,identifier_references:identifierReferences,curated_aliases:WORK_ALIASES,limitations:['Metadata-only audit; existing supported adapter paths are candidates, not newly fetched or verified bodies.','No external HTTP requests. No body columns, chapters, object storage, or full book curation_metadata were selected.','A catalog rights pass applies only to that target edition and never changes HathiTrust rights.','Title-only, shared surnames, cross-source numeric ids, and unchecked work groups are not proof.','Catalog and books SELECT snapshots are sequential, not a repeatable-read transaction; hashes bind this result to the exact saved metadata.']}
report.owned_works={published:candidates.filter(c=>c.owned_matches.some(b=>b.status==='published')).length,archived_only:candidates.filter(c=>c.owned_matches.length>0&&c.owned_matches.every(b=>b.status==='archived')).length,not_owned:candidates.filter(c=>c.owned_matches.length===0).length}
report.candidate_territories=Object.fromEntries([...new Set(candidates.flatMap(c=>c.paths.map(p=>p.rights?.territory??'unspecified')))].map(t=>[t,candidates.reduce((n,c)=>n+c.paths.filter(p=>(p.rights?.territory??'unspecified')===t).length,0)]))
report.alias_review={hathi_rows:10,pairs:32,manually_reviewed:true,accepted:0,reason:'All loose same-author lexical suggestions were different works; none changed candidates.'}
write('report.json',report)
console.log(JSON.stringify(report,null,2))
console.log(JSON.stringify(candidates.map(c=>({hathi:c.hathi.source_id,title:c.hathi.title,paths:c.paths.map(p=>`${p.source}:${p.source_id}`),owned:c.owned_matches.map(o=>o.status)}))))
