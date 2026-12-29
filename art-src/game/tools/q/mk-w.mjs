// art-src/game/tools/q/mk-w.mjs — 3차 §1: 섬 1 낱말 74개를 기준 재료로(2×2 한 장에 넷 → 잘라서 낱말마다 한 장).
// 낱말마다 다른 섬 1 낱말과 헷갈리지 않게 구분점을 적는다(sun/star, cat/dog, head/hair, leg/foot/shoe, rain/water …).
// 사람 얼굴 금지 → 가족·감정·동작 낱말은 핍이 아닌 다른 색 아홀로틀 종이 인형(사용자 확인 거리로 남긴다).
import fs from 'node:fs'
import { STYLE } from '../prompts.mjs'

export const WORDS = {
  sun: 'a round golden-yellow sun disc ringed with many orange triangular paper rays, simple dot eyes and a smile',
  moon: 'a pale lemon crescent moon (thin curved shape, no rays), sleepy closed eyes',
  rain: 'a small blue-grey cloud with three blue teardrop raindrops hanging below it on short threads',
  star: 'a plain five-pointed golden star with sharp-ish rounded points, no rays, no face',
  book: 'a closed hardcover picture book standing upright, red cover with a cream spine, blank cover (no letters)',
  cup: 'a teal mug with a round handle, empty, seen from slightly above',
  hat: 'a red wide-brim sun hat with a yellow ribbon band',
  egg: 'one whole cream-white egg lying in a tiny brown paper-strip nest',
  red: 'a red paint splash cut from red paper with a red paintbrush lying beside it',
  blue: 'a blue paint splash cut from blue paper with a blue paintbrush lying beside it',
  pink: 'a pink paint splash cut from pink paper with a pink paintbrush lying beside it',
  yellow: 'a yellow paint splash cut from yellow paper with a yellow paintbrush lying beside it',
  green: 'a green paint splash cut from green paper with a green paintbrush lying beside it',
  orange: 'an orange paint splash cut from orange paper with an orange paintbrush lying beside it',
  brown: 'a brown paint splash cut from brown paper with a brown paintbrush lying beside it',
  black: 'a black paint splash cut from black paper with a black paintbrush lying beside it',
  white: 'a white paint splash cut from white paper (with a thin grey edge so it reads on white) and a white paintbrush beside it',
  one: 'a rounded cream paper tile holding exactly ONE big red paper dot in the middle',
  two: 'a rounded cream paper tile holding exactly TWO red paper dots side by side',
  three: 'a rounded cream paper tile holding exactly THREE red paper dots in a row',
  four: 'a rounded cream paper tile holding exactly FOUR red paper dots in a 2 by 2 square',
  five: 'a rounded cream paper tile holding exactly FIVE red paper dots like a dice five',
  six: 'a rounded cream paper tile holding exactly SIX red paper dots in two rows of three',
  seven: 'a rounded cream paper tile holding exactly SEVEN red paper dots: a row of four above a row of three',
  eight: 'a rounded cream paper tile holding exactly EIGHT red paper dots in two rows of four',
  nine: 'a rounded cream paper tile holding exactly NINE red paper dots in a 3 by 3 square',
  ten: 'a rounded cream paper tile holding exactly TEN red paper dots in two rows of five',
  bear: 'a chubby brown bear sitting, round ears, cream muzzle',
  bird: 'a small sky-blue songbird with a short pointed beak perched on a twig (no trumpet, not orange)',
  cat: 'an orange tabby cat sitting, pointed triangle ears, whiskers, long curled tail',
  cow: 'a white cow with black patches, small horns and a pink nose, standing side view',
  dog: 'a tan puppy with long floppy brown ears and a round black nose, sitting, wagging tail',
  fish: 'an orange fish with striped fins swimming to the left, side view',
  bag: 'a red school backpack with two straps and a front pocket',
  bed: 'a small wooden bed with a white pillow and a blue patchwork blanket, empty',
  box: 'a closed brown corrugated cardboard box with folded top flaps',
  door: 'a standalone green wooden door with a rounded top, a frame and a round gold knob',
  hand: 'one open cartoon hand with five fingers spread, peach paper, palm facing us',
  foot: 'one bare cartoon foot seen from the sole side with five round toes, peach paper',
  ear: 'one big cartoon ear, peach paper, curled inner fold',
  eye: 'one big cartoon eye: white almond shape, brown iris, dark pupil, three lashes on top',
  head: 'a round pink axolotl head only (no body) with dot eyes, small smile and short gill tufts',
  mouth: 'a big red smiling open mouth cut-out with a pink tongue, no teeth, no face around it',
  mom: 'a grown-up lavender axolotl paper doll wearing a yellow flower apron, standing, holding a small basket',
  dad: 'a grown-up mint-green axolotl paper doll wearing round glasses and a blue bow tie, standing',
  brother: 'a young boy peach axolotl paper doll wearing a red cap backwards, holding a ball',
  sister: 'a young girl lilac axolotl paper doll with a big yellow hair bow, holding a flower',
  baby: 'a tiny baby axolotl paper doll in a white diaper sitting, holding a rattle',
  family: 'four axolotl paper dolls of different sizes and colors (mint, lavender, peach, tiny pink baby) standing close together, holding hands',
  bread: 'a golden-brown loaf of bread with a few diagonal cuts on top',
  rice: 'a round blue bowl heaped with white rice grains and a pair of chopsticks resting on it',
  milk: 'a white milk bottle with a blue cap and a blue cow-spot band (no letters), beside a small splash',
  water: 'one big clear-blue water droplet with a little ripple splash at its base',
  cake: 'a pink layered birthday cake with white frosting and one lit candle on top',
  run: 'a peach axolotl paper doll running fast, one leg forward, arms swinging, small dust puffs behind',
  sit: 'a mint axolotl paper doll sitting on a small round stool, hands on knees',
  eat: 'a lavender axolotl paper doll taking a big bite of a sandwich held in both hands',
  sleep: 'a peach axolotl paper doll lying asleep on its side on a small pillow, eyes closed, a tiny blanket',
  up: 'a big green paper arrow pointing straight UP with a red balloon floating above it',
  down: 'a big orange paper arrow pointing straight DOWN with a small ball falling below it',
  big: 'a very big grey elephant standing, filling the space',
  small: 'a tiny red ladybug sitting alone on a small leaf, lots of empty space around',
  tree: 'a round green leafy tree with a brown trunk, no fruit',
  mouse: 'a small grey mouse with big round pink ears and a long thin tail, sitting',
  horse: 'a chestnut-brown horse with a dark mane standing side view',
  car: 'a small rounded red car with two black wheels, side view',
  shoe: 'one red sneaker with white laces, side view (no foot inside)',
  hair: 'a big fluffy wig of curly brown paper hair resting on a small round stand, no face',
  hot: 'a red soup pot with big curling white steam and small orange paper flames underneath',
  cold: 'a pale blue ice cube with frost and a white snowflake beside it',
  happy: 'a big round yellow face badge with a wide smile and squinting happy eyes',
  sad: 'a big round blue face badge with a frown and one teardrop',
  arm: 'one cartoon arm bent at the elbow, flexing a little muscle, peach paper, from shoulder to fist',
  leg: 'one bare cartoon leg from hip to foot, bent at the knee, peach paper, no shoe',
}

