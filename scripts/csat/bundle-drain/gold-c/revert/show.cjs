const fs=require('fs');const [f,id,...parts]=process.argv.slice(2)
const it=JSON.parse(fs.readFileSync('apps/web/src/lib/csat/items/'+f+'.json','utf8')).items[id]
const sh=(name,blk)=>{if(!blk)return;console.log('## '+name);blk.cues.forEach((c,i)=>console.log(` c${i+1} [${c.t}] `+c.s.map(x=>typeof x==='string'?x:(x.en?`{${x.en}}`:JSON.stringify(x))).join(' | ')));(blk.pauses||[]).forEach(p=>console.log('  pause',JSON.stringify(p)))}
console.log('lureSpots',JSON.stringify(it.note.lureSpots),'lureHow',JSON.stringify(it.note.lureHow))
const L=it.lecture
for(const p of parts){if(p==='open')sh('open',L.open);else if(p==='transform')sh('transform',L.transform);else{const [n,v]=p.split('.');sh(p,L.lures[n][v])}}
