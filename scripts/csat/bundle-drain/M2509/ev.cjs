// scripts/csat/bundle-drain/M2509/ev.cjs — 분석 근거 문장 계산(검사기와 같은 규칙)
const s=require('./input.json')
const words=(x)=>x.toLowerCase().replace(/[^a-z0-9' ]/g,' ').split(/\s+/).filter(Boolean)
const normEn=(x)=>words(x).join(' ')
for(const i of s.items){const ev=new Set();const parts=(i.locus.quote??'').split(/[①②③④⑤…]|\.\.\.|\s\/\s/).map(normEn).filter(p=>p.split(' ').length>=3)
for(const x of i.sentences)if(parts.some(p=>normEn(x.text).includes(p)))ev.add(x.k)
if(!ev.size)for(const k of i.locus.sentence_index)ev.add(k),ev.add(k-1)
console.log(i.id,[...ev].join(','))}
