// scripts/csat/bundle-drain/M2609/allowed.cjs — 검사기와 같은 규칙으로 분석 근거 문장(0부터)을 본다(작업용)
const s=require('./input.json')
const words=(x)=>x.toLowerCase().replace(/[^a-z0-9' ]/g,' ').split(/\s+/).filter(Boolean)
const normEn=(x)=>words(x).join(' ')
for(const src of s.items){const ev=new Set()
const parts=(src.locus.quote??'').split(/[①②③④⑤…]|\.\.\.|\s\/\s/).map(normEn).filter(p=>p.split(' ').length>=3)
for(const x of src.sentences)if(parts.some(p=>normEn(x.text).includes(p)))ev.add(x.k)
if(!ev.size)for(const i of src.locus.sentence_index)ev.add(i),ev.add(i-1)
console.log(src.id,[...ev].sort((a,b)=>a-b).join(','))}
