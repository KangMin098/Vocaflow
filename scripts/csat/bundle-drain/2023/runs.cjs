// scripts/csat/bundle-drain/2023/runs.cjs — 지문 8낱말 연속 일치 위치 찾기(작성 보조)
const out=require('./items.out.json'),src=require('./input.json')
const words=s=>s.toLowerCase().replace(/[^a-z0-9' ]/g,' ').split(/\s+/).filter(Boolean)
for(const [id,it] of Object.entries(out.items)){const s=src.items.find(x=>x.id===id);const pw=words(s.sentences.map(x=>x.text).join(' '));const g=new Set();for(let i=0;i+8<=pw.length;i++)g.add(pw.slice(i,i+8).join(' '))
const L=it.lecture;const fr=[L.open,L.transform,...Object.values(L.lures).flatMap(l=>[l.long,l.short])];const strs=[];for(const f of fr)for(const c of f.cues)for(const x of c.s)strs.push(typeof x==='string'?x:x.en??x.to)
strs.push(it.case_line.cue,...Object.values(it.note.lureHow));const w=words(strs.join(' \n '));for(let i=0;i+8<=w.length;i++)if(g.has(w.slice(i,i+8).join(' ')))console.log(id,w.slice(i,i+8).join(' '))}
