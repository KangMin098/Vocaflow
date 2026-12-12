// scripts/csat/bundle-drain/M2506/show.cjs — 원천 요약 보기(작업용)
const s=require('./input.json');const [a,b]=process.argv.slice(2).map(Number)
for(const i of s.items){const n=+i.id.split('#')[1];if(n<a||n>b)continue
console.log('=====',i.id,i.type_id,'ans',i.answer,'| stem:',i.stem)
for(const x of i.sentences)console.log(' ['+x.k+']',x.text)
i.choices.forEach((c,j)=>console.log('  ('+(j+1)+')',typeof c==='string'?c:JSON.stringify(c)))
console.log('  LOCUS',JSON.stringify(i.locus.quote))
for(const c of i.choice_analysis||[])console.log('  CA',c.n,c.trap||'-','|',(c.why||c.reason||c.explanation||JSON.stringify(c)).slice(0,150))}
