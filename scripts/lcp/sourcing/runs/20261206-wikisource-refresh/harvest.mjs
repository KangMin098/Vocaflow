// scripts/lcp/sourcing/runs/20261206-wikisource-refresh/harvest.mjs
// No-renewal 분류의 메타데이터만. 원문·이미지·DB 쓰기 없음. Source CHECK 미허용 상태이므로 출력만 준비.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
export const DIR=path.dirname(fileURLToPath(import.meta.url))
export const API='https://en.wikisource.org/w/api.php'
export const WD='https://www.wikidata.org/w/api.php'
export const CATEGORY='Category:PD-US-no-renewal'
export const UA='VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'
export function apiUrl(base,params){
 if(![API,WD].includes(base))throw Error('unsupported metadata API')
 if(!['query','wbgetentities'].includes(params.action))throw Error('read-only actions only')
 if(/content|extract|parse|image/i.test([params.prop,params.rvprop,params.rvslots].filter(Boolean).join('|')))throw Error('body/image request forbidden')
 const u=new URL(base);u.search=new URLSearchParams({format:'json',formatversion:'2',maxlag:'5',...params}).toString();return u.href
}
export function metadataParams(ids){return {action:'query',prop:'info|categories|pageprops|revisions',pageids:ids.join('|'),cllimit:'max',rvprop:'ids|timestamp',inprop:'url'}}
const values=(e,p)=>(e?.claims?.[p]||[]).map(x=>x.mainsnak?.datavalue?.value).filter(x=>x!=null)
const label=e=>e?.labels?.en?.value||null
const categories=p=>(p.categories||[]).map(x=>x.title)
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
export function classify(page,entity,entities){
 const words=[...categories(page),...values(entity,'P136').map(x=>label(entities[x.id]))].filter(Boolean).join(' ')
 const instances=values(entity,'P31').map(x=>label(entities[x.id])).join(' ')
 if(/poetry|poem|speech|essay|constitution|treaty|bibliograph|periodical|newspaper|non-fiction|nonfiction|comic book|comics|animated|screenplay|film script|television|erotica|pornograph/i.test(`${words} ${instances}`))return null
 if(/science fiction/i.test(words))return 'science fiction'
 if(/fantasy/i.test(words))return 'fantasy'
 if(/detective|mystery|crime fiction/i.test(words))return 'mystery'
 if(/adventure/i.test(words))return 'adventure'
 if(/horror/i.test(words))return 'horror'
 if(/novel|short story|fiction|novella/i.test(`${words} ${instances}`))return 'fiction'
 return null
}
export function rowFor(page,entity,entities,{asOf,month,pageviews={},existing=new Set(),snapshots=[]}={}){
 const id=page.title.replace(/ /g,'_')
 if(existing.has(id))return {excluded:'already_catalogued'}
 if(page.missing||page.ns!==0||page.redirect)return {excluded:'missing_redirect_or_namespace'}
 if(page.pagelanguage!=='en')return {excluded:'not_english'}
 const cats=categories(page)
 if(!cats.some(x=>/^Category:PD-US-no-renewal(?:$|-)/.test(x))||cats.some(x=>/possible-copyright-violations|copyright violations/i.test(x)))return {excluded:'no_current_renewal_evidence'}
 const genre=classify(page,entity,entities);if(!genre)return {excluded:'not_confirmed_fiction'}
 const authorIds=values(entity,'P50').map(x=>x.id)
 const authors=authorIds.map(q=>label(entities[q])).filter(Boolean)
 const deathYears=authorIds.flatMap(q=>values(entities[q],'P570').map(x=>Number(x.time?.slice(1,5)))).filter(Number.isFinite)
 const author=authors.length?authors.join(', '):null
 const title=(label(entity)||page.title.split('/').pop()).trim()
 const pubYears=[...cats.map(x=>x.match(/^Category:(\d{4}) works$/)?.[1]),...values(entity,'P577').map(x=>x.time?.slice(1,5))].filter(Boolean).map(Number)
 const year=pubYears.length?Math.min(...pubYears):null
 if(year!=null&&(year<1931||year>1963))return {excluded:'outside_1931_1963'}
 const url=`https://en.wikisource.org/wiki/${encodeURIComponent(id).replace(/%2F/g,'/')}`
 const views=pageviews[id]??pageviews[page.title]??null
 const links=snapshots.filter(r=>norm(r.title)===norm(title)).map(r=>({source:r.source,source_id:r.source_id,title:r.title,author:r.author||null,match:author&&norm(r.author||'')===norm(author)?'title_and_author':'title_only_unverified'}))
 const countries=values(entity,'P495').map(x=>x.id)
 const nationalities=authorIds.flatMap(q=>values(entities[q],'P27').map(x=>x.id))
 const languages=values(entity,'P407').map(x=>x.id)
 if((languages.length&&!languages.includes('Q1860'))||values(entity,'P655').length||cats.some(x=>/translated works|translations from/i.test(x)))return {excluded:'translated_or_non_english_original'}
 const bodyIdSupported=/^[A-Za-z0-9_/().,:'\-]+$/.test(id)
 return {row:{source:'wikisource',source_id:id,title,author,author_birth_year:null,author_death_year:authorIds.length&&deathYears.length===authorIds.length?Math.max(...deathYears):null,language:'en',genre,subjects:cats.filter(x=>!/^Category:(Headers|PD-|.*maintenance|.*without|.*using)/.test(x)),popularity_rank:null,cover_url:null,source_url:url,published_year:year,word_count:null,description:entity?.descriptions?.en?.value||null,est_v_level:null,
  curation_meta:{license:'Public domain in the United States (Wikisource PD-US-no-renewal; other territories unverified)',license_url:'https://en.wikisource.org/wiki/Template:PD-US-no-renewal',license_evidence:`Current categories at page revision ${page.lastrevid}: ${cats.filter(x=>x.startsWith('Category:PD-US-no-renewal')).join(', ')}; Wikisource states US publication before 1964 without renewal. This is not a global public-domain claim.`,item_license_verified:true,us_not_renewed:true,us_not_renewed_evidence:`${url}?oldid=${page.lastrevid}`,rights_hold_reason:'미국 갱신 누락 분류만 확인 — 최초 발행국·저자/번역자 국적·한국 권리 검증 전 보류',needs_legal_check:true,takedown_on_request:true,content_type:genre==='fiction'&&/short stor/i.test([entity?.descriptions?.en?.value,...cats].join(' '))?'short_story':'book',images_excluded:true,illustrations_excluded:true,body_source:bodyIdSupported?{source:'wikisource',id,url}:null,...(!bodyIdSupported?{ingest_hold_reason:'현재 Wikisource ingester의 식별자 문자 제한에 걸림'}:{}),attribution_text:`${title}${author?' — '+author:''}. English Wikisource, ${url}. US PD-no-renewal statement; territory verification pending.`,genre_norm:genre,age_band:'teen_adult',wikidata_item:entity?.id||null,wikisource:{pageid:page.pageid,revision_id:page.lastrevid,revision_timestamp:page.revisions?.[0]?.timestamp||null,categories:cats,language_basis:'English Wikisource API pagelanguage=en; original language separately recorded',author_ids:authorIds,country_of_origin_ids:countries,author_citizenship_ids:nationalities,original_language_ids:languages,original_english_confirmed:languages.includes('Q1860'),translation_status:'unverified'},dedupe_candidates:links,harvest:{signals:views==null?{}:{monthly_pageviews:views},scopes:['wikisource:pd-us-no-renewal:fiction'],harvested_at:asOf,popularity_window:month,popularity_basis:views==null?'not in monthly top-1000; unknown, not zero':'Wikimedia Analytics monthly top-pageviews'}}}}
}
export async function run(){
 const now=new Date();const asOf=now.toISOString().slice(0,10);const pm=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1));const month=pm.toISOString().slice(0,7)
 const cacheDir=path.join(DIR,'cache');fs.mkdirSync(cacheDir,{recursive:true});let last=0,requests=0
 const get=async url=>{
  const f=path.join(cacheDir,createHash('sha256').update(url).digest('hex')+'.json');if(fs.existsSync(f))return JSON.parse(fs.readFileSync(f,'utf8'))
  const wait=last+1200-Date.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));last=Date.now();requests++
  const r=await fetch(url,{headers:{'user-agent':UA,accept:'application/json'},signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error(`HTTP ${r.status} ${new URL(url).hostname}`)
  const j=await r.json();if(j.error)throw Error(`API ${j.error.code}`);fs.writeFileSync(f,JSON.stringify(j));return j
 }
 const queue=[CATEGORY],seenCats=new Set(),pages=new Map(),excluded=[]
 for(let ci=0;ci<queue.length&&ci<40;ci++){
  const cat=queue[ci];if(seenCats.has(cat)||/Author-|possible-copyright|unvested/i.test(cat))continue;seenCats.add(cat)
  let cont={}
  for(let n=0;n<20;n++){
   const j=await get(apiUrl(API,{action:'query',list:'categorymembers',cmtitle:cat,cmnamespace:'0|14',cmtype:'page|subcat',cmlimit:'500',...cont}))
   for(const x of j.query?.categorymembers||[]){if(x.ns===14)queue.push(x.title);else pages.set(x.pageid,x)}
   if(!j.continue)break;cont=j.continue
  }
 }
 const meta=new Map(),ids=[...pages.keys()]
 for(let i=0;i<ids.length;i+=50){let cont={};for(let n=0;n<10;n++){
  const j=await get(apiUrl(API,{...metadataParams(ids.slice(i,i+50)),...cont}));for(const p of j.query?.pages||[]){const old=meta.get(p.pageid);meta.set(p.pageid,{...p,categories:[...(old?.categories||[]),...(p.categories||[])]})}if(!j.continue)break;cont=j.continue
 }}
 const entities={};const entityFetch=async ids=>{for(let i=0;i<ids.length;i+=50){const j=await get(apiUrl(WD,{action:'wbgetentities',ids:ids.slice(i,i+50).join('|'),props:'labels|descriptions|claims',languages:'en'}));Object.assign(entities,j.entities)}}
 await entityFetch([...new Set([...meta.values()].map(p=>p.pageprops?.wikibase_item).filter(Boolean))])
 const related=[...new Set(Object.values(entities).flatMap(e=>['P50','P136','P31'].flatMap(p=>values(e,p).map(x=>x.id))).filter(q=>q&&!entities[q]))];await entityFetch(related)
 let pageviews={},popularityError=null
 try{const j=await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikisource/all-access/${month.replace('-','/')}/all-days`);pageviews=Object.fromEntries((j.items?.[0]?.articles||[]).map(x=>[x.article,x.views]))}catch(e){popularityError=String(e.message)}
 const snapshot=JSON.parse(fs.readFileSync(path.join(DIR,'existing-source-ids.json'),'utf8'));const existing=new Set(snapshot.ids);const snapshots=[]
 const catalogDir=path.resolve(DIR,'../catalog');for(const f of fs.readdirSync(catalogDir).filter(x=>x.endsWith('.jsonl'))){for(const line of fs.readFileSync(path.join(catalogDir,f),'utf8').split('\n').filter(Boolean)){try{const r=JSON.parse(line);if(r.source&&r.source_id&&r.title)snapshots.push(r)}catch{}}}
 const rows=[];for(const p of meta.values()){const r=rowFor(p,entities[p.pageprops?.wikibase_item],entities,{asOf,month,pageviews,existing,snapshots});if(r.row)rows.push(r.row);else excluded.push({pageid:p.pageid,title:p.title,reason:r.excluded})}
 rows.sort((a,b)=>(b.curation_meta.harvest.signals.monthly_pageviews??-1)-(a.curation_meta.harvest.signals.monthly_pageviews??-1)||a.title.localeCompare(b.title));rows.splice(500)
 rows.forEach((r,i)=>{if(r.curation_meta.harvest.signals.monthly_pageviews!=null)r.popularity_rank=i+1})
 fs.writeFileSync(path.join(DIR,'wikisource.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');fs.writeFileSync(path.join(DIR,'audit.json'),JSON.stringify({asOf,month,categories:seenCats.size,categoryMembers:pages.size,metadata:meta.size,rows:rows.length,withViews:rows.filter(r=>r.popularity_rank!=null).length,popularityError,existingSourceSnapshot:snapshot,excluded,requests,bodyDownloads:0,dbWrites:0},null,2)+'\n');console.log(JSON.stringify({rows:rows.length,categoryMembers:pages.size,withViews:rows.filter(r=>r.popularity_rank!=null).length,popularityError,requests,bodyDownloads:0,dbWrites:0}))
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await run()
