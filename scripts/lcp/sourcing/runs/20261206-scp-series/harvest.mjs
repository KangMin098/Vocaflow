// scripts/lcp/sourcing/runs/20261206-scp-series/harvest.mjs
// Crom 공개 색인 메타데이터만 → 검토용 JSONL. Wikidot HTML·source·textContent·본문·이미지·DB 접근 없음.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const DIR=path.dirname(fileURLToPath(import.meta.url))
export const ENDPOINT='https://api.crom.avn.sh/graphql'
export const LICENSE_URL='https://creativecommons.org/licenses/by-sa/3.0/'
export const LICENSE_GUIDE='https://scp-wiki.wikidot.com/licensing-guide'
const BASE='http://scp-wiki.wikidot.com/'
const EXCLUDE=new Set(['_adult','adult','nsfw','sexual','reproductive','sexual-content','body-horror','gore','torture','cannibalism','suicide','self-harm'])
const NOT_STORY=new Set(['fragment','supplement','author','artwork','component','theme','guide','essay'])
export function slug(url){const u=new URL(url);if(u.hostname!=='scp-wiki.wikidot.com')throw Error('outside English SCP site');return decodeURIComponent(u.pathname.slice(1))}
export function authors(n){
 const by=types=>[...new Set((n.attributions||[]).filter(x=>types.includes(x.type)&&x.user?.name).map(x=>x.user.name))]
 const primary=by(['AUTHOR','REWRITE']);if(primary.length)return primary
 const submit=by(['SUBMITTER']);return submit.length?submit:n.wikidotInfo?.createdBy?.name?[n.wikidotInfo.createdBy.name]:[]
}
const fields='url wikidotInfo {title rating voteCount tags createdAt wikidotId createdBy{name}} attributions{type user{name}} alternateTitles{title} translationOf{url}'
export function listQuery(after=null){return `{pages(sort:{key:RATING,order:DESC},filter:{url:{startsWith:${JSON.stringify(BASE)}},wikidotInfo:{_or:[{tags:{eq:"series-hub"}},{tags:{eq:"canon-hub"}}]}},first:100${after?`,after:${JSON.stringify(after)}`:''}){edges{node{${fields}}}pageInfo{hasNextPage endCursor}}}`}
export function memberQuery(url){return `{page(url:${JSON.stringify(url)}){${fields} wikidotInfo{children{${fields}}}}}`}
export function reason(n){
 if(!n?.wikidotInfo)return 'metadata_missing'
 try{slug(n.url)}catch{return 'outside_english_site'}
 if(n.translationOf)return 'translated_work'
 const bad=(n.wikidotInfo.tags||[]).filter(t=>EXCLUDE.has(t))
 return bad.length?`excluded_tags:${bad.join(',')}`:null
}
export function members(n){
 return (n.wikidotInfo?.children||[]).filter(x=>{
  const tags=x.wikidotInfo?.tags||[]
  return !tags.some(t=>NOT_STORY.has(t)) && tags.some(t=>['scp','tale','goi-format'].includes(t))
 })
}
export function toRow(n,rank,asOf,edit=null){
 const why=reason(n);if(why)return {excluded:why}
 const children=members(n)
 if(children.length<2)return {excluded:'membership_unavailable_or_not_series'}
 const unsafe=children.map(x=>({url:x.url,why:reason(x)})).filter(x=>x.why)
 if(unsafe.length)return {excluded:'unsafe_or_translated_members',unsafe}
 const id=slug(n.url), title=n.wikidotInfo.title||id, au=authors(n), url=`https://scp-wiki.wikidot.com/${id}`
 const attribution=`${title} — ${au.join(', ')||'SCP Wiki contributors'}, SCP Foundation Wiki, ${url}; CC BY-SA 3.0 (${LICENSE_URL}).`
 const items=children.map(x=>({source:'scp_wiki',source_id:slug(x.url),url:`https://scp-wiki.wikidot.com/${slug(x.url)}`,title:x.wikidotInfo.title,
  tags:x.wikidotInfo.tags,authors:authors(x),attributions:(x.attributions||[]).map(a=>({name:a.user?.name||null,type:a.type})),license_box_on_page:x.wikidotInfo.tags.includes('_licensebox'),item_license_verified:false,reading_order:null}))
 const year=Number(n.wikidotInfo.createdAt?.slice(0,4))||null
 return {row:{source:'scp_wiki',source_id:id,title,author:au.join(', ')||null,author_birth_year:null,author_death_year:null,language:'en',genre:'SCP series',subjects:n.wikidotInfo.tags.filter(t=>!t.startsWith('_')),popularity_rank:rank,cover_url:null,source_url:url,published_year:year,word_count:null,description:null,est_v_level:null,
  curation_meta:{content_type:'series',license:'CC BY-SA 3.0',license_url:LICENSE_URL,license_evidence:`SCP Licensing Guide requires original-author/wiki attribution and CC BY-SA release; item-level exceptions not verified through metadata API. ${LICENSE_GUIDE}`,item_license_verified:false,license_box_on_page:n.wikidotInfo.tags.includes('_licensebox'),share_alike:true,attribution_text:attribution,scp_attributions:(n.attributions||[]).map(a=>({type:a.type,name:a.user?.name||null})),images_excluded:true,illustrations_excluded:true,body_source:null,
   rights_hold_reason:'연작 항목별 라이선스·구성글 완결성·공식 읽는 순서 미확인 — 메타데이터 목록만 확보',
   series:{membership_basis:'Crom wikidotInfo.children (parent relation)',complete:false,reading_order:null,reading_order_basis:'unverified',members:items,existing_item_links:items.map(x=>({source:'scp_wiki',source_id:x.source_id,relation:'member_of',series_source_id:id})),merge_policy:'same source/source_id hub upsert; member rows remain independent; do not merge different stories as editions'},
   ...(edit?{value:{appeal:edit.appeal,audience_fit:edit.audience_fit,cautions:edit.cautions},genre_norm:edit.genre_norm,age_band:'teen_adult'}:{}),
   harvest:{signals:{rating:n.wikidotInfo.rating,vote_count:n.wikidotInfo.voteCount,member_count:items.length},scopes:['scp_wiki:top-rated:series-hub|canon-hub'],harvested_at:asOf}}}}
}

