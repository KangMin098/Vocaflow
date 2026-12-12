// scripts/csat/bundle-drain/2023/lens.cjs — 조각별 길이(초) 보기(작성 보조) — item-check 와 같은 셈
const out=require('./items.out.json')
const RATE={ko:4.0,en:2.6,p:0.3}
const syl=s=>(s.match(/[가-힣]/g)?.length??0)
const koS=s=>(s.match(/[^.?!]+[.?!]*/g)??[]).filter(x=>x.trim()).length
const enW=s=>s.split(/\s+/).filter(Boolean).length
function sec(f){let t=0;for(const c of f.cues){for(const x of c.s){if(typeof x==='string'){const tx=x.replace(/\/\//g,' ');t+=syl(tx)/RATE.ko+koS(tx)*RATE.p+(x.split('//').length-1)*0.5}else t+=enW(x.en??x.to)/RATE.en+RATE.p}t+=(c.p??500)/1000}return Math.round(t*10)/10}
const id=process.argv[2];for(const [k,it] of Object.entries(out.items)){if(id&&k!==id)continue;const L=it.lecture;const r=[`open ${sec(L.open)}`,`tr ${sec(L.transform)}`];for(const [n,l] of Object.entries(L.lures))r.push(`${n}:${sec(l.long)}/${sec(l.short)}`);console.log(k,r.join(' '))}
