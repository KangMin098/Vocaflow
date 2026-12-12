// scripts/csat/bundle-drain/2023/patch.cjs — 작성본 문장 덧붙이기(작성 보조) — node patch.cjs <part> <edits.json>
// edits: [[끝 문구, 덧붙일 문장] | ['=', 바꿀 원문, 새 문구]] — 끝 문구는 문자열 리터럴의 끝(닫는 따옴표 앞)
const fs=require('fs');const [f,e]=process.argv.slice(2);let t=fs.readFileSync(f,'utf8');const ed=JSON.parse(fs.readFileSync(e,'utf8'))
for(const x of ed){if(x[0]==='='){if(!t.includes(x[1]))throw new Error('miss '+x[1]);t=t.replace(x[1],x[2]);continue}
const a=x[0]+"'";const n=t.split(a).length-1;if(n!==1)throw new Error(`count ${n}: ${x[0]}`);t=t.replace(a,x[0]+"', '"+x[1].replace(/'/g,"\'")+"'")}
fs.writeFileSync(f,t);console.log('ok',ed.length)
