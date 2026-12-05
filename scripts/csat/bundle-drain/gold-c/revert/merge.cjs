const fs=require('fs');const D='apps/web/src/lib/csat/items/'
const C={'2026':['2026#18','2026#20','2026#22','2026#34','2026#35','2026#21','2026#38','2026#40'],M2609:['M2609#29','M2609#36','M2609#30']}
for(const [f,ids] of Object.entries(C)){const cur=JSON.parse(fs.readFileSync(D+f+'.json','utf8'));const old=JSON.parse(fs.readFileSync('scripts/csat/bundle-drain/gold-c/revert/'+f+'.old.json','utf8'))
const get=(j,id)=>Array.isArray(j.items)?j.items.find(x=>x.id===id):j.items[id]
for(const id of ids){const o=get(old,id),c=get(cur,id);if(!o){console.log('no old',id);continue}c.lecture=o.lecture}
fs.writeFileSync(D+f+'.json',JSON.stringify(cur,null,2)+'\n')}
