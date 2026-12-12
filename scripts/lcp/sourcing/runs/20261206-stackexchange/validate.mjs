// scripts/lcp/sourcing/runs/20261206-stackexchange/validate.mjs
// Offline documentation/metadata-plan checks. No API or data-explorer execution.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
export function contributionEra(timestamp){
 if(!/^\d{4}-\d{2}-\d{2}T/.test(timestamp)||!Number.isFinite(Date.parse(timestamp)))throw new Error('Explicit contribution timestamp required')
 const t=Date.parse(timestamp)
 return t<Date.parse('2011-04-08T00:00:00Z')?'CC-BY-SA-2.5':t<Date.parse('2018-05-02T00:00:00Z')?'CC-BY-SA-3.0':'CC-BY-SA-4.0'
}
// This date rule is documentation only, not a substitute for per-revision license evidence.
const allowed=new Set(['.items','.backoff','.has_more','.quota_remaining','.quota_max','.error_id','.error_name','.error_message','question.question_id','question.title','question.link','question.content_license','question.owner','question.creation_date','question.last_edit_date','question.tags','question.score','question.view_count','shallow_user.display_name','shallow_user.link','shallow_user.user_id'])
export function validateMetadataFields(fields){
 if(fields.length===0)throw new Error('Empty metadata plan')
 const refused=fields.filter(f=>!allowed.has(f))
 if(refused.length)throw new Error('Body or unapproved field: '+refused.join(','))
 return true
}
export function validate(evidence,robots){
 for(const key of ['post_metadata_calls','question_body_requests','answer_body_requests','data_explorer_queries','dump_downloads','image_requests','auth','db_writes'])if(evidence.scope[key]!==0)throw new Error('Out-of-scope operation: '+key)
 if(robots.length!==4||robots.some(r=>r.robots_text!==null))throw new Error('Robots evidence changed; reassess permission')
 const supported=evidence.support.live_constraints.some(x=>x.allows_stackexchange)||['seed_receiver','article_receiver','qa_receiver','body_receiver'].some(k=>evidence.support[k])
 return {source:evidence.source,as_of:evidence.as_of,license_versions:evidence.license.versions.map(x=>x.license),metadata_only_design_documented:evidence.access.metadata_only_design_documented,robots_permission_verified:false,application_use_permission_verified:false,source_supported:supported,qa_receiver:evidence.support.qa_receiver,candidates:0,eligible:0,external_calls:0,decision:evidence.decision}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=validate(JSON.parse(fs.readFileSync(path.join(dir,'evidence.json'),'utf8')),JSON.parse(fs.readFileSync(path.join(dir,'robots.json'),'utf8')))
 fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n')
 fs.writeFileSync(path.join(dir,'stackexchange.jsonl'),'')
 console.log(JSON.stringify(result))
}
