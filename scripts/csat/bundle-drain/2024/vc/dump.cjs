// scripts/csat/bundle-drain/2024/vc/dump.cjs — 화법조 2024: 문항 원천 · 현재 강의 조각 보기
const fs=require('fs');const path=require('path');const R=path.join(__dirname,'../../../../..');
const it=JSON.parse(fs.readFileSync(R+'/apps/web/src/lib/csat/items/2024.json','utf8')).items;
const src=JSON.parse(fs.readFileSync(R+'/scripts/csat/bundle-drain/2024/src/input.json','utf8')).items;
for(const id of process.argv.slice(2)){const o=it[id];const s=src.find(x=>x.id===id);
console.log('#####',id,o.type_id,'ans',s.answer,'ev',JSON.stringify(o.note.evidence));
console.log('STEM',s.stem);s.sentences.forEach(x=>console.log(' ',x.k,x.text));
console.log('CH:',s.choices.map((c,i)=>(i+1)+')'+(typeof c==='string'?c:JSON.stringify(c))).join(' | '));
s.choice_analysis.filter(c=>c.verdict!=='correct').forEach(c=>console.log(' L',c.n,c.trap,'::',c.why_tempting));
console.log('TAKE',JSON.stringify(s.takeaway));
const L=o.lecture;const pr=(n,b)=>{console.log('--',n);b.cues.forEach((c,ci)=>console.log(' c'+ci,c.t,JSON.stringify(c.s)));};
pr('open',L.open);pr('transform',L.transform);
for(const k of Object.keys(L.lures))if(L.lures[k].long)pr('L'+k,L.lures[k].long);}
