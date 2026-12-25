// art-src/game/cutout/codex-sheet.mjs
// 17회차 — 움직임용 원화 「조각 판」을 Codex CLI 내장 이미지 생성으로 그린다(PLAN.md §1).
// 판 하나 = 조각 여러 개를 넓게 띄워 한 장에. 투명 PNG 를 먼저 요청하고, 알파가 없으면 청록(#00FFFF) 바탕으로 다시 그린다.
// 단계 상한: 생성 한 번 6분(넘으면 그 판은 실패로 적고 다음으로). 판정은 하지 않는다(두 판정은 따로).
// 사용(art-src/game 에서): node cutout/codex-sheet.mjs <sheet id>[,<sheet id>...] [--key cyan] [--fix "..."]
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const CX = process.env.CODEX_HOME || path.join(process.env.USERPROFILE || '', '.codex')
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d }
const LIMIT_MS = 6 * 60 * 1000
const LOG = path.join(HERE, 'codex-runs.jsonl')

const STYLE = 'Same handmade papercraft style as the attached reference: layered cut cardstock with soft paper fibre texture and thin paper edges, flat even studio light.'
const RULES = (key) => [
  key === 'cyan'
    ? 'Background: one flat solid pure cyan colour (#00FFFF) filling the whole canvas, no gradient, no texture, no floor. Cyan must not appear anywhere on the pieces — no light-blue, sky-blue, turquoise or cyan tones at all, not even in highlights.'
    : 'Background: fully TRANSPARENT (PNG alpha). No backdrop, no floor, no paper sheet behind the pieces.',
  'NO shadows of any kind (no drop shadow, no cast shadow, no ground shadow), no stand, no cardboard disc, no base.',
  'Every piece is separate, with wide empty space between pieces (no piece touches another). Each piece appears exactly once.',
  'At each joint end, the piece continues past the joint with a rounded end (a round cap about 12% of the piece length) so it can overlap the neighbouring piece.',
  'No text, no letters, no numbers, no labels, no humans, no logos. Do not make it look like any existing cartoon, game or brand character.',
].join(' ')

const PIP = 'PIP, the pink paper axolotl from the attached reference image (same colours, same proportions, same paper look)'
const FRIEND = 'One full-body character in the same handmade papercraft world and the same chunky, rounded, friendly proportions as PIP (attached; style reference only — do not draw Pip, do not copy Pip\'s beanie, top or compass): standing straight, seen from the front, arms (or wings/flippers) held a little away from the body, legs apart and not overlapping, centered with wide empty space around. An original character that must not look like any existing cartoon, game, toy or brand character. Character:'
const CONCH_REFS =['F/prop-conch.png', 'ref/ref-pip.png']
const CONCH = 'Cut-out pieces for the island-1 SOUND monument in the same papercraft world as the attached conch (first attached image) and PIP (second attached image, style only — do not draw Pip):'
const SYM_REFS = ['ref/ref-props.png', 'ref/ref-pip.png']
function symbolSheets(sym, what, levels) {
  return Object.fromEntries(levels.map((t, i) => [`${sym}-l${i + 1}`, { refs: SYM_REFS, text: `Cut-out pieces for the ${what}, in the same papercraft world as the attached props (first image) and PIP (second image, style only — do not draw Pip), laid out in two rows of three, in reading order (top row left to right, then bottom row left to right): ${t}` }]))
}

