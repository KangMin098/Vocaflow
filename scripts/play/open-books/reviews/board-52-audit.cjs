// scripts/play/open-books/reviews/board-52-audit.cjs
// Read-only inventory; output is a candidate report, not audio or publication approval.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const roots = {
  main:'D:/workspace/projects/vocaflow/main',
  app:'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration',
  world:'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-world',
  art:'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-papercut',
};
const json = p => JSON.parse(fs.readFileSync(p,'utf8'));
const digest = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const bpath = path.join(roots.app,'scripts/kids/phonics-island/phonics-island-release.bundle.json');
const ppath = path.join(__dirname,'r28/isl3-audio-plan.json');
const bundle = json(bpath), plan = json(ppath);
const queue = json(path.join(roots.main,'scripts/kids/voice/queue/queue.json'));
const ledger = json(path.join(roots.main,'scripts/kids/voice/queue/ledger.json'));
const swaps = Object.fromEntries(Object.entries(roots).map(([key,root]) => [key,json(path.join(root,'apps/web/src/lib/play-content/voice-g1.json')).swap || {}]));
const rows = [];
for (const quiz of bundle.quizzes.filter(q=>/^i3-/.test(q.unitId))) for (const q of quiz.questions) {
  const id = 'phonics-island-' + q.promptAudio.split('/').pop().replace(/\.wav$/,'');
  const segment = plan.segments.find(s=>s.id===id && s.out===q.promptAudio);
  if (!segment || segment.text !== q.answer || segment.role !== 'quiz') throw Error('plan mismatch '+id);
  const clip = ledger.clips[segment.key];
  const queueItems = queue.items.filter(i=>(i.segments||[]).some(s=>s.key===segment.key));
  const paths = Object.fromEntries(Object.entries(roots).map(([key,root])=>{
    const resolved=swaps[key][q.promptAudio] || q.promptAudio;
    const disk=path.join(root,'apps/web/public',resolved.replace(/^\//,''));
    return [key,{resolved,swap:resolved!==q.promptAudio,exists:fs.existsSync(disk),sha256:fs.existsSync(disk)?digest(disk):null}];
  }));
  const candidate = clip ? (()=>{const disk=path.join(roots.main,'apps/web/public',clip.out.replace(/^\//,'')); return {id:clip.id,path:clip.out,voice:clip.voice,model:clip.model,sha256:clip.sha256,actual:fs.existsSync(disk)?digest(disk):null,request:clip.request};})() : null;
  rows.push({unit:quiz.unitId,question:q.id,answer:q.answer,promptAudio:q.promptAudio,voice:segment.voice,style:segment.style,key:segment.key,paths,candidate,queue:queueItems.map(i=>({id:i.id,state:i.state,approved:i.approved,verdicts:(i.verdicts||[]).filter(v=>(i.segments||[]).some(s=>s.key===segment.key&&s.id===v.id))}))});
}
if (rows.length!==150 || new Set(rows.map(r=>r.promptAudio)).size!==150) throw Error('not 150 unique paths');
const byKey = new Map(); for(const row of rows){const x=byKey.get(row.key)||[];x.push(row.question);byKey.set(row.key,x);}
const summary={questions:rows.length,answers:new Set(rows.map(x=>x.answer)).size,uniqueKeys:byKey.size,exactCandidate:rows.filter(x=>x.candidate&&x.candidate.sha256===x.candidate.actual).length,queued:rows.filter(x=>x.queue.some(i=>i.state==='queued')).length,allTargetPresent:Object.fromEntries(Object.keys(roots).map(k=>[k,rows.filter(x=>x.paths[k].exists).length]))};
const out={source:{bundle_sha256:digest(bpath),plan_sha256:digest(ppath),queue_sha256:digest(path.join(roots.main,'scripts/kids/voice/queue/queue.json')),ledger_sha256:digest(path.join(roots.main,'scripts/kids/voice/queue/ledger.json'))},summary,rows,duplicateKeys:[...byKey].filter(([,v])=>v.length>1).map(([key,questions])=>({key,questions}))};
const dest=path.join(__dirname,'board-52-assessments.json'); fs.writeFileSync(dest,JSON.stringify(out,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({output:dest,sha256:digest(dest),summary}));
