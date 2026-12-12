// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/core.mjs
// Conservative, metadata-only identity checks; these never grant rights.
export function norm(s) {
  return String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')
}
export function titleVariants(title, explicitAliases=[]) {
  const values=new Map()
  function add(s,reason){const n=norm(s).replace(/^(the|an|a) /,'');if(n)values.set(n,reason)}
  for(const t of [String(title??''),...explicitAliases.filter(x=>typeof x==='string')]) {
    add(t,'literal')
    // Angle brackets in the Hathi bibliography explicitly identify an alternate title.
    for(const match of t.matchAll(/<([^<>]+)>/g))add(match[1],'explicit_angle_alias')
    const primary=t.replace(/<[^<>]*>/g,'').split(/[:;]|\s[—–]\s/)[0]
      .replace(/\s*\[by\].*$/i,'').replace(/,?\s+by\s+.*$/i,'')
      .replace(/,\s*(?:a novel|a romance|an historical novel|a life of\b).*$/i,'')
      .replace(/\s*\((?:[^)]*#\d+|illustrated|unabridged|annotated[^)]*)\)\s*$/i,'')
    add(primary,'bibliographic_primary')
  }
  return values
}
const authorCache=new Map()
function authorParts(s){
 if(authorCache.has(s))return authorCache.get(s)
 let a=String(s??'').replace(/\([^)]*\)/g,'').replace(/\b\d{3,4}(?:\s*[-–]\s*\d{0,4})?\b/g,'').replace(/[,;\s]+$/,'').trim()
 if(a.includes(',')){const [surname,...given]=a.split(',');a=given.join(' ')+' '+surname}
 const parts=norm(a).split(' ').filter(Boolean)
 authorCache.set(s,parts)
 return parts
}
export function authorsCompatible(a,b){
 const x=authorParts(a),y=authorParts(b)
 if(x.length<2||y.length<2||x.at(-1)!==y.at(-1))return false
 const xg=x.slice(0,-1), yg=y.slice(0,-1)
 // Require the same first given name (or explicit initial), not just the surname.
 const token=(s,t)=>s===t||((s.length===1||t.length===1)&&s[0]===t[0])
 if(!token(xg[0],yg[0]))return false
 for(let i=1;i<Math.min(xg.length,yg.length);i++)if(!token(xg[i],yg[i]))return false
 return true
}
function volume(s){return norm(s).match(/\b(?:vol|volume|book|part)\s+(\d+|[ivxlcdm]+)\b/)?.[0]??null}
export function identify(a,b,aliases=[]){
 const namesA=[a.author,a.curation_meta?.faded_page_legal_name].filter(Boolean)
 const namesB=[b.author,b.curation_meta?.faded_page_legal_name].filter(Boolean)
 if(!namesA.some(x=>namesB.some(y=>authorsCompatible(x,y))))return null
 if(volume(a.title)!==volume(b.title)&&(volume(a.title)||volume(b.title)))return null
 const av=titleVariants(a.title),bv=titleVariants(b.title)
 for(const [key,reasonA]of av)if(bv.has(key))return {type:'title_author',normalized_title:key,title_basis:[reasonA,bv.get(key)],author_basis:'compatible given names and surname'}
 for(const alias of aliases){
  const ax=titleVariants(alias.a.title),bx=titleVariants(alias.b.title)
  if(!authorsCompatible(a.author,alias.a.author)||!authorsCompatible(b.author,alias.b.author))continue
  if([...av.keys()].some(k=>ax.has(k))&&[...bv.keys()].some(k=>bx.has(k)))return {type:'curated_alias',evidence:alias.evidence}
 }
 return null
}
export function pathEligibility(row,supported){
 const meta=row.curation_meta??{},reasons=[]
 const body=meta.body_source
 const source=body?.source??row.source
 if(!supported.includes(source))reasons.push('unsupported_body_source')
 if(meta.rights?.verdict!=='pass')reasons.push('rights_'+(meta.rights?.verdict??'unknown'))
 if(!/^(en|eng|english)$/i.test(row.language??''))reasons.push('not_confirmed_english')
 if(Object.hasOwn(meta,'body_source')&&(!body||typeof body!=='object'))reasons.push('explicit_no_body_path')
 if(row.not_a_work)reasons.push('not_a_work')
 if(!String(body?.id??row.source_id??'').trim())reasons.push('missing_source_id')
 if(['article','chapter','comic'].includes(meta.content_type))reasons.push('not_book_text')
 if(source==='librivox')reasons.push('audio_requires_separate_text_identity')
 return {eligible:reasons.length===0,reasons,source,id:body?.id??row.source_id,url:body?.url??row.source_url??null}
}