// 섬 친구 조각 판 — 통과한 정본(첫 첨부)과 같은 인물. 판 둘: 머리·몸(+소품) · 팔다리.
const FP = (who) => `Cut-out puppet parts of the attached character (${who}; first attached image is the approved model sheet — same colours, same shapes, same paper look, same scale)`
function friendParts(id, canon, who, head, limbs) {
  return {
    [`${id}-head`]: { refs: [canon], text: `${FP(who)}, laid out flat with wide space: ${head}` },
    [`${id}-limbs`]: { refs: [canon], text: `${FP(who)}, laid out flat in a grid with wide space: ${limbs} Each piece is a short rounded paper piece with rounded joint caps at both ends.` },
  }
}
const MAMMAL_LIMBS = 'EIGHT separate limb pieces — left upper arm, left lower arm with its simple round paw, right upper arm, right lower arm with its paw, left upper leg, left lower leg with its foot, right upper leg, right lower leg with its foot.'
const BIRD_LIMBS = 'FOUR separate pieces — the left wing, the right wing (mirror image), the left leg with its foot, the right leg with its foot.'
export const SHEETS = {
  'pip-head': { refs: ['ref/ref-pip.png'], text: `Cut-out puppet parts of ${PIP}, laid out flat in a row, front view, same scale as the reference: (1) the HEAD only — the round pink face with its pink cheek blush, WITHOUT eyes, WITHOUT mouth, WITHOUT the beanie and WITHOUT the gills (a blank smooth pink face shape, with a rounded neck tab at the bottom); (2) the BEANIE only — the green ribbed beanie with the two cream stripes and the small yellow shell on top, empty inside (no head under it).` },
  'pip-gills': { refs: ['ref/ref-pip.png'], text: `Cut-out puppet parts of ${PIP}, laid out flat in two rows, same scale as the reference: SIX single feathery pink gill stalks, each one separate — top row three LEFT-side gills (upper, middle, lower), bottom row three RIGHT-side gills (upper, middle, lower, mirror images). Each gill has a rounded root tab where it joins the head.` },
  'pip-body': { refs: ['ref/ref-pip.png'], text: `Cut-out puppet parts of ${PIP}, laid out flat, front view, same scale as the reference: (1) the TORSO only — the yellow sleeveless top with the navy-and-red compass pendant on its yellow cord, and the navy cuffed shorts with the yellow button, WITHOUT head, arms, legs or tail (rounded tabs at the neck, shoulders and hips); (2) the TAIL only — the pink tail as one piece with a rounded root tab.` },
  'pip-limbs': { refs: ['ref/ref-pip.png'], text: `Cut-out puppet parts of ${PIP}, laid out flat in a grid, same scale as the reference, all pink skin: EIGHT separate limb pieces — left upper arm, left lower arm with a simple round hand (no fingers), right upper arm, right lower arm with a simple round hand, left upper leg, left lower leg with a simple round foot (no toes), right upper leg, right lower leg with a simple round foot. Each piece is a short rounded paper capsule with rounded joint caps at both ends.` },
  // 섬 친구 다섯 — 정본 전신(움직임 조각의 기준). 서 있는 정면 자세 · 팔은 몸에서 조금 떨어지고 다리는 겹치지 않는다(조건 6).
  'friend-hedgehog': { refs: ['ref/ref-pip.png'], text: `${FRIEND} the PENCIL HEDGEHOG of island 2 (letters): a small warm-brown paper hedgehog with a cream face and belly, whose back quills are short coloured-pencil shapes (sharpened tips in red, yellow, green and blue), round dot eyes, a small black nose, a little smile; wears a small cream paper scarf; holds nothing (the pencil prop is drawn separately later).` },
  'friend-frog': { refs: ['ref/ref-pip.png'], text: `${FRIEND} the ECHO FROG of island 3 (sound machines): a round teal-green paper frog with a pale-yellow belly and a big round pale-yellow throat pouch, large round eyes on top of the head with dot pupils, a wide gentle smile; wears small orange paper ear-muffs on a band; holds nothing.` },
  'friend-squirrel': { refs: ['ref/ref-pip.png'], text: `${FRIEND} the POST SQUIRREL of island 4 (shops and windmill): a russet-orange paper squirrel with a cream belly and a big fluffy curled tail, round dot eyes, small smile; wears a small blue paper postal cap (no letters, no logo) and a brown paper satchel strap across the body (the satchel bag itself is drawn separately later); holds nothing.` },
  'friend-penguin': { refs: ['ref/ref-pip.png'], text: `${FRIEND} the CONDUCTOR PENGUIN of island 5 (vehicles): a round navy-and-white paper penguin with a short orange beak and orange feet, round dot eyes; wears a small red paper conductor cap with a short brim (no letters, no badge text) and a little golden paper whistle on a cord around the neck; flippers held slightly away from the body.` },
  'friend-owl': { refs: ['ref/ref-pip.png'], text: `${FRIEND} the STORY OWL of island 6 (pop-up stage, castle): a round plum-purple paper owl with a lilac face disc, big round eyes with dot pupils, a small yellow beak, soft layered paper feathers on the chest; wears a small mustard paper bow tie; wings held slightly away from the body; holds nothing (the book prop is drawn separately later).` },
  // 섬 1 소라 상징물 — 부분(레벨) 다섯 × 유닛 조각 여섯. 판마다 두 줄 세 칸, 읽는 차례(위 줄 왼→오, 아래 줄 왼→오)가 쌓는 차례다.
  'conch-l1': { refs: CONCH_REFS, text: `${CONCH} SIX separate pieces for the BASE of a monument, laid out in two rows of three, in this reading order: six round corrugated-cardboard disc layers seen from the front and slightly above, each a thick flat disc with visible corrugated edge, going from the LARGEST (piece 1) to the SMALLEST (piece 6), each about 12% narrower than the one before, alternating kraft-brown and pale sand colours.` },
  'conch-l2': { refs: CONCH_REFS, text: `${CONCH} SIX separate pieces that stack into ONE big spiral conch shell like the attached conch (same pink and orange bands, same paper look), laid out in two rows of three, in this reading order: (1) the big round body whorl with the open cream-peach mouth, (2) the next spiral ring, (3) a smaller spiral ring, (4) a smaller spiral ring, (5) a small spiral ring, (6) the tiny pointed tip. Each ring is a short thick round band (pink or orange, alternating), each smaller than the one before.` },
  'conch-l3': { refs: CONCH_REFS, text: `${CONCH} SIX separate curling paper WIND RIBBONS (soft swirling strips of cream and pale-peach paper, like a breeze drawn in cut paper, each with one curled end), laid out in two rows of three, in this reading order from the SHORTEST (piece 1) to the LONGEST (piece 6). No faces, no birds.` },
  'conch-l4': { refs: CONCH_REFS, text: `${CONCH} SIX separate pieces that join end to end into ONE golden-yellow paper HORN (a long tube that widens into a round open flared mouth; it is a horn, not a bell — no bells anywhere), laid out in two rows of three, in this reading order: (1) the small round mouthpiece, (2) a short straight tube, (3) a short straight tube, (4) a slightly wider tube, (5) a wider cone-shaped tube, (6) the big round flared open end. Each piece has rounded overlapping joint ends.` },

  ...friendParts('hedgehog', 'cutout/friends/canon/hedgehog.png', 'the pencil hedgehog', '(1) the HEAD with its coloured-pencil quills, pointed snout, nose and ears but WITHOUT eyes and WITHOUT mouth (blank face, rounded neck tab), (2) the TORSO with its back quills and cream belly, WITHOUT the scarf (rounded tabs at neck, shoulders, hips), (3) the cream SCARF alone.', MAMMAL_LIMBS),
  ...friendParts('squirrel', 'cutout/friends/canon/squirrel.png', 'the post squirrel', '(1) the HEAD with ears, tufts, cheeks, nose and buck teeth area but WITHOUT eyes and WITHOUT mouth (blank face, rounded neck tab), (2) the blue CAP alone, (3) the TORSO with its cream belly WITHOUT strap or satchel (rounded tabs), (4) the strap and satchel with the acorn as one piece, (5) the big curled TAIL alone with a rounded root tab.', MAMMAL_LIMBS),
  ...friendParts('penguin', 'cutout/friends/canon/penguin.png', 'the conductor penguin', '(1) the HEAD with its white face patch and orange beak but WITHOUT eyes (no eyes at all, rounded neck tab), (2) the red conductor CAP alone, (3) the round navy-and-white BODY with the gold whistle on its cord (rounded tabs for wings and legs).', BIRD_LIMBS),
  ...friendParts('frog', 'cutout/friends/canon/frog.png', 'the echo frog', '(1) the HEAD with its big round eye bumps but WITHOUT pupils/eyes drawn and WITHOUT mouth (blank eye bumps, blank face, rounded neck tab), (2) the EARMUFFS alone (band with both muffs as one piece), (3) the TORSO with its yellow throat pouch (rounded tabs at shoulders and hips).', MAMMAL_LIMBS.replace('round paw', 'round webbed hand').replace('its paw', 'its webbed hand')),
  ...friendParts('owl', 'cutout/friends/canon/owl.png', 'the story owl', '(1) the HEAD with its lilac face disc, ear tufts and small yellow beak but WITHOUT eyes (no eyes at all, rounded neck tab), (2) the mustard BOW TIE alone, (3) the round plum BODY with layered chest feathers (rounded tabs for wings and legs).', BIRD_LIMBS),
  // 섬 2~5 상징물 — 소라와 같은 법(판마다 두 줄 세 칸 · 읽는 차례 = 쌓는 차례).
  ...symbolSheets('tower', 'island-2 LETTERS monument, a tall BLOCK TOWER', [
    'SIX plain paper toy blocks (cubes seen from the front and slightly above, all the SAME size), colours in order: red, yellow, deep navy, green, orange, purple. Plain faces — absolutely no letters, no numbers, no symbols on any face.',
    'SIX plain paper toy blocks (cubes seen from the front and slightly above, all the SAME size), colours in order: deep navy, green, orange, purple, red, yellow. Plain faces — absolutely no letters, no numbers, no symbols.',
    'SIX plain paper toy blocks (cubes seen from the front and slightly above, all the SAME size), colours in order: green, red, purple, yellow, deep navy, orange. Plain faces — no letters, no numbers, no symbols.',
    'SIX plain paper toy blocks (cubes seen from the front and slightly above, all the SAME size), colours in order: orange, deep navy, yellow, red, purple, green. Plain faces — no letters, no numbers, no symbols.',
    'SIX pieces for the TOP of the tower: (1) a yellow paper block, (2) a red paper block, (3) a deep navy paper block (cubes the same size, plain, no letters), (4) a small pointed triangle roof in red paper, (5) a short thin brown paper flag pole, (6) a small plain cream paper pennant flag (no symbols).',
  ]),
  ...symbolSheets('xylo', 'island-3 SOUND MACHINES monument, a XYLOPHONE BRIDGE that climbs like stairs', [
    'SIX pieces for the FIRST span of the bridge: (1) a short sturdy kraft-brown paper support pillar (front view, a tall rectangle with a rounded top cap), (2) a flat wooden-look paper deck plank (long thin horizontal bar), then (3)-(6) four rounded xylophone key bars standing upright (vertical rounded rectangles with two small round pins), colours red, orange, yellow, green, each about 10% shorter than the one before.',
    'SIX pieces for the SECOND span: (1) a support pillar a little taller than a short pillar, (2) a flat deck plank, (3)-(6) four upright rounded xylophone key bars in lime, deep navy, indigo, purple, each about 10% shorter than the one before.',
    'SIX pieces for the THIRD span: (1) a taller support pillar, (2) a flat deck plank, (3)-(6) four upright rounded xylophone key bars in pink, red, orange, yellow, each about 10% shorter than the one before.',
    'SIX pieces for the FOURTH span: (1) a tall support pillar, (2) a flat deck plank, (3)-(6) four upright rounded xylophone key bars in green, lime, deep navy, purple, each about 10% shorter than the one before.',
    'SIX pieces for the TOP span: (1) the tallest support pillar, (2) a flat deck plank, (3) one round paper mallet (a ball on a short stick), (4) a second round paper mallet, (5) a small curled paper music-wave ribbon (no notes symbols), (6) a slightly bigger curled music-wave ribbon.',
  ]),
  ...symbolSheets('mill', 'island-4 SHOPS monument, a WORD WINDMILL', [
    'SIX rounded grey-and-sand paper FOUNDATION STONES (flat rounded rocks seen from the front), from the WIDEST (piece 1) to the narrowest (piece 6), each about 10% narrower than the one before.',
    'SIX horizontal bands that stack into ONE tapering round windmill TOWER (cream and soft sage-green paper bands, alternating), from the WIDEST bottom band (piece 1) to the narrowest top band (piece 6), each about 9% narrower; piece 3 has a small round window cut-out (no glass reflections, no text).',
    'SIX pieces for the windmill HEAD: (1) a red paper cone roof cap, (2) a round golden hub, then (3)-(6) four identical long sails, each a thin pole with a lattice of cream paper panels (all four the same shape and size).',
    'SIX round paper GEARS with simple teeth (no numbers), colours gold, copper, gold, copper, gold, copper, from the BIGGEST (piece 1) to the smallest (piece 6), each about 12% smaller.',
    'SIX pieces for a small MILL HOUSE beside the windmill: (1) a square cream paper wall, (2) a brown pointed paper roof, (3) a rounded wooden-look paper door, (4) a small square window, (5) a plump flour sack, (6) a second smaller flour sack (sacks plain, no letters).',
  ]),
  ...symbolSheets('station', 'island-5 VEHICLES monument, a PAPER TRAIN STATION', [
    'SIX identical straight pieces of paper RAILWAY TRACK seen from the front and slightly above (two grey rails on brown sleepers), each a long horizontal strip.',
    'SIX pieces for one paper RAILWAY SIGNAL: (1) a small grey base block, (2) a tall thin grey pole, (3) a dark navy rounded lamp box, (4) a round red lamp, (5) a round yellow lamp, (6) a round green lamp.',
    'SIX pieces for one paper TOY TRAIN ENGINE seen from the side: (1) the long round deep navy boiler body, (2) the red driver cab, (3) a black chimney, (4) a front red round wheel, (5) a middle red round wheel, (6) a back red round wheel (wheels the same size).',
    'SIX pieces for a small paper STATION building: (1) a long flat grey platform, (2) a cream wall, (3) a big red pointed roof, (4) a rounded door, (5) a round window, (6) a small wooden bench (no signs, no clocks, no text).',
    'SIX pieces for a paper TUNNEL: (1) a big rounded green paper hill shape (a tall dome) with a clear DARK brown-black arched tunnel opening cut into the bottom centre of the hill (the opening is about one third of the hill width), then (2)-(6) FIVE IDENTICAL grey paper arch stones — each one the same short gently curved wedge block (like one slice of a ring), all drawn upright in the same orientation, same size, same shape (no text).',
  ]),
  'conch-l5': { refs: CONCH_REFS, text: `${CONCH} SIX separate pieces of ONE small paper FLAG for the top of a monument, laid out in two rows of three, in this reading order: (1) a straight thin brown paper flag pole, (2) a red paper triangle pennant, (3) a yellow paper triangle pennant, (4) a pink paper triangle pennant, (5) an orange paper triangle pennant (pennants 2-5 the same size and shape, plain, no symbols), (6) one round golden paper ball for the top of the pole.` },
}

