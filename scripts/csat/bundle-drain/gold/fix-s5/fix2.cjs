const fs=require('fs');const D='apps/web/src/lib/csat/items/'
const a=JSON.parse(fs.readFileSync(D+'M2609.json','utf8'));
const walk=(o,f)=>{if(Array.isArray(o))o.forEach((x,i)=>typeof x==='string'?o[i]=f(x):walk(x,f));else if(o&&typeof o==='object')for(const k in o)walk(o[k],f)}
walk(a.items['M2609#29'].lecture,s=>s.replace('바로 앞 소매상들만 봐도 이미 복수예요. 한 집단이라 하나로 세면 거기서 틀려요.','바로 앞 소매상들만 봐도 이미 복수예요.'))
fs.writeFileSync(D+'M2609.json',JSON.stringify(a,null,2)+'\n')
const b=JSON.parse(fs.readFileSync(D+'2026.json','utf8'));const t=b.items['2026#44'].lecture.transform.cues
const ans=t[t.length-1].s;if(!ans.some(s=>typeof s==='string'&&s.startsWith('밑줄마다')))ans.splice(ans.length-1,0,'밑줄마다 행동을 적고 그 행동의 주인을 붙이면, 사서 하나만 따로 서요.')
fs.writeFileSync(D+'2026.json',JSON.stringify(b,null,2)+'\n')