export async function harvest({top=60,asOf=new Date().toISOString().slice(0,10),post,cacheDir=path.join(DIR,'cache')}={}){
 fs.mkdirSync(cacheDir,{recursive:true});let last=0,requests=0
 const request=post||(async query=>{
  const wait=last+1200-Date.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));last=Date.now();requests++
  const r=await fetch(ENDPOINT,{method:'POST',headers:{'content-type':'application/json','user-agent':'VocaflowCatalog/1.0 (catalog metadata research)'},body:JSON.stringify({query}),signal:AbortSignal.timeout(45000)})
  if(!r.ok)throw Error(`Crom HTTP ${r.status}`);const j=await r.json();if(j.errors?.length)throw Error(j.errors.map(e=>e.message).join('; '));return j.data
 })
 const cached=async(key,q)=>{const f=path.join(cacheDir,`${encodeURIComponent(key)}.json`);if(fs.existsSync(f))return JSON.parse(fs.readFileSync(f,'utf8'));const d=await request(q);fs.writeFileSync(f,JSON.stringify(d));return d}
 const hubs=[];let after=null
 for(let i=0;i<5;i++){
  const d=await cached(`list-${i}`,listQuery(after));hubs.push(...d.pages.edges.map(e=>e.node));if(!d.pages.pageInfo.hasNextPage)break;after=d.pages.pageInfo.endCursor
 }
 const unique=[...new Map(hubs.map(n=>[n.url,n])).values()].sort((a,b)=>(b.wikidotInfo.rating??-Infinity)-(a.wikidotInfo.rating??-Infinity)||a.url.localeCompare(b.url))
 const rows=[],excluded=[];const editorialPath=path.join(DIR,'editorial.json');const editorial=fs.existsSync(editorialPath)?JSON.parse(fs.readFileSync(editorialPath,'utf8')):{}
 for(const n of unique){
  if(rows.length>=top)break
  if(reason(n)){excluded.push({url:n.url,reason:reason(n)});continue}
  const id=slug(n.url);const d=await cached(`hub-${id}`,memberQuery(n.url));const r=toRow(d.page,rows.length+1,asOf,editorial[id]);
  if(r.row)rows.push(r.row);else excluded.push({url:n.url,reason:r.excluded,unsafe:r.unsafe})
 }
 const snapshotPath=path.resolve(DIR,'../catalog/scp_wiki.jsonl')
 if(fs.existsSync(snapshotPath)){
  const snapshot=fs.readFileSync(snapshotPath,'utf8').split('\n').filter(Boolean).map(x=>JSON.parse(x))
  const ids=new Set(snapshot.filter(x=>x.source==='scp_wiki').map(x=>x.source_id))
  for(const row of rows)row.curation_meta.series.catalogue_snapshot={path:'scripts/lcp/sourcing/runs/catalog/scp_wiki.jsonl',basis:'local harvest snapshot, not live DB',hub_already_listed:ids.has(row.source_id),matching_member_ids:row.curation_meta.series.members.filter(x=>ids.has(x.source_id)).map(x=>x.source_id)}
 }
 return {rows,excluded,scanned:unique.length,requests}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const i=process.argv.indexOf('--top');const top=i<0?60:Number(process.argv[i+1]);if(!Number.isInteger(top)||top<1||top>60)throw Error('--top 1–60')
 const result=await harvest({top});fs.writeFileSync(path.join(DIR,'scp-series.jsonl'),result.rows.map(r=>JSON.stringify(r)).join('\n')+'\n');fs.writeFileSync(path.join(DIR,'audit.json'),JSON.stringify({...result,rows:result.rows.map(r=>({source_id:r.source_id,title:r.title,rating:r.curation_meta.harvest.signals.rating,members:r.curation_meta.series.members.length,authors:r.author,tags:r.subjects}))},null,2)+'\n');console.log(JSON.stringify({rows:result.rows.length,scanned:result.scanned,excluded:result.excluded.length,requests:result.requests,withAppeal:result.rows.filter(r=>r.curation_meta.value?.appeal).length,bodyFetches:0,dbWrites:0}))
}
