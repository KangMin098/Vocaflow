// scripts/lcp/sourcing/runs/20261206-comic-book-plus/eligibility.mjs
// Offline fail-closed gate: inability to read robots never permits discovery.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
export function evaluate(preflight){
 const robotsAvailable=preflight.status===200&&!preflight.blocked&&!preflight.challenge&&typeof preflight.robots_text==='string'&&preflight.robots_text.trim().length>0
 // This investigation has no verified path-specific robots/terms decision.
 return {source:'comic_book_plus',as_of:'2026-12-06',decision:'skip',candidates:0,hold:0,harvest_eligible:0,robots_available:robotsAvailable,robots_listing_permission_verified:false,terms_listing_permission_verified:false,skip_reason:robotsAvailable?'Path-specific robots and terms permission has not been verified':'Robots unavailable or access challenge; listing permission cannot be established',observed_robots_status:preflight.status??null,observed_challenge:preflight.challenge??false,source_requests:{robots:1,legal:0,lists:0,item_pages:0,images:0,body:0,downloads:0,auth:0},account_creation:0,db_writes:0,body_source:null,notes:['No list candidates copied from search results because robots permission was not verified','No alternate user agent, proxy, session, manual browser or login used to bypass challenge','Historical repository robots policy is historical evidence only; current robots directives remain unverified']}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=evaluate(JSON.parse(fs.readFileSync(path.join(dir,'preflight.json'),'utf8')))
 fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(result,null,2)+'\n')
 fs.writeFileSync(path.join(dir,'comic-book-plus.jsonl'),'')
 console.log(JSON.stringify(result))
}
