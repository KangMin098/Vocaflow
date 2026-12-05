const fs=require('fs');const id=process.argv[2];const part=process.argv[3]||'all'
const srcs=['gold-a/input.json','gold/input-b.json','gold-c/input.json'].map(p=>'scripts/csat/bundle-drain/'+p).concat(['scripts/csat/case-line/item-sample/input.json'])
let src;for(const p of srcs){try{const r=JSON.parse(fs.readFileSync(p,'utf8'));const f=(r.items||[]).find(x=>x.id===id);if(f){src=f;break}}catch{}}
const ex=id.split('#')[0];const d=JSON.parse(fs.readFileSync('apps/web/src/lib/csat/items/'+ex+'.json','utf8'));const it=d.items[id]
if(part==='all'||part==='p'){console.log('ANS',src.answer);src.sentences.forEach(s=>console.log(s.k,s.text));console.log(JSON.stringify(src.choices))}
const show=(name,c)=>{console.log('--',name);c.cues.forEach((q,i)=>console.log(' ',i,q.t,'|',q.s.map(x=>typeof x==='string'?x:'{'+x.en+'}').join(' ⏎ ')))}
if(part==='all'||part==='l'){show('open',it.lecture.open);show('transform',it.lecture.transform);for(const[k,v]of Object.entries(it.lecture.lures)){show('L'+k+' long',v.long);show('L'+k+' short',v.short)}}
if(part==='t'){show('open',it.lecture.open);show('transform',it.lecture.transform)}
