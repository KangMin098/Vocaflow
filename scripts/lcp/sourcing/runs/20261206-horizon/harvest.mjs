// scripts/lcp/sourcing/runs/20261206-horizon/harvest.mjs
// Horizon official listing pages only. No article HTML, republish modal/RSS body, images or DB access.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
export const DIR=path.dirname(fileURLToPath(import.meta.url))
export const BASE='https://projects.research-and-innovation.ec.europa.eu'
export const LIST=BASE+'/en/horizon-magazine'
export const REPUBLISH=LIST+'/republish-our-stories'
export const LICENSE='https://creativecommons.org/licenses/by/4.0/'
const SKIP=new Set(['about-horizon','republish-our-stories','videos','search','all-articles','articles','contact','subscribe'])
export const clean=s=>s.replace(/<[^>]+>/g,' ').replace(/&#039;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim()
export function articleId(href){
 const u=new URL(href,BASE);if(u.hostname!==new URL(BASE).hostname||u.search||u.hash)return null
 const m=u.pathname.match(/^\/en\/horizon-magazine\/([^/]+)\/?$/);return m&&!SKIP.has(m[1])?m[1]:null
}
export function parseList(html){
 const items=new Map()
 const links=[...html.matchAll(/<a\b[^>]*href=(?:"([^"]+)"|'([^']+)')[^>]*>([\s\S]*?)<\/a>/gi)]
 for(const m of links){const id=articleId(m[1]||m[2]);const title=clean(m[3]);if(!id||title.length<15||/^Read (on|more)$/i.test(title))continue;items.set(id,{id,title,author:null,popularity:null})}
 const start=html.indexOf('Most popular'),end=html.indexOf('Past articles',start)
 if(start>=0&&end>start){
  const popular=html.slice(start,end);let rank=0;const seen=new Set()
  for(const m of popular.matchAll(/<a\b[^>]*href=(?:"([^"]+)"|'([^']+)')[^>]*>([\s\S]*?)<\/a>/gi)){
   const id=articleId(m[1]||m[2]);if(!id||!items.has(id)||clean(m[3]).length<15||seen.has(id))continue
   seen.add(id)
   rank++;const trailing=popular.slice(m.index+m[0].length,m.index+m[0].length+1400)
   const author=(clean(trailing).match(/^By\s+(.+?)(?=\s+\d\s|$)/)||[])[1]||null
   items.get(id).author=author;items.get(id).popularity=rank
  }
 }
 return [...items.values()]
}
export function toRow(item,asOf){
 const url=LIST+'/'+item.id
 return {source:'horizon',source_id:item.id,title:item.title,author:item.author,author_birth_year:null,author_death_year:null,language:'en',genre:'science article',subjects:['science','research','innovation'],popularity_rank:item.popularity,cover_url:null,source_url:url,published_year:null,word_count:null,description:null,est_v_level:null,
 curation_meta:{content_type:'article',license:'CC BY 4.0 (official republication policy; item-level confirmation pending)',license_url:LICENSE,license_evidence:`Official Horizon republication policy states all articles are CC BY 4.0 and requires original byline, original-story link, Horizon source credit, and indicating changes. ${REPUBLISH}`,item_license_verified:false,attribution_text:`${item.title}${item.author?' — '+item.author:''}. ${url}. This article was originally published in Horizon, the EU Research and Innovation magazine. CC BY 4.0 (${LICENSE}).`,rights_hold_reason:'항목별 라이선스·원저자·발행일 및 재게시 카운터 처리 미확인; 현재 Horizon 본문 수집기/소스 등록 없음',body_source:null,images_excluded:true,illustrations_excluded:true,genre_norm:'science',reading_level:{intended_audience:'general public',official_age:null,cefr:null,lexile:null,basis:LIST+'/about-horizon',child_teen_fit:'unverified'},republication:{original_byline_required:true,original_link_required:true,horizon_footer_credit_required:true,changes_indicated_required:true,pageview_counter_preservation_requested:true,counter_integration_verified:false,photos:'excluded; individual caption rights differ'},harvest:{signals:item.popularity?{official_popular_rank:item.popularity}:{},scopes:['horizon:official-english-listing'],harvested_at:asOf,published_since:'site founded 2013; individual date not verified'}}}
}
export async function run({limit=800,asOf=new Date().toISOString().slice(0,10),offline=false}={}){
 const cache=path.join(DIR,'cache');fs.mkdirSync(cache,{recursive:true});const all=new Map();let calls=0,last=0,pages=0,stop=null
 for(let page=0;page<60&&all.size<limit;page++){
  const f=path.join(cache,`list-${page}.json`);let items
  if(fs.existsSync(f))items=JSON.parse(fs.readFileSync(f,'utf8'))
  else{
   if(offline){stop={reason:'offline; uncached page not requested',page};break}
   const wait=last+1500-Date.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));last=Date.now();calls++
   const url=page?`${LIST}?page=${page}`:LIST;const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'},signal:AbortSignal.timeout(45000)})
   if(!r.ok){stop={reason:'HTTP error; stopped without retry',http_status:r.status,page,retry_after:r.headers.get('retry-after')};break}
   const html=await r.text();if(/cf-chl-|verify you are human|captcha/i.test(html)){stop={reason:'bot challenge; stopped',page};break}
   items=parseList(html);fs.writeFileSync(f,JSON.stringify(items,null,2)+'\n')
  }
  pages++;let added=0;for(const item of items){if(all.size>=limit)break;if(!all.has(item.id)){all.set(item.id,item);added++}else if(item.author&&!all.get(item.id).author)Object.assign(all.get(item.id),item)}
  if(page>0&&!added)break
 }
 const rows=[...all.values()].map(item=>toRow(item,asOf));fs.writeFileSync(path.join(DIR,'horizon.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
 const result={rows:rows.length,pages,requests:calls,stop,authorsKnown:rows.filter(r=>r.author).length,withPopularity:rows.filter(r=>r.popularity_rank).length,sourcePolicy:'CC BY 4.0 confirmed',itemVerified:0,hold:rows.length,bodySourceImplemented:false,sourceChecksAllowed:false,articleBodyDownloads:0,dbWrites:0}
 fs.writeFileSync(path.join(DIR,'audit.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await run({offline:process.argv.includes('--offline')})
