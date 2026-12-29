// scripts/play/open-books/reviews/board-44-plan.cjs
// Read-only inputs; emits a review plan in this worktree, never edits queue or calls TTS.
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const here = __dirname;
const original = fs.readFileSync(path.join(here,'r28/isl3-audio-plan.json'));
const source = JSON.parse(original);
const selected = source.segments.filter(s => /^phonics-island-check-i3-l11-u[1456]-[1-5]$/.test(s.id) || ['phonics-island-words-hike','phonics-island-words-fail'].includes(s.id));
if (selected.length !== 22 || new Set(selected.map(s=>s.id)).size !== 22) throw new Error(`Unexpected requested segment count: ${selected.length}`);
const result = {kind:'board-44-island3-audio-subset', source_plan_sha256:crypto.createHash('sha256').update(original).digest('hex'), purpose:'20 assessment locations and hike/fail; review only; no phoneme or Korean',segments:selected};
const output = path.join(here,'board-44-tts-plan.json');
fs.writeFileSync(output, JSON.stringify(result,null,2)+'\n', {flag:'wx'});
console.log(JSON.stringify({output,sha256:crypto.createHash('sha256').update(fs.readFileSync(output)).digest('hex'),segments:selected.length}));
