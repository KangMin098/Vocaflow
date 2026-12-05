const fs=require('fs');const [f,id,key]=process.argv.slice(2)
const d=JSON.parse(fs.readFileSync('apps/web/src/lib/csat/items/'+f+'.json','utf8'))
const it=(d.items||d).find?.(x=>x.id===id)||(d.items||d)[id]
if(!key){console.log(Object.keys(it));console.log(Object.keys(it.lecture||{}));process.exit()}
console.log(JSON.stringify(key.split('.').reduce((o,k)=>o?.[k],it),null,1))
