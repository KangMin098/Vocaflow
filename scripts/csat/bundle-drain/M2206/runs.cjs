// scripts/csat/bundle-drain/M2206/runs.cjs — 지문 8낱말 연속 일치 자리 찾기(검사 보조)
const d=require('./items.out.json').items, src=require('./input.json').items
const words=(s)=>s.toLowerCase().replace(/[^a-z0-9' ]/g,' ').split(/\s+/).filter(Boolean)
const id=process.argv[2];const it=d[id];const s=src.find(x=>x.id===id)
const pw=words(s.sentences.map(x=>x.text).join(' '));const g=new Set();for(let i=0;i+8<=pw.length;i++)g.add(pw.slice(i,i+8).join(' '))
const L=it.lecture;const st=[];for(const f of [L.open,L.transform,...Object.values(L.lures).flatMap(l=>[l.long,l.short])])for(const c of f.cues)for(const x of c.s)st.push(typeof x==='string'?x:x.en)
const all=[...st,it.case_line.cue,...Object.values(it.note.lureHow||{})].join(' \n ');const w=words(all)
for(let i=0;i+8<=w.length;i++)if(g.has(w.slice(i,i+8).join(' ')))console.log(w.slice(i,i+8).join(' '))
