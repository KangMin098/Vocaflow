// art-src/game/phonics-finish-r36/reserve-revision.cjs
// One bounded edit per held scene. Preserve the original candidate and every vote.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const root = path.resolve(__dirname, '../../..');
const file = path.join(__dirname, 'production.json');
const plan = JSON.parse(fs.readFileSync(file, 'utf8'));
const revisions = JSON.parse(fs.readFileSync(path.join(__dirname, 'targeted-revisions.json'), 'utf8'));
const word = process.argv.find(arg => arg.startsWith('--word='))?.slice(7);
const row = plan.items.find(item => item.word === word);
const revision = revisions.items.find(item => item.word === word);
if (!row || !revision || revision.reviews.length !== 2 || row.calls !== 1 || !row.candidates || row.status === 'GENERATION_STARTED' || row.status === 'DELIVERED') throw Error('Exactly one held original with both reviews required');
if (plan.items.some(item => item.status === 'GENERATION_STARTED')) throw Error('Preserve active production');
const target = row.candidates[0];
if (target.path !== revision.target.path || target.sha256 !== revision.target.sha256 || sha(fs.readFileSync(path.join(root, target.path))) !== target.sha256) throw Error('Revision target changed');
for (const review of revision.reviews) if (sha(fs.readFileSync(path.join(root, review.path))) !== review.sha256) throw Error('Hold review changed');
row.previous_attempts ??= [];
row.previous_attempts.push({ prompt: row.prompt, references: row.references, candidates: row.candidates, calls: row.calls, reviews: revision.reviews, reason: revision.reason });
row.prompt = revision.prompt;
row.references = [...row.references.filter(ref => !ref.role || ref.role === 'style_reference').slice(0, 2), { ...target, role: 'edit_target' }];
row.calls = 2;
row.status = 'GENERATION_STARTED';
delete row.candidates;
delete row.technical_ok;
fs.writeFileSync(file, JSON.stringify(plan, null, 2) + '\n');
console.log(JSON.stringify({ word, prompt: row.prompt, references: row.references.map(ref => ref.path), revision: 'r2' }));
