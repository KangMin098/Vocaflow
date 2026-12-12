// scripts/lcp/sourcing/runs/20261206-cc-diff-mozilla/validate.mjs
// Offline grouped source review; no content or database dependencies.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
export function robotsSummary(text){
 const disallows=[],delays=[]
 for(const line of text.split(/\r?\n/)){
  const [key,...parts]=line.split(':');const value=parts.join(':').trim()
  if(/^disallow$/i.test(key.trim())&&value)disallows.push(value)
  if(/^crawl-delay$/i.test(key.trim())&&Number.isFinite(Number(value)))delays.push(Number(value))
 }
 return {disallow:[...new Set(disallows)],crawl_delay_seconds:delays.length?Math.max(...delays):null}
}
export function eligible(source){return Boolean(source.site_license&&source.item_rights_verified===true&&source.permitted_metadata_api_verified===true&&source.source_receiver===true&&source.text_receiver===true)}
export function validate(evidence,robots,diff){
 if(robots.length!==3||robots.some(x=>x.status!==200||x.blocked||!x.robots_text))throw new Error('Robots evidence unavailable')
 if(diff.status!==200||diff.challenge||!diff.license_links.includes('https://creativecommons.org/licenses/by-sa/4.0/')||!diff.footer_statement)throw new Error('Missing current About footer license')
 for(const key of ['list_requests','feed_requests','api_requests','image_requests','downloads','db_writes','intentional_article_body_requests'])if(evidence.scope[key]!==0)throw new Error('Out-of-scope acquisition: '+key)
 if(evidence.scope.incidental_article_redirects!==1||!evidence.scope.incident)throw new Error('Preserve incidental redirect disclosure')
 return {as_of:evidence.as_of,sources:evidence.sources.map(s=>({source:s.source,site_license:s.site_license,eligible:eligible(s),candidates:s.candidates,body_source:s.body_source,robots:robotsSummary(robots.find(r=>new URL(r.url).host===s.host).robots_text)})),eligible:0,candidates:0,external_calls:0,incidental_article_redirects:1,decision:evidence.decision}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'))
 const result=validate(read('evidence.json'),read('robots.json'),read('diff-policy.json'))
 if(result.sources.some(s=>s.eligible))throw new Error('Unexpected eligible source, review before staging')
 fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n')
 fs.writeFileSync(path.join(dir,'sources.jsonl'),'')
 console.log(JSON.stringify(result))
}
