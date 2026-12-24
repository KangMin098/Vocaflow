// art-src/game/words-isl2/prompts.mjs
// 11회차 — 섬 2 낱말 247개 중 그림 칸이 없던 19개(색 9 · 수 10)의 낱말 그림 칸(어드민 요청 PLAY_CONTRACT_HANDOFF 2026-12-24).
// 섬 1~2 카드와 같은 4×4 시트 · 같은 그림체(scripts/kids/letter-island/image-prompts.json 의 style·layout_prompt 를 그대로 따른다).
//   시트 A(isl2-extra-1): 색 9(red … white) + 수 one~seven = 16칸
//   시트 B(isl2-extra-2): 수 eight~ten = 첫 줄 3칸(나머지 비움)
// 색 = 같은 모양 물감 덩어리 하나(그 색 하나만), 수 = 같은 노란 별 n개(5개씩 한 줄, 6~10은 두 줄 — 세기 쉬운 열 칸 배치).
// 그리는 동안의 시트는 words-isl2/_wip/ 에 둔다(커밋하지 않음). 판정 통과 시트만 compose → public/kids/papercut/words/ 로.
export const STYLE = 'flat vector illustration matching the Play Pip art: NO black outlines (shapes defined by color only, darker shade of the same color if needed), flat solid fills, at most one soft flat shadow, no gradients, no glossy highlights, no texture, rounded friendly shapes, bright palette, no text'
const LAYOUT = (n) => `square 4x4 grid sprite sheet of ${n === 16 ? '16 separate icons' : `${n} separate icons in the first ${n} cells (left to right, top to bottom) and the remaining ${16 - n} cells left completely EMPTY pure white`} on a pure white background, wide white gaps, every icon centered in its own cell, nothing crossing cell borders, no grid lines, no text, no letters, no numerals`
const BLOB = 'one soft rounded paint blob (a smooth wobbly round splat shape, the SAME shape in every color cell) filled with ONE solid color only'
export const COLORS = [
  ['red', 'bright red (#E53935)'],
  ['blue', 'bright blue (#1E88E5)'],
  ['pink', 'pink (#F48FB1)'],
  ['yellow', 'sunny yellow (#FDD835)'],
  ['green', 'grass green (#43A047)'],
  ['orange', 'orange (#FB8C00)'],
  ['brown', 'chocolate brown (#8D5524)'],
  ['black', 'black (#222222)'],
  ['white', 'pure white (#FFFFFF) with a clear light-grey (#C9C9C9) shaded rim and a soft grey flat shadow so the white blob stands out on the white page'],
]
const STAR = 'identical small yellow (#FDD835) five-point stars with rounded tips (a slightly darker yellow shade on one side), all the same size, not touching each other'
export const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].map((w, i) => [w, i + 1])

const cellText = (word) => {
  const c = COLORS.find(([w]) => w === word)
  if (c) return `${word} = the paint blob in ${c[1]}`
  const n = NUMBERS.find(([w]) => w === word)[1]
  return `${word} = exactly ${n} star${n > 1 ? 's' : ''}${n === 1 ? ' in the center' : n <= 5 ? ' in ONE neat horizontal row' : ` in TWO neat rows (5 in the top row, ${n - 5} in the bottom row, left-aligned like a ten frame)`}`
}

export const SHEETS = [
  { id: 'isl2-extra-1', words: [...COLORS.map(([w]) => w), 'one', 'two', 'three', 'four', 'five', 'six', 'seven'] },
  { id: 'isl2-extra-2', words: ['eight', 'nine', 'ten'] },
]
export const REFS = ['words-isl2/_wip/ref-style.png', 'words-isl2/_wip/ref-style2.png']

export function sheetPrompt(sheet, fix = '') {
  const cells = sheet.words.map((w, i) => `cell ${i + 1} (row ${Math.floor(i / 4) + 1}, column ${(i % 4) + 1}): ${cellText(w)}`).join('; ')
  const hasColor = sheet.words.some((w) => COLORS.some(([x]) => x === w))
  return `Create ONE image: ${LAYOUT(sheet.words.length)}. Style: ${STYLE}. The two attached images are style references only (same flat icon style, same white background and spacing) — do not copy their objects. ${hasColor ? `Every color cell shows ${BLOB}. ` : ''}Every number cell shows ${STAR}. Cells: ${cells}. Each cell shows ONLY what is listed for it: no faces, no hands, no extra objects, no background shapes. Count the stars carefully: every number cell must have exactly that many stars.${fix ? ` Fix from the last try: ${fix}` : ''}`
}
