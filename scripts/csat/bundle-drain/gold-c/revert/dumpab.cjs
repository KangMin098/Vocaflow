const fs=require('fs');const D='apps/web/src/lib/csat/items/'
const ids={'2026':['2026#23','2026#24','2026#41','2026#19','2026#42','2026#44','2026#43','2026#28','2026#45'],'2018':['2018#42'],'2015':['2015#34'],'2017':['2017#42'],'M1809':['M1809#30']}
const txt=a=>a.map(x=>typeof x==='string'?x:(x.en?`{${x.en}}`:'')).join(' | ')
for(const [f,l] of Object.entries(ids)){const j=JSON.parse(fs.readFileSync(D+f+'.json','utf8'));for(const id of l){const L=j.items[id].lecture;console.log('#',id,'open:',txt(L.open.cues[0].s));for(const [n,v] of Object.entries(L.lures)){console.log(` ${n}: ${txt(v.long.cues[0].s)} || REJ: ${txt(v.long.cues[v.long.cues.length-1].s)}`)}}}
