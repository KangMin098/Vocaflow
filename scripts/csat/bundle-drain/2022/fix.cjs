// 작성본 문자열 치환 도우미: node fix.cjs <pairs.json> — 짝마다 그 문자열이 든 gen-*.cjs 하나를 고친다
const fs=require('fs');const files=fs.readdirSync(__dirname).filter(f=>/^gen-.*\.cjs$/.test(f));const txt=Object.fromEntries(files.map(f=>[f,fs.readFileSync(f,'utf8')]))
let bad=0
for(const [a,b] of JSON.parse(fs.readFileSync(process.argv[2],'utf8'))){const f=files.find(f=>txt[f].includes(a));if(!f){console.error('missing: '+a.slice(0,60));bad++;continue}txt[f]=txt[f].split(a).join(b)}
for(const f of files)fs.writeFileSync(f,txt[f]);console.log('ok, missing',bad)
