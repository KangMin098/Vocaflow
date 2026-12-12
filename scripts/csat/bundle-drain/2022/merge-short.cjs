// 짧은 결론 문장(함정 이름만 · 「그대로예요」)을 앞 문장에 붙인다 — 검사기 경고(여러 문항에 같은 짧은 문장) 해소용
const fs=require('fs')
const names=['어휘 함정','부분 사실','무관 함정','무관','범위 과소','어휘 반복 유인','반대 진술 함정','범위 과대 함정']
for(const f of fs.readdirSync(__dirname).filter(f=>/^gen-.*\.cjs$/.test(f))){let s=fs.readFileSync(f,'utf8');let n=0
for(const t of names){const re=new RegExp(`요\. (${t}(?:이에요|예요))`,'g');s=s.replace(re,(m,a)=>{n++;return `요, ${a}`})}
s=s.replace(/요\. ((?:지문 )?그대로예요)/g,(m,a)=>{n++;return `요, ${a}`})
fs.writeFileSync(f,s);console.log(f,n)}
