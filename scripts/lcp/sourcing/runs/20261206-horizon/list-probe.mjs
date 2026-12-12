// scripts/lcp/sourcing/runs/20261206-horizon/list-probe.mjs
// Discovery endpoints only. Do not fetch article pages, modal HTML or full-content RSS.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url)),base='https://projects.research-and-innovation.ec.europa.eu'
const ua='VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'
const results=[]
for(const pathname of ['/jsonapi','/sitemap.xml']){
 const url=base+pathname
 const r=await fetch(url,{headers:{'user-agent':ua,accept:pathname==='/jsonapi'?'application/vnd.api+json':'application/xml'},redirect:'manual',signal:AbortSignal.timeout(30000)})
 if([401,403,429].includes(r.status)){results.push({url,status:r.status,blocked:true});break}
 if(r.status>=300&&r.status<400){results.push({url,status:r.status,location:r.headers.get('location'),not_followed:true});continue}
 const text=await r.text()
 if(pathname==='/jsonapi'){
  let j;try{j=JSON.parse(text)}catch{}
  results.push({url,status:r.status,content_type:r.headers.get('content-type'),resource_links:j?.links?Object.fromEntries(Object.entries(j.links).filter(([key])=>key.startsWith('node--'))):null,html_title:(text.match(/<title>([^<]*)<\/title>/i)||[])[1]||null})
 }else{
  const locations=[...text.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m=>m[1]);fs.writeFileSync(path.join(dir,'sitemap-locations.json'),JSON.stringify(locations,null,2)+'\n');results.push({url,status:r.status,content_type:r.headers.get('content-type'),locations:locations.length,first:locations.slice(0,5)})
 }
 await new Promise(resolve=>setTimeout(resolve,1200))
}
fs.writeFileSync(path.join(dir,'list-probe.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(results))
