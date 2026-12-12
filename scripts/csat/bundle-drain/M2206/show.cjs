// scripts/csat/bundle-drain/M2206/show.cjs — input.json 문항 보기(읽기 전용)
const d=require('./input.json');const want=process.argv.slice(2)
for(const it of d.items){if(want.length&&!want.includes(it.id.split('#')[1]))continue
console.log('=====',it.id,it.type_id,'ans',it.answer,'| v',it.bind.version,'|',it.stem)
console.log('TK',JSON.stringify(it.takeaway))
it.sentences.forEach(x=>console.log(x.k,x.text))
;(Array.isArray(it.choices)?it.choices:[JSON.stringify(it.choices)]).forEach((x,i)=>console.log(' '+(i+1),typeof x==='string'?x:JSON.stringify(x)))
console.log('LOCUS',JSON.stringify(it.locus))
for(const c of it.choice_analysis||[])console.log(' c'+c.n,c.verdict,'|trap:',c.trap,'|',JSON.stringify(c).slice(0,300))}
