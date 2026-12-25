// art-src/game/story/story-prompts.mjs
// 유닛 맞춤 이야기(유닛 1~5) 쪽 그림 프롬프트 정본 — 7회차 ②. 원문: Vocaflow-play-method-admin
//   scripts/play/own-stories/unit-fit-passed-20261223.json (읽기만). 쪽 문장이 말하는 것만 한 장면에 담는다.
// STORY_PAGES: 34쪽의 장면 설명 · storyPrompt(page, fix?) → ChatGPT 탭에 넣는 문장 · STORY_ITEMS: ledger.mjs 가 읽는 통과 쪽 목록(manifest.json 기준).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { STYLE } from '../tools/prompts.mjs'
import { R8_PAGES as R8_ONLY, MASTERS as R8_MASTERS, refs8, storyPrompt8 } from './story-r8.mjs'
import { R9_PAGES, R9_MASTERS } from './story-r9.mjs'
// 9회차 쪽도 8회차와 같은 형식·프롬프트(storyPrompt8)를 쓴다 — 「새 형식」 목록에 합친다
import { R9_FIX, R9_FIX_MASTERS } from './story-r9fix.mjs'
import { R10_FIX, R10_FIX_MASTERS } from './story-r10fix.mjs'
import { R11_FIX, R11_FIX_MASTERS } from './story-r11fix.mjs'
// 13회차: 섬 3 유닛 맞춤 네 편(33쪽 · 새 원화 18) — 새 쪽이라 덮어쓰는 앞 장면은 없다
import { R13_PAGES, R13_MASTERS } from './story-r13.mjs'
import { R16_PAGES, R16_MASTERS } from './story-r16.mjs' // 16회차 책 단위 미리 그리기
import { R16B_PAGES, R16B_MASTERS } from './story-r16b.mjs' // 16회차 나머지 21편(books-r16.json)
// 9회차 ① 정리 쪽(R9_FIX)은 같은 쪽의 7·8회차 장면을 덮어쓴다
// 10회차 정리 쪽(R10_FIX)은 9회차 정리 장면까지 덮어쓴다
// 11회차 정리 쪽(R11_FIX · 어드민 글그림 대조 탈락)은 앞 회차 장면을 모두 덮어쓴다
const key = (p) => `${p[0]}#${p[2]}`
const R10_KEYS = new Set(R10_FIX.map(key))
const R11_KEYS = new Set(R11_FIX.map(key))
const FIX_KEYS = new Set([...R9_FIX, ...R10_FIX, ...R11_FIX].map(key))
export const isFix11 = (p) => R11_KEYS.has(key(p))
export const isFix10 = (p) => R10_KEYS.has(key(p)) && !isFix11(p)
export const isFix = (p) => FIX_KEYS.has(key(p))
const R8_PAGES = [...R8_ONLY.filter((p) => !isFix(p)), ...R9_PAGES, ...R9_FIX.filter((p) => !R10_KEYS.has(key(p)) && !isFix11(p)), ...R10_FIX.filter((p) => !isFix11(p)), ...R11_FIX, ...R13_PAGES, ...R16_PAGES, ...R16B_PAGES]
export const ALL_MASTERS = { ...R8_MASTERS, ...R9_MASTERS, ...R9_FIX_MASTERS, ...R10_FIX_MASTERS, ...R11_FIX_MASTERS, ...R13_MASTERS, ...R16_MASTERS, ...R16B_MASTERS }
export const isR13 = (p) => R13_PAGES.some((x) => x[0] === p[0] && x[2] === p[2])
export const isR9 = (p) => R9_PAGES.some((x) => x[0] === p[0] && x[2] === p[2])

const HERE = path.dirname(fileURLToPath(import.meta.url))

const PIP = 'PIP, exactly the same character as in the attached reference (pink axolotl, three pairs of side gills, green beanie with two white stripes and a tiny yellow seashell on top, yellow sleeveless top, navy shorts, compass pendant, thick tail), same proportions and colors'
const SKY = 'a simple papercraft backdrop of soft layered paper sky above low rolling green paper hills'
const NIGHT = 'a simple papercraft backdrop of deep blue layered paper night sky above low dark-green paper hills'
const ROOM = 'a simple cozy papercraft room backdrop: plain cream paper wall and a light wooden paper floor'
const TABLE = 'standing on a plain light wooden paper tabletop in front of a plain cream paper wall'
const MEADOW = 'standing on a simple green paper meadow under a soft paper sky'

