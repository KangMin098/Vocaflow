const fs=require('fs'),path=require('path')
const files=['scripts/csat/bundle-drain/gold-a/input.json','scripts/csat/bundle-drain/gold/input-b.json','scripts/csat/case-line/item-sample/input.json',...fs.readdirSync('scripts/csat/bundle-drain/gold-c').filter(f=>/input.*\.json$/.test(f)).map(f=>'scripts/csat/bundle-drain/gold-c/'+f)]
const [id,from,to]=process.argv.slice(2)
for(const f of files){let j;try{j=JSON.parse(fs.readFileSync(f,'utf8'))}catch{continue}
const it=(j.items||[]).find(x=>x.id===id);if(!it)continue
for(const s of it.sentences.slice(+from||0,(+to||999)+1))console.log(s.k,s.text)
if(process.argv[5])console.log(JSON.stringify(it.choices),it.answer);break}
