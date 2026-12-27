// scripts/play/open-books/reviews/inspect-board37.cjs
const fs = require('fs');
const crypto = require('crypto');
const base = 'D:/workspace/projects/vocaflow/main/';
const ledger = JSON.parse(fs.readFileSync(base + 'scripts/kids/voice/queue/ledger.json', 'utf8'));
const queue = JSON.parse(fs.readFileSync(base + 'scripts/kids/voice/queue/queue.json', 'utf8'));
console.log(JSON.stringify({bookLane:queue.book_lanes['6190d0d2-5380-49ac-8a23-82cc6ab38dda']}));
const words = 'sing ring ship shop pick sick try dry name same hike fine line fail cook dark push wish fresh wash'.split(' ');
for (const word of words) {
  const clips = Object.values(ledger.clips).filter(c => c.id === 'word/' + word);
  const items = queue.items.filter(i => (i.segments || []).some(s => s.id === 'word/' + word || s.id === 'phonics-island-words-' + word || s.text === word));
  console.log(JSON.stringify({word, clips:clips.map(c => {const file = base + 'apps/web/public' + c.out; return {id:c.id,out:c.out,sha256:c.sha256,actual:fs.existsSync(file)?crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'):null,model:c.model,voice:c.voice,request:c.request};}),queue:items.map(i=>({id:i.id,state:i.state,approved:i.approved,matched:(i.segments||[]).filter(s=>s.text===word).map(s=>s.id),verdicts:(i.verdicts||[]).filter(v=>v.id==='word/'+word)}))}));
}
const missing = JSON.parse(fs.readFileSync('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/scripts/kids/phonics-island/missing-assets.json', 'utf8'));
for (const x of missing.audio.filter(x => /^phonics-island-check-i3-l11-u[1456]-[1-5]$/.test(x.id))) {
  const file = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/public' + x.path;
  const clips = Object.values(ledger.clips).filter(c=>c.id==='word/'+x.text);
  const pending = queue.items.filter(i=>(i.segments||[]).some(s=>s.id===x.id || s.text===x.text));
  console.log(JSON.stringify({assessment:x.id,text:x.text,path:x.path,fileExists:fs.existsSync(file),wordClips:clips.map(c=>({path:c.out,sha256:c.sha256,request:c.request})),requests:pending.map(i=>({id:i.id,state:i.state,approved:i.approved}))}));
}
for (const page of [4,5]) {
  const id = `narr/6190d0d2-5380-49ac-8a23-82cc6ab38dda/p0${page}s1-clear`;
  const clips = Object.values(ledger.clips).filter(c => c.id === id);
  const items = queue.items.filter(i => (i.segments || []).some(s => s.id === id));
  const aside = ['aside_batch','aside_meaning'].flatMap(section => Object.values(ledger[section] || {}).filter(c => c.id === id).map(c => ({section,...c})));
  console.log(JSON.stringify({id,clips:clips.map(c=>{const p=base+'apps/web/public'+c.out;return {...c,actual:fs.existsSync(p)?crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'):null}}),aside,queue:items.map(i=>({id:i.id,state:i.state,approved:i.approved,verdicts:(i.verdicts||[]).filter(v=>v.id===id)}))}));
}
