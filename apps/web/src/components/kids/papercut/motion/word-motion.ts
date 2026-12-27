// apps/web/src/components/kids/papercut/motion/word-motion.ts
// 뜻대로 움직이는 낱말(정본 PLAY_GAME_MOTION_DESIGN §3.6) — 섬 1의 74낱말에 움직임 꼬리표 하나씩.
// 만든 법(2026-12-21): 두 AI(Claude Sonnet · Claude Haiku, 서로의 결과를 보지 않음)가 따로 달고, 일치한 것만 남김. 갈리면 none.
// 1회차(14꼬리표): 일치 67/74, none 27(36.5%) > 30% → 꼬리표 여섯(together·wiggle·fill·shiver·steam·droop)을 더해 두 AI가 처음부터 다시 달았다.
// 2회차(20꼬리표): 일치 66/74, none 13(17.6%). 갈린 낱말(A/B):
//   bird:none/jump
//   cat:none/run
//   fish:none/float
//   bag:none/open
//   head:none/wiggle
//   mouth:none/wiggle
//   baby:none/together
//   mouse:none/run
// 발행된 코스 데이터는 고치지 않는다 — 이 파일은 앱 쪽 표시 자료다. 표에 없는 낱말은 none(기본 튐).

export const WORD_MOTIONS = ['jump', 'grow', 'shrink', 'spin', 'shine', 'float', 'run', 'fall', 'open', 'wave', 'eat', 'sleep', 'color', 'count', 'together', 'wiggle', 'fill', 'shiver', 'steam', 'droop', 'none'] as const
export type WordMotion = (typeof WORD_MOTIONS)[number]

export const ISLAND1_WORD_MOTION: Readonly<Record<string, WordMotion>> = {
  sun: 'shine',
  moon: 'sleep',
  rain: 'fall',
  star: 'shine',
  book: 'open',
  cup: 'fill',
  hat: 'none',
  egg: 'none',
  red: 'color',
  blue: 'color',
  pink: 'color',
  yellow: 'color',
  green: 'color',
  orange: 'color',
  brown: 'color',
  black: 'color',
  white: 'color',
  one: 'count',
  two: 'count',
  three: 'count',
  four: 'count',
  five: 'count',
  six: 'count',
  seven: 'count',
  eight: 'count',
  nine: 'count',
  ten: 'count',
  bear: 'none',
  bird: 'none',
  cat: 'none',
  cow: 'none',
  dog: 'run',
  fish: 'none',
  bag: 'none',
  bed: 'sleep',
  box: 'open',
  door: 'open',
  hand: 'wave',
  foot: 'wiggle',
  ear: 'wiggle',
  eye: 'wiggle',
  head: 'none',
  mouth: 'none',
  mom: 'together',
  dad: 'together',
  brother: 'together',
  sister: 'together',
  baby: 'none',
  family: 'together',
  bread: 'eat',
  rice: 'eat',
  milk: 'fill',
  water: 'fill',
  cake: 'eat',
  run: 'run',
  sit: 'droop',
  eat: 'eat',
  sleep: 'sleep',
  up: 'jump',
  down: 'fall',
  big: 'grow',
  small: 'shrink',
  tree: 'grow',
  mouse: 'none',
  horse: 'run',
  car: 'run',
  shoe: 'none',
  hair: 'wave',
  hot: 'steam',
  cold: 'shiver',
  happy: 'jump',
  sad: 'droop',
  arm: 'wave',
  leg: 'wiggle',
}

const NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }

export function wordMotion(word: string): WordMotion {
  return ISLAND1_WORD_MOTION[word.toLowerCase()] ?? 'none'
}

/** count 꼬리표의 수(없으면 1) */
export function wordCount(word: string): number {
  return NUMBERS[word.toLowerCase()] ?? 1
}
