// scripts/lcp/sourcing/runs/20261206-creative-wikis/validate.mjs
// Offline rights/provenance/access gate. No fetch or database dependencies.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const gates=['official_license_verified','original_only_verified','attribution_policy_verified','derivative_scope_verified','permitted_collection_path_verified','item_provenance_verified']
export function checkLead(lead){
 const missing=gates.filter(key=>lead[key]!==true)
 if(!/^CC-BY-SA-(?:3\.0|4\.0)$/.test(lead.license||''))missing.push('specific_supported_license_version')
 return {key:lead.key,eligible:missing.length===0,missing}
}
export function validate(evidence){
 const checks=evidence.leads.map(checkLead)
 for(const key of ['list_requests','fiction_body_requests','api_requests','image_requests','db_writes','catalog_candidates'])if(evidence.collection[key]!==0)throw new Error('Out of authorized scope: '+key)
 return {as_of:evidence.as_of,research_leads:checks.length,catalog_candidates:0,eligible_sources:checks.filter(x=>x.eligible).length,checks,collection:evidence.collection,scope:'Policy research complete; no auto harvest or body source established'}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=validate(JSON.parse(fs.readFileSync(path.join(dir,'evidence.json'),'utf8')))
 if(result.eligible_sources!==0)throw new Error('Unexpected eligible source: review evidence before staging')
 fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n')
 fs.writeFileSync(path.join(dir,'creative-wikis.jsonl'),'')
 console.log(JSON.stringify(result))
}
