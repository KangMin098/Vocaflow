// scripts/csat/bundle-drain/M2506/dump.cjs — 원천 전체 보기(작업용)
const s=require('./input.json');const [a,b]=process.argv.slice(2).map(Number)
for(const i of s.items){const n=+i.id.split('#')[1];if(n<a||n>b)continue
console.log('=====',i.id,i.type_id,'ans',i.answer,'v',i.bind.version,i.bind.passage_sha,'|',i.stem)
for(const x of i.sentences)console.log(' ['+x.k+']',x.text)
i.choices.forEach((c,j)=>console.log('  ('+(j+1)+')',typeof c==='string'?c:JSON.stringify(c)))
console.log('  LOCUS',JSON.stringify(i.locus))
for(const c of i.choice_analysis||[]){const {n,trap,verdict,...r}=c;console.log('  CA',n,trap||'-',JSON.stringify(r))}}
