// scripts/lcp/sourcing/runs/20261206-universe-today/discover.mjs
// robots-advertised metadata sitemap and public index only; never article pages.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url)),ua='VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'
for(const [key,url] of [['sitemap','https://www.universetoday.com/sitemap.xml'],['news-sitemap','https://www.universetoday.com/news-sitemap.xml'],['home','https://www.universetoday.com/']]){
 const r=await fetch(url,{headers:{'user-agent':ua},signal:AbortSignal.timeout(30000)});if(!r.ok){console.log(JSON.stringify({key,status:r.status,stopped:true}));break}
 const t=await r.text();if(/captcha|cf-chl-|verify you are human/i.test(t)){console.log(JSON.stringify({key,challenge:true,stopped:true}));break}
 fs.writeFileSync(path.join(dir,key+(key==='home'?'.html':'.xml')),t)
 console.log(JSON.stringify({key,status:r.status,length:t.length,sample:t.slice(0,key==='home'?200:2000)}));await new Promise(x=>setTimeout(x,1500))
}
