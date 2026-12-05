// 검사용 회차 파일을 gold-c/stage/ 에 만든다(적재 전)
const fs=require('fs'),path=require('path');const o=JSON.parse(fs.readFileSync(path.join(__dirname,'items.out.json'),'utf8'));const by={}
for(const[id,it]of Object.entries(o.items)){const e=id.split('#')[0];(by[e]??={exam:e,spec:'item-v1',items:{}}).items[id]=it}
fs.mkdirSync(path.join(__dirname,'stage'),{recursive:true});for(const[e,v]of Object.entries(by))fs.writeFileSync(path.join(__dirname,'stage',e+'.json'),JSON.stringify(v,null,2)+'\n')