/** [story id, unitNo, page, text, scene] — scene 은 문장에 있는 대상·색·개수만 */
export const STORY_PAGES = [
  ['unit-fit-sky-things', 1, 1, 'I see the sun.', `one big round yellow paper sun high in the center of ${SKY}. No clouds, no moon, no stars, no other objects.`],
  ['unit-fit-sky-things', 1, 2, 'I see the moon.', `one pale yellow crescent paper moon in the center of ${NIGHT}. No stars, no clouds, no other objects.`],
  ['unit-fit-sky-things', 1, 3, 'I see a star.', `exactly ONE single yellow five-pointed paper star, large, in the center of ${NIGHT}. No moon, no other stars or sparkles, no clouds.`],
  ['unit-fit-sky-things', 1, 4, 'I see blue rain.', `one soft blue paper cloud in the upper center with clearly BLUE paper raindrops falling from it onto ${SKY.replace('a simple papercraft backdrop of ', '')}. No sun, no umbrella, no puddle characters, no other objects.`],
  ['unit-fit-sky-things', 1, 5, 'Here is my red cup.', `one single red paper cup with a round handle, large and centered, ${TABLE}. Empty cup, no drink, no hands, no other objects.`],
  ['unit-fit-sky-things', 1, 6, 'Here is my book.', `one single open picture book with a red cover and completely BLANK cream pages (no writing, no pictures on the pages), large and centered, ${TABLE}. No hands, no other objects.`],
  ['unit-fit-sky-things', 1, 7, 'Is it the moon?', `one single smooth round white paper EGG resting on top of a dark-green paper hill under ${NIGHT.replace('a simple papercraft backdrop of ', '')}, softly glowing pale so it looks a bit like a full moon from far away. There is NO moon in the sky, no stars, no nest, no other objects. Only the one egg.`],
  ['unit-fit-sky-things', 1, 8, 'It is my egg!', `the SAME smooth white paper egg as in the fourth attached image, now clearly an egg, large and centered, ${TABLE}. Daylight. No nest, no hands, no other objects.`],

  ['unit-fit-colors', 2, 1, 'I see red, blue, and yellow.', `exactly THREE round paper paint pots in a row, filled with paint: left RED, middle BLUE, right YELLOW, large and centered, ${TABLE}. No brushes, no other pots, no other objects.`],
  ['unit-fit-colors', 2, 2, 'I see green, orange, and pink.', `exactly THREE round paper paint pots in a row, the same pots as in the fourth attached image, filled with paint: left GREEN, middle ORANGE, right PINK, large and centered, ${TABLE}. No brushes, no other pots, no other objects.`],
  ['unit-fit-colors', 2, 3, 'I see brown, black, and white.', `exactly THREE round paper paint pots in a row, the same pots as in the fourth attached image, filled with paint: left BROWN, middle BLACK, right WHITE, large and centered, ${TABLE}. No brushes, no other pots, no other objects.`],
  ['unit-fit-colors', 2, 4, 'The sun is yellow.', `one big round bright YELLOW paper sun in the center of ${SKY}. No clouds, no other objects.`],
  ['unit-fit-colors', 2, 5, 'My hat is green.', `one single GREEN paper sun hat with a brown paper band, large and centered, ${TABLE}. Nobody wearing it, no hands, no other objects.`],
  ['unit-fit-colors', 2, 6, 'My egg is white.', `one single smooth round WHITE paper egg, large and centered, ${TABLE}. No nest, no hands, no other objects.`],
  ['unit-fit-colors', 2, 7, 'And Pip is pink!', `${PIP}, standing full body in the center and smiling happily, ${MEADOW}. Only Pip, no other characters or objects.`],

  ['unit-fit-numbers', 3, 1, 'I see one sun.', `exactly ONE big round yellow paper sun in the center of ${SKY}. No clouds, no moon, no stars, no other objects.`],
  ['unit-fit-numbers', 3, 2, 'I see two stars.', `exactly TWO yellow five-pointed paper stars side by side, large, in the center of ${NIGHT}. Count: two stars only. No moon, no other stars, sparkles or dots, no clouds.`],
  ['unit-fit-numbers', 3, 3, 'I see three cups.', `exactly THREE paper cups with round handles in a row, large and centered, ${TABLE}. Count: three cups only. Empty cups, no saucers, no hands, no other objects.`],
  ['unit-fit-numbers', 3, 4, 'Here are two green hats.', `exactly TWO identical GREEN paper sun hats side by side, large and centered, ${TABLE}. Count: two hats only. Nobody wearing them, no other objects.`],
  ['unit-fit-numbers', 3, 5, 'Here is one egg.', `exactly ONE smooth round white paper egg, large and centered, ${TABLE}. No nest, no other eggs, no other objects.`],
  ['unit-fit-numbers', 3, 6, 'Here are two eggs!', `exactly TWO smooth round white paper eggs side by side, the same egg as in the fourth attached image, large and centered, ${TABLE}. Count: two eggs only. No nest, no other objects.`],

  ['unit-fit-animals', 4, 1, 'I see an orange cat.', `one ORANGE striped paper cat sitting calmly, large and centered, ${MEADOW}. Only the cat, no other animals or objects.`],
  ['unit-fit-animals', 4, 2, 'I see a brown dog.', `one BROWN paper dog sitting calmly, large and centered, ${MEADOW}. Only the dog, no other animals or objects.`],
  ['unit-fit-animals', 4, 3, 'I see a yellow bird.', `one small round YELLOW paper bird standing on the grass, large and centered, ${MEADOW}. Only the bird, no other animals, no nest, no other objects.`],
  ['unit-fit-animals', 4, 4, 'I see a black and white cow.', `one BLACK AND WHITE spotted paper cow standing calmly, large and centered, ${MEADOW}. Only the cow, no fence, no other animals or objects.`],
  ['unit-fit-animals', 4, 5, 'Is it a bird?', `one paper FISH with big wing-like fan fins, seen floating in clear light-blue layered paper water, large and centered, so for a moment it might look a little like a bird. It is a fish (no feathers, no beak, no legs). Only the fish, no bird, no bubbles, no other animals or objects.`],
  ['unit-fit-animals', 4, 6, 'It is a fish!', `the SAME paper fish as in the fourth attached image, now clearly a fish with fins and tail, swimming calmly in clear light-blue layered paper water, large and centered. Only the fish, no other animals or objects.`],
  ['unit-fit-animals', 4, 7, 'And here is my brown bear!', `one BROWN paper teddy bear sitting, large and centered, ${ROOM}. Only the bear, no other toys, animals or objects.`],

  ['unit-fit-my-room', 5, 1, 'Here is my door.', `one single rounded-top wooden paper door with a round knob, closed, large and centered in ${ROOM.replace('a simple cozy papercraft room backdrop: ', '')}. No people, no other objects.`],
  ['unit-fit-my-room', 5, 2, 'Here is my bed.', `one single small bed with a BLUE paper blanket and a white pillow, large and centered, ${ROOM}. Nobody in the bed, no toys, no other objects.`],
  ['unit-fit-my-room', 5, 3, 'Here is my green bag.', `one single GREEN paper backpack bag standing on the floor, large and centered, ${ROOM}. No other objects.`],
  ['unit-fit-my-room', 5, 4, 'Here is my box.', `one single brown cardboard box with its top flaps open, empty, large and centered, ${ROOM}. Nothing inside, no other objects.`],
  ['unit-fit-my-room', 5, 5, 'I see my box and a cat!', `the SAME open cardboard box as in the fourth attached image on the left and one ORANGE paper cat sitting on the floor next to it on the right (the cat is beside the box, not inside it), ${ROOM}. Only the box and the cat, no other objects.`],
  ['unit-fit-my-room', 5, 6, 'It is my orange cat!', `the SAME ORANGE paper cat as in the fourth attached image, sitting, large and centered close-up, ${ROOM}. Only the cat, no box, no other objects.`],
]