function run(cmd, args, input) {
  return new Promise((resolve) => {
    const ch = spawn(cmd, args, { cwd: GAME, shell: true })
    let out = ''
    const timer = setTimeout(() => { out += '\n[TIMEOUT]'; ch.kill() }, LIMIT_MS)
    ch.stdout.on('data', (d) => { out += d })
    ch.stderr.on('data', (d) => { out += d })
    if (input !== undefined) { ch.stdin.write(input); ch.stdin.end() }
    ch.on('close', (code) => { clearTimeout(timer); resolve({ code, out }) })
  })
}
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [])

export async function draw(id, key = 'alpha', fix = '') {
  const s = SHEETS[id]
  const dir = path.join(HERE, '_wip', id.split('-')[0])
  fs.mkdirSync(dir, { recursive: true })
  const k = 1 + Math.max(0, ...fs.readdirSync(dir).map((f) => f.match(new RegExp(`^${id}\\.r(\\d+)\\.png$`))).filter(Boolean).map((m) => Number(m[1])))
  const names = s.refs.map((r, i) => `${i + 1}) ${path.basename(r)}`).join(', ')
  const prompt = `Use your built-in image generation tool exactly ONCE to create the image described below. The attached images are the references, in this order: ${names}. Do not write code, do not run shell commands, do not create or edit files yourself; just generate the one image.\n\n${s.text} ${STYLE} ${RULES(key)}${fix ? ` FIX FROM REVIEW: ${fix}` : ''}`
  const t0 = Date.now()
  const r = await run('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', GAME, ...s.refs.flatMap((f) => ['-i', path.join(GAME, f)]), '-'], prompt)
  const sid0 = r.out.match(/session id:\s*([0-9a-f-]{36})/i)?.[1]
  const imgs = sid0 ? walk(path.join(CX, 'generated_images', sid0)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs) : []
  let saved = null
  if (imgs.length) {
    const out = path.join(dir, `${id}.r${k}.png`)
    const meta = await sharp(imgs[0]).metadata()
    await sharp(imgs[0]).png().toFile(out)
    const { data, info } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    let clear = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] < 16) clear++
    saved = { rel: path.relative(GAME, out).replace(/\\/g, '/'), w: meta.width, h: meta.height, src_alpha: !!meta.hasAlpha, clear_ratio: +(clear / (info.width * info.height)).toFixed(3) }
  }
  const row = { at: new Date(t0).toISOString(), id, k, key, engine: 'codex-cli image_generation (r17 cutout)', gen_sec: +((Date.now() - t0) / 1000).toFixed(1), exit: r.code, timeout: r.out.includes('[TIMEOUT]'), saved, fix: fix || null }
  fs.appendFileSync(LOG, JSON.stringify(row) + '\n')
  return row
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ids = (argv.find((a, i) => !a.startsWith('--') && !['--key', '--fix'].includes(argv[i - 1])) || '').split(',').filter(Boolean)
  await Promise.all(ids.map(async (id) => console.log(JSON.stringify(await draw(id, opt('--key', 'alpha'), opt('--fix', ''))))))
}