const head = 'Please create an image (square 1024x1024). Use the attached three images as the exact style, material, lighting and camera reference. ' + STYLE + ' '
export const sheetPrompt = (four) =>
  head +
  `A 2x2 sheet of FOUR separate papercraft objects, one in each quadrant, with wide empty transparent space between them so they never touch or overlap. ` +
  four.map((w, i) => `${['TOP-LEFT', 'TOP-RIGHT', 'BOTTOM-LEFT', 'BOTTOM-RIGHT'][i]}: A single papercraft object representing "${w}": ${WORDS[w]}.`).join(' ') +
  ` Every object: same material, light and camera as the references, front view from slightly above, centered in its quadrant, small soft contact shadow. Transparent background (PNG with alpha). No text, no letters, no numbers, no humans.`

const all = Object.keys(WORDS)
if (all.length !== 74) throw new Error('74 words expected, got ' + all.length)
const sheets = []
for (let i = 0; i < all.length; i += 4) sheets.push(all.slice(i, i + 4))
const q = sheets.map((four, n) => ({ rel: `W/sheet-${String(n + 1).padStart(2, '0')}.png`, words: four, text: sheetPrompt(four) }))
fs.writeFileSync(new URL('./w.json', import.meta.url), JSON.stringify(q))
console.log(q.length, 'sheets')
