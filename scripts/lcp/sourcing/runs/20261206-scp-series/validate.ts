// scripts/lcp/sourcing/runs/20261206-scp-series/validate.ts
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {validateDrain} from '../../../../../apps/web/src/lib/library/catalog/enrich'
const file=fileURLToPath(new URL('./scp-series.jsonl',import.meta.url))
const rows=fs.readFileSync(file,'utf8').trim().split('\n').map(x=>JSON.parse(x))
let members=0,existing=0,missingAuthors=0
const ids=new Set()
for(const row of rows){
 if(ids.has(row.source_id))throw Error('duplicate hub');ids.add(row.source_id)
 const m=row.curation_meta
 const valid=validateDrain({id:row.source_id,...m.value});if(!valid.ok)throw Error(`${row.source_id}: ${valid.reason}`)
 if(m.item_license_verified!==false||!m.rights_hold_reason||m.content_type!=='series')throw Error('rights/type contract')
 if(m.series.reading_order!==null||m.series.complete!==false)throw Error('unverified order/completeness presented as known')
 if(m.series.members.length<2)throw Error('not a series')
 for(const x of m.series.members){if(!x.authors.length)missingAuthors++;members++}
 existing+=m.series.catalogue_snapshot?.matching_member_ids.length||0
}
console.log(JSON.stringify({rows:rows.length,appealValid:rows.length,members,existingLocalSnapshotMemberLinks:existing,memberAuthorsMissing:missingAuthors,allHold:true,bodyDownloads:0,dbWrites:0}))
