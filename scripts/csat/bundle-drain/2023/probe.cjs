// scripts/csat/bundle-drain/2023/probe.cjs — 분석 근거 · 유형별 함정 이름 목록(읽기 전용 점검)
const fs=require('fs'),path=require('path')
const d=require('./input.json')
const atlas=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../../../apps/web/src/lib/csat/trap-atlas.json'),'utf8'))
const words=s=>s.toLowerCase().replace(/[^a-z0-9' ]/g,' ').split(/\s+/).filter(Boolean)
const normEn=s=>words(s).join(' ')
for(const it of d.items){
  const ev=new Set()
  const parts=(it.locus.quote??'').split(/[①②③④⑤…]|\.\.\.|\s\/\s/).map(normEn).filter(p=>p.split(' ').length>=3)
  for(const s of it.sentences) if(parts.some(p=>normEn(s.text).includes(p))) ev.add(s.k)
  if(!ev.size) for(const i of it.locus.sentence_index){ev.add(i);ev.add(i-1)}
  const names=atlas.traps.filter(t=>t.by_type?.[it.type_id]).map(t=>t.key)
  console.log(it.id,it.type_id,'ev',[...ev].join(','),'| atlas',names.join(' / '))
}
