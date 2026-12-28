// art-src/game/phonics-finish-r36/refine-quality.cjs
// Add the user's finish standard only to never-submitted scene requests.
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, 'production.json');
const plan = JSON.parse(fs.readFileSync(file, 'utf8'));
let refined = 0;
for (const item of plan.items) {
  if (item.method !== 'scene-art' || item.status !== 'NOT_PRODUCED' || item.calls || item.candidates) continue;
  if (item.prompt.includes('Finish standard:')) continue;
  item.prompt += ' Finish standard: polished custom educational illustration with precise consistent colored outlines, clean solid fills, optical balance and deliberate negative space. Crisp alpha edges with no accidental white fringe, colored haze, noise, plastic rendering or clipping. Anatomy, paw contacts, props and overlaps must be intentional and readable. Keep each recurring actor in the SAME relative left/right position across comparison panels, with consistent size, clothing and colors. For transfers, make the giver, receiver, actual receiving contact and direction unambiguous; use a simple pictorial directional arrow only when needed. At 145px the concept must remain readable without hunting for tiny details. Keep the required evidence prominent and omit decorative storytelling unrelated to the word.';
  refined++;
}
fs.writeFileSync(file, JSON.stringify(plan, null, 2) + '\n');
console.log(JSON.stringify({ unsubmitted_prompts_refined: refined, submitted_prompts_preserved: true }));
