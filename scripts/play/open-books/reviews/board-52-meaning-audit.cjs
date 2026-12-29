// scripts/play/open-books/reviews/board-52-meaning-audit.cjs
// Inventory source words and sentence contexts; never assigns an art verdict.
const fs=require('fs'), path=require('path'), crypto=require('crypto');
const root='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration';
const source=path.join(root,'scripts/kids/phonics-island/phonics-island-release.bundle.json');
const bundle=JSON.parse(fs.readFileSync(source,'utf8'));
const words=['name','know','rich','believe','poor','fool'];
const result=Object.fromEntries(words.map(w=>[w,{word:w,assessments:[],activities:[],sentences:[]} ]));
const re=Object.fromEntries(words.map(w=>[w,new RegExp('(?:^|[^A-Za-z])'+w+'(?:$|[^A-Za-z])','i')]));
function walk(value,trail,visit){if(typeof value==='string')visit(value,trail);else if(Array.isArray(value))value.forEach((v,i)=>walk(v,[...trail,i],visit));else if(value&&typeof value==='object')for(const [k,v] of Object.entries(value))walk(v,[...trail,k],visit);}
for(const qz of bundle.quizzes.filter(q=>/^i3-/.test(q.unitId)))for(const q of qz.questions)for(const word of words){
  const choices=(q.choices||[]).filter(c=>c.word===word);
  if(choices.length)result[word].assessments.push({unit:qz.unitId,id:q.id,answer:q.answer,role:q.answer===word?'answer':'distractor',promptAudio:q.promptAudio,choice:choices});
}
for(const c of bundle.courses.filter(c=>/^i3-/.test(c.unitId)))for(const a of c.activities||[]){
  const hits=new Set();walk(a,[],(v,p)=>{for(const w of words)if(re[w].test(v)){
    if(v.toLowerCase()===w || (p[p.length-1]==='word' && v.toLowerCase()===w)) hits.add(w);
    else if(/\s/.test(v) && !String(p[p.length-1]).toLowerCase().includes('audio')) result[w].sentences.push({course:c.id,activity:a.id,kind:a.kind,field:p.join('.'),text:v});
  }});
  for(const w of hits)result[w].activities.push({course:c.id,activity:a.id,kind:a.kind});
}
const count=words.reduce((n,w)=>n+result[w].assessments.length,0);if(count!==11)throw Error('expected 11 assessment references, got '+count);
const out={source_sha256:crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),assessment_count:count,results:Object.values(result)};
const dest=path.join(__dirname,'board-52-meaning-evidence.json');fs.writeFileSync(dest,JSON.stringify(out,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(Object.fromEntries(words.map(w=>[w,{assessments:result[w].assessments.length,activities:result[w].activities.length,sentences:result[w].sentences.length}]))));