/** 넷째 첨부(같은 대상 일관) — 앞 쪽 통과 그림 */
export const CHAIN = {
  'unit-fit-sky-things-p8': 'unit-fit-sky-things/p7',
  'unit-fit-colors-p2': 'unit-fit-colors/p1',
  'unit-fit-colors-p3': 'unit-fit-colors/p1',
  'unit-fit-numbers-p6': 'unit-fit-numbers/p5',
  'unit-fit-animals-p6': 'unit-fit-animals/p5',
  'unit-fit-my-room-p5': 'unit-fit-my-room/p4',
  'unit-fit-my-room-p6': 'unit-fit-my-room/p5',
}

export const REFS = ['ref/ref-pip.png', 'ref/ref-island1.r2.png', 'ref/ref-props.png']

export function storyPrompt([sid, , n, text, scene], fix = '') {
  const chained = CHAIN[`${sid}-p${n}`]
  const refs = chained ? 'Use the first three attached images as the exact style, material, lighting and camera reference, and the fourth attached image only to keep the same object identical.' : 'Use the attached three images as the exact style, material, lighting and camera reference.'
  return `Please create an image (landscape 1536x1024). ${refs} ${STYLE} PICTURE BOOK PAGE: one single full-bleed opaque scene for a children's picture book page, camera slightly above eye level, the subject large and clearly readable in the center, simple uncluttered papercraft backdrop. Show ONLY what this sentence says and nothing more: "${text}". SCENE: ${scene} Do not add any extra objects, animals, characters, people, hands, actions or extra copies. Absolutely no text, letters or numbers anywhere (also not on books, cups, boxes or bags). No border, no frame.${fix ? ` FIX FROM REVIEW: ${fix}` : ''}`
}

