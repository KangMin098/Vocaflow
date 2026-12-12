// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/books-snapshot.mjs
// Select bibliographic columns only; no content/chapters/full curation_metadata.
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
for (const line of fs.readFileSync('apps/web/.env.local','utf8').split('\n')) {
  const m=line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if(m&&!process.env[m[1]])process.env[m[1]]=m[2].replace(/^["']|["']$/g,'')
}
const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY
if(!url?.includes('jajenrevcbmrpaliomxv')||!key)throw new Error('Expected dev configuration unavailable')
const client=createClient(url,key,{auth:{persistSession:false}})
const columns='id,title,author,source,source_id,status,copyright_safe_in_kr,attribution:curation_metadata->attribution,rights_review:curation_metadata->rights_review'
const rows=[]
for(let from=0;;from+=1000){
 const {data,error}=await client.from('library_books').select(columns).order('id').range(from,from+999)
 if(error)throw new Error(error.message)
 rows.push(...data)
 if(data.length<1000)break
}
fs.writeFileSync(new URL('./books-metadata.json',import.meta.url),JSON.stringify(rows,null,2)+'\n')
console.log(JSON.stringify({books:rows.length,sources:[...new Set(rows.map(r=>r.source))]}))
