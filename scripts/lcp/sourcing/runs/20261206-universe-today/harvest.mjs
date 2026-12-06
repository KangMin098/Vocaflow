// scripts/lcp/sourcing/runs/20261206-universe-today/harvest.mjs
// Offline metadata extraction. Never fetches an article, image, feed, or DB.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=path.dirname(fileURLToPath(import.meta.url))
export const decode=s=>s.replace(/&#(x[\da-f]+|\d+);/gi,(_,n)=>String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n))).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&').replace(/&middot;/g,'·').replace(/&nbsp;/g,' ')
const text=s=>decode(s.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim()
export function parseListing(html){
 const rows=[]
 for(const m of html.matchAll(/<article class="article-card">([\s\S]*?)<\/article>/g)){
  const card=m[1], title=card.match(/<h[1-6][^>]*>\s*<a href="(\/articles\/[^"?#]+)">([\s\S]*?)<\/a>/)
  const by=card.match(/By\s*<a href="(\/authors\/[^"?#]+)">([^<]+)<\/a>\s*-\s*([^<|]+)\|\s*<a href="\/categories\/[^"?#]+">([^<]+)<\/a>/)
  if(!title||!by)continue
  const date=Date.parse(by[3].trim())
  if(!Number.isFinite(date))throw new Error('Invalid explicit listing date: '+by[3])
  rows.push({source:'universe_today',source_id:title[1].slice('/articles/'.length),source_url:'https://www.universetoday.com'+title[1],title:text(title[2]),author:text(by[2]),author_url:'https://www.universetoday.com'+by[1],published_at:new Date(date).toISOString(),category:text(by[4]),language:'en',language_evidence:'Official English homepage html lang=en and English title/byline',metadata_url:'https://www.universetoday.com/',license:'CC-BY-4.0',source_license_url:'https://www.universetoday.com/contact-us',item_license_verified:false,attribution:{publisher:'Universe Today',author:text(by[2]),original_url:'https://www.universetoday.com'+title[1],license_url:'https://creativecommons.org/licenses/by/4.0/',changes_must_be_marked:true},images_excluded:true,body_source:null,harvest_eligible:false,hold_reasons:['source CHECK and body ingester are unsupported','individual article exceptions and text-only extraction are unverified'],popularity:null,audience:{general_public:true,child_verified:false,school_level:null,cefr:null}})
 }
 const seen=new Set()
 if(rows.some(r=>seen.has(r.source_id)||!seen.add(r.source_id)))throw new Error('Duplicate source ID')
 for(const m of html.matchAll(/<a class="trending-link" href="([^"?#]+)">[\s\S]*?<\/a>\s*<span class="trending-meta">([\s\S]*?)<\/span>/g)){
  const row=rows.find(r=>r.source_url==='https://www.universetoday.com'+m[1]);const reads=text(m[2]).match(/([\d.]+K|[\d,]+) reads/)
  if(row&&reads)row.popularity={metric:'publisher_displayed_reads',display:reads[1]+' reads',approximate:reads[1].includes('K'),measured_at:'2026-12-06',url:'https://www.universetoday.com/'}
 }
 return rows
}
export function parseSitemap(xml){return [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)].map(m=>({url:decode(m[1]),last_modified:(m[2].match(/<lastmod>([^<]+)<\/lastmod>/)||[])[1]||null}))}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const preflight=JSON.parse(fs.readFileSync(path.join(dir,'preflight.json'),'utf8'))
 if(preflight.length!==2||preflight.some(p=>p.status!==200||p.blocked)||!preflight[1].cc_by_statement)throw new Error('Preflight not satisfied')
 const rows=parseListing(fs.readFileSync(path.join(dir,'home.html'),'utf8'))
 const sitemap=parseSitemap(fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8'))
 fs.writeFileSync(path.join(dir,'universe-today.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
 const audit={source:'universe_today',as_of:'2026-12-06',metadata_rows:rows.length,harvest_eligible:0,hold:rows.length,source_sitemap_urls:sitemap.length,source_article_urls:sitemap.filter(x=>/\/articles\//.test(x.url)).length,source_robots:'Allow /; Disallow /index-*.html',site_license:'CC-BY-4.0',license_url:'https://www.universetoday.com/contact-us',images:'excluded; publisher does not own all image rights',attribution:'Universe Today and original journalist; original link requested; CC BY 4.0 license and change indication required',supported_source:false,seed_check:false,article_check:false,body_ingester:false,body_route:null,article_requests:0,image_requests:0,db_writes:0,external_calls:0,popularity_known:rows.filter(x=>x.popularity).length,all_authors_known:rows.every(x=>x.author),all_dates_explicit:rows.every(x=>x.published_at),date_note:'Listing publication times only. Sitemap lastmod is modification metadata, never substituted for publication date.',scope_note:'Investigation completed at support gate; homepage sample only, not an 800-item or three-year complete catalog.',age_level_note:'Publisher describes classroom-friendly/ad-free site, without validated age, grade, CEFR or Lexile. General public astronomy journalism; no measured reading level assigned.',discovery:{homepage:'https://www.universetoday.com/',next_listing:'https://www.universetoday.com/page/2',advertised_listing_pages:493,news_sitemap:'https://www.universetoday.com/news-sitemap.xml',feeds:'rss.xml and atom.xml advertised; not requested because they may contain article bodies'},blockers:['universe_today is absent from both source CHECKs and body implementation','item exceptions, attribution retention and text-only extraction need validation before harvest'],integration:'Owned investigation folder only; no DB or product code mutation'}
 fs.writeFileSync(path.join(dir,'audit.json'),JSON.stringify(audit,null,2)+'\n')
 console.log(JSON.stringify(audit))
}
