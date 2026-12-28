import fs from 'node:fs'
import { createRequire } from 'node:module'
const { createClient } = createRequire('D:/workspace/Vocaflow-main-serving/apps/web/package.json')('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const p = JSON.parse(fs.readFileSync('lanes-plan-21.json','utf8'))
const ids = p.plan.map(r=>r.book_id)
const out = []
for (let i=0;i<ids.length;i+=30){
  const { data: bs, error } = await db.from('play_book_bundles').select('book_id,revision,elements->release,elements->guide,elements->dev_gates,book:library_books(title,source,curation_metadata)').in('book_id', ids.slice(i,i+30)).is('edition_id', null).order('revision',{ascending:false})
  if (error) throw error
  const seen=new Set(); for (const b of bs){ if(seen.has(b.book_id))continue; seen.add(b.book_id); const cm=b.book?.curation_metadata??{}; out.push({ book_id:b.book_id, title:b.book?.title, source:b.book?.source, release:b.release??null, island:b.guide?.island??null, unit:b.guide?.unit??null, guide_keys:Object.keys(b.guide??{}).join(','), cm_keys:Object.keys(cm).filter(k=>/play|unit|island|own|fit/i.test(k)).join(',') }) }
}
const nob = ids.filter(id=>!out.some(o=>o.book_id===id))
fs.writeFileSync('lanes-meta.json', JSON.stringify(out,null,1))
const c={}; for(const o of out){const k=`${o.source}|isl ${o.island}|${o.release}`; c[k]=(c[k]??0)+1}; console.log(c, 'no bundle', nob.length)
console.log(out.slice(0,4))
