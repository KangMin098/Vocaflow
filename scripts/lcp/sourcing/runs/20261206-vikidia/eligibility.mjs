// scripts/lcp/sourcing/runs/20261206-vikidia/eligibility.mjs
// Read-only eligibility analysis, no network and no ingestion.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
export function wildcardAllowed(robots,pathname){
 let agents=[],rules=[],lastWasRule=false
 for(const raw of robots.split(/\r?\n/)){
  const line=raw.replace(/#.*/,'').trim();if(!line)continue
  const m=line.match(/^([^:]+):\s*(.*)$/);if(!m)continue
  const key=m[1].toLowerCase(),value=m[2].trim()
  if(key==='user-agent'){if(lastWasRule)agents=[];agents.push(value.toLowerCase());lastWasRule=false;continue}
  if(['allow','disallow'].includes(key)){lastWasRule=true;if(agents.includes('*')&&value)rules.push({allow:key==='allow',value})}
 }
 const hits=rules.filter(r=>pathname.startsWith(r.value)).sort((a,b)=>b.value.length-a.value.length||Number(b.allow)-Number(a.allow))
 return !hits.length||hits[0].allow
}
export function isChallenge(status,type,text){return [401,403,429].includes(status)||(/text\/html/i.test(type)&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(text))}
export function evaluate(robots,legal){
 const apiAllowed=robots.status===200&&!robots.blocked&&typeof robots.robots_text==='string'&&wildcardAllowed(robots.robots_text,'/w/api.php')
 return {source:'vikidia',source_host:'en.vikidia.org',language:'en',language_verification:'English site indexed; article-level language and reading level not verified',api_path:'/w/api.php',robots_api_allowed:apiAllowed,legal_page_status:legal.status,license_verified:false,item_revision_attribution_verified:false,seed_check_allows:false,article_check_allows:false,body_source_implemented:false,eligible_for_harvest:false,catalogue_rows:0,api_requests:0,article_body_downloads:0,db_writes:0,reasons:['robots.txt disallows /w/ including the Action API','Copyrights page returns HTTP 403 bot challenge; stopped without bypass','Article license/revision attribution and child/teen level not verified','No registered seed/article source or local body ingester']}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dir=path.dirname(fileURLToPath(import.meta.url));const result=evaluate(JSON.parse(fs.readFileSync(path.join(dir,'eligibility.json'),'utf8')),JSON.parse(fs.readFileSync(path.join(dir,'legal.json'),'utf8')));fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))
}
