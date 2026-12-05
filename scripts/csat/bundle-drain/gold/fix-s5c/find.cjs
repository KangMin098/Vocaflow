const fs=require('fs'),P='apps/web/src/lib/csat/items/'
const [file,id,...pats]=process.argv.slice(2)
const j=JSON.parse(fs.readFileSync(P+file,'utf8'))
const it=(j.items||j)[id]||(Array.isArray(j.items)?j.items.find(x=>x.id===id):null)
function walk(o,p){if(typeof o==='string'){if(!pats.length||pats.some(x=>o.includes(x)))console.log(p,'=>',o)}else if(o&&typeof o==='object')for(const k in o)walk(o[k],p+'.'+k)}
walk(it,id)
