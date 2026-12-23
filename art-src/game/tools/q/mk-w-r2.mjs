// art-src/game/tools/q/mk-w-r2.mjs — 3차 §1 낱말 그림 다시 그리기(1회차 판정 탈락 13개).
// 판정자의 고침(fix)을 낱말 설명에 넣는다. 시트는 2×2 칸에 2~4개(빈 칸은 비워 둔다) → W/sheet-r2-NN.png.
// 자르기: node tools/sheet-cut.cjs --q tools/q/w-r2.json --out W/words-r2
import fs from 'node:fs'
import { STYLE } from '../prompts.mjs'

const R2 = {
  white: 'a white paint splash cut from white paper with a white paintbrush lying beside it; clean cut paper edge with only a subtle warm-grey side thickness, no grey halo, no ground shadow ring around the splash or the small dots',
  box: 'a cute handmade papercraft box: soft rounded thick-card edges, warm saturated orange card with a contrasting blue lid flap half open, empty, no photoreal corrugated cardboard texture',
  hand: 'one open hand in a relaxed side-angled waving pose with the four fingers held close together and the thumb relaxed (fingers NOT spread wide), cut at the wrist, layered peach felt paper',
  water: 'a small blue paper jug pouring a smooth stream of water into a round shallow blue basin with gentle ripples (no single falling drop, no cloud)',
  mom: 'a tall grown-up lilac axolotl paper puppet with adult proportions (long body, taller than a child) wearing a yellow daisy apron and holding a small woven basket',
  sister: 'a small child-sized peach-yellow axolotl paper puppet with a big yellow bow, wearing a mint-green dress with no flowers, holding one red flower',
  sit: 'a plain pale-blue axolotl paper puppet with no clothes or costume, sitting on a small wooden stool, seen from the side so the bent sitting pose is clear',
  eat: 'a plain pale-blue axolotl paper puppet with no clothes or costume, biting a red apple held in both hands, cheeks puffed',
  hair: 'a simple round peach paper head shape seen from the back-side with a big mop of curly brown paper hair on top (no face, not on a pole or stand)',
  arm: 'one whole bent arm from shoulder to wrist with the elbow clearly bent, layered peach felt paper, the whole arm fully inside the frame with generous empty margin on every side (no hand, nothing cut off)',
  leg: 'one whole leg from hip to bare foot with the knee bent, layered peach felt paper, the whole leg including the foot fully inside the frame with generous empty margin on every side',
  big: 'a huge grey paper elephant standing next to a tiny red ladybug on the ground, the size difference very clear',
  small: 'a tiny brown paper ant standing next to a giant green leaf that towers over it, the size difference very clear',
}
const head = 'Please create an image (square 1024x1024). Use the attached three images as the exact style, material, lighting and camera reference. ' + STYLE + ' '
const QUAD = ['TOP-LEFT', 'TOP-RIGHT', 'BOTTOM-LEFT', 'BOTTOM-RIGHT']
const N = ['ONE', 'TWO', 'THREE', 'FOUR']
const prompt = (ws) =>
  head +
  `A 2x2 sheet of ${N[ws.length - 1]} separate papercraft objects, one in each of the first ${N[ws.length - 1].toLowerCase()} quadrants${ws.length < 4 ? ' (leave the remaining quadrant completely empty)' : ''}, with wide empty transparent space between them so they never touch or overlap and nothing touches the quadrant borders. ` +
  ws.map((w, i) => `${QUAD[i]}: A single papercraft object representing "${w}": ${R2[w]}.`).join(' ') +
  ` Every object: same material, light and camera as the references, front view from slightly above, centered in its quadrant, small soft contact shadow. Transparent background (PNG with alpha). No text, no letters, no numbers, no humans.`

const sheets = [['white', 'box', 'hand', 'water'], ['mom', 'sister', 'sit', 'eat'], ['hair', 'arm', 'leg'], ['big', 'small']]
const q = sheets.map((ws, n) => ({ rel: `W/sheet-r2-${String(n + 1).padStart(2, '0')}.png`, words: ws, text: prompt(ws) }))
fs.writeFileSync(new URL('./w-r2.json', import.meta.url), JSON.stringify(q))
console.log(q.length, 'sheets', q.flatMap((s) => s.words).length, 'words')