export const pageId = (p) => `story-${p[0]}-p${p[2]}`

// 8회차: 다시 그린 쪽(13)과 새 열 편(63)은 story-r8.mjs 의 장면·원화 첨부를 쓴다. 7회차 그대로인 쪽은 7회차 프롬프트 그대로(원장 기록 보존).
const R8_KEYS = new Set(R8_PAGES.map((p) => pageId(p)))
export const isR8 = (p) => R8_KEYS.has(pageId(p))
export const ALL_PAGES = [...STORY_PAGES.filter((p) => !isR8(p)), ...R8_PAGES].sort((a, b) => a[1] - b[1] || a[2] - b[2])
export const refsFor = (p) => (isR8(p) ? refs8(p) : CHAIN[`${p[0]}-p${p[2]}`] ? [...REFS, `story/${CHAIN[`${p[0]}-p${p[2]}`]}.png`] : REFS)
export const promptFor = (p, fix = '') => (isR8(p) ? storyPrompt8(R8_PAGES.find((x) => pageId(x) === pageId(p)), fix) : storyPrompt(p, fix))
export const pageFile = (p) => `story/${p[0]}/p${p[2]}.png`

/** ledger.mjs 용 — manifest.json 에서 판정 통과(pass)한 쪽만 */
export function storyItems() {
  const mf = path.join(HERE, 'manifest.json')
  if (!fs.existsSync(mf)) return []
  const passed = new Set(JSON.parse(fs.readFileSync(mf, 'utf8')).filter((m) => m.verdict === 'pass').map((m) => `story-${m.story_id}-p${m.page}`))
  return ALL_PAGES.filter((p) => passed.has(pageId(p))).map((p) => {
    // 통과한 시도에 실제로 붙인 고침 = 바로 앞 실패 판정의 fix(판정 파일에서 읽는다)
    const m = JSON.parse(fs.readFileSync(mf, 'utf8')).find((x) => `story-${x.story_id}-p${x.page}` === pageId(p))
    const k = m?.passed_attempt ?? 1
    const prev = path.join(HERE, '..', 'judge', `story-${p[0]}-p${p[2]}-r${k - 1}.json`)
    const fix = k > 1 && fs.existsSync(prev) ? (JSON.parse(fs.readFileSync(prev, 'utf8'))[`${pageId(p)}.r${k - 1}`]?.fix ?? '') : ''
    return { id: pageId(p), batch: 'S', file: pageFile(p), prompt: promptFor(p, fix), refs: refsFor(p) }
  })
}
