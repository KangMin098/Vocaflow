// scripts/play/open-books/reviews/board-52-plan.cjs
// Creates a review-only plan excluding keys already in board-44-tts-plan.json.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const here=__dirname;
const read = p=>JSON.parse(fs.readFileSync(path.join(here,p),'utf8'));
const audit=read('board-52-assessments.json');
const previous=read('board-44-tts-plan.json');
const source=read('r28/isl3-audio-plan.json');
const existing=new Set(previous.segments.filter(s=>s.role==='quiz').map(s=>s.key));
const chosen=new Map();
for (const row of audit.rows) {
  if (existing.has(row.key) || row.candidate || row.queue.some(x=>x.state==='queued')) continue;
  const segment=source.segments.find(s=>s.key===row.key && s.id==='phonics-island-'+row.promptAudio.split('/').pop().replace(/\.wav$/,''));
  if (!segment) throw Error('missing segment '+row.question);
  if (!chosen.has(row.key)) chosen.set(row.key,segment);
}
if (existing.size!==17 || chosen.size!==96) throw Error(`unexpected counts ${existing.size}/${chosen.size}`);
const payload={kind:'board-52-island3-quiz-supplement',purpose:'96 distinct evaluation voice keys, excluding board-44 plan; review only',previous_plan_sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(here,'board-44-tts-plan.json'))).digest('hex'),audit_sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(here,'board-52-assessments.json'))).digest('hex'),segments:[...chosen.values()]};
const output=path.join(here,'board-52-tts-plan.json');fs.writeFileSync(output,JSON.stringify(payload,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({output,sha256:crypto.createHash('sha256').update(fs.readFileSync(output)).digest('hex'),segments:payload.segments.length}));
