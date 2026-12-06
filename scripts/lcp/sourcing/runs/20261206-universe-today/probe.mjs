// scripts/lcp/sourcing/runs/20261206-universe-today/probe.mjs
// Public robots and legal permission page only. No article/list requests until eligibility checked.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
const ua='VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'
const results=[]
for(const url of ['https://www.universetoday.com/robots.txt','https://www.universetoday.com/contact-us']){
 const r=await fetch(url,{headers:{'user-agent':ua},signal:AbortSignal.timeout(30000),redirect:'error'});const t=await r.text()
 const blocked=[401,403,429].includes(r.status)||(/text\/html/i.test(r.headers.get('content-type')||'')&&/captcha|just a moment|cf-chl-|anubis|verify you are human|access denied/i.test(t))
 const v={url,status:r.status,blocked,content_type:r.headers.get('content-type')}
 if(url.endsWith('robots.txt'))v.robots_text=r.ok&&!blocked?t:null
 else{v.title=(t.match(/<title>([^<]*)<\/title>/i)||[])[1]||null;v.license_links=[...new Set(t.match(/https?:\/\/creativecommons\.org\/licenses\/[^"'<>\s]+/gi)||[])];v.cc_by_statement=r.ok&&!blocked&&/all universe today articles fall under[\s\S]{0,120}cc by/i.test(t.replace(/<[^>]+>/g,' '));v.requires_author_attribution=/original writer/i.test(t);v.images_owned=/don.t own the rights to any of the pictures/i.test(t)?false:null;fs.writeFileSync(path.join(dir,'legal.html'),t)}
 results.push(v);if(blocked||!r.ok)break;await new Promise(x=>setTimeout(x,1500))
}
fs.writeFileSync(path.join(dir,'preflight.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(results))
