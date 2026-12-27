import fs from 'node:fs'
import { createRequire } from 'node:module'
const { createClient } = createRequire('D:/workspace/Vocaflow-main-serving/apps/web/package.json')('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const j = JSON.parse(fs.readFileSync('D:/workspace/Vocaflow-play-method-admin/scripts/play/open-books/reviews/r21/names/taskB-classification.json','utf8'))
const ids = j.rows.map(r=>r.bundle_id)
const rows=[]; for(let i=0;i<ids.length;i+=30){const {data,error}=await db.from('play_book_bundles').select('id,elements->pages,elements->narration_v2').in('id',ids.slice(i,i+30)); if(error) throw error; rows.push(...data)}
const FAMILY=/^(Mom|Mum|Dad|Mama|Papa|Grandma|Grandpa|Granny|Baby|Sister|Brother|Teacher|God)$/
const TITLE=/^(Mr|Mrs|Ms|Miss|Dr|Aunt|Uncle)\.?$/
const res=[]
for(const r of rows){ const meta=j.rows.find(x=>x.bundle_id===r.id)
  const sents=(r.narration_v2?.sentences??[]).map(s=>s.text); const text=sents.length?sents:(r.pages??[]).map(p=>p.text??'')
  const toks=[]; for(const s of text){ for(const part of String(s).split(/(?<=[.!?:]["”’]?)\s+/)){ const w=part.replace(/^["“‘(]+/,'').split(/\s+/).map(x=>x.replace(/[^A-Za-z'’]/g,'').replace(/['’]s$/,'')).filter(Boolean); w.forEach((x,i)=>toks.push({x,first:i===0,prev:w[i-1]})) } }
  const lowerSeen=new Set(toks.filter(t=>/^[a-z]/.test(t.x)).map(t=>t.x.toLowerCase()))
  const found=new Set()
  // R1: 가운데 대문자(첫 글자만) 1회 이상 · 책 안에서 소문자로는 한 번도 안 나옴 · 가족 호칭·호칭 아님 · 전부 대문자 아님
  for(const t of toks) if(!t.first && /^[A-Z][a-z]+$/.test(t.x) && !lowerSeen.has(t.x.toLowerCase()) && !FAMILY.test(t.x) && !TITLE.test(t.x) && t.x!=='I') found.add(t.x)
  // R2: 호칭 + 대문자 낱말 = 이름 한 덩어리
  for(const t of toks) if(t.prev && TITLE.test(t.prev) && /^[A-Z][a-z]+$/.test(t.x)) found.add(t.prev.replace('.','')+' '+t.x)
  res.push({cls:meta.cls,title:meta.title,found:[...found]})
}
const hitA=res.filter(r=>r.cls==='a'&&r.found.length), hitB=res.filter(r=>r.cls==='b')
console.log('b(놓친 5) 잡힘:'); for(const r of hitB) console.log('  ',r.title,r.found.join(','))
console.log(`a(이름 없음 71) 중 새로 걸림 ${hitA.length}:`); for(const r of hitA) console.log('  ',r.title,r.found.join(','))
fs.writeFileSync('names-rule-test.json',JSON.stringify(res,null,1))
