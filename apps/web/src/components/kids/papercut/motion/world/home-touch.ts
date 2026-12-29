// apps/web/src/components/kids/papercut/motion/world/home-touch.ts
// 홈에서 누른 것의 영어 낱말 하나. 배운 낱말만 답한다: 배우지 않은 것을 누르면 그 아이가 손만 흔들거나 아무 일도 없다.
// 맞고 틀림이 없고, 무엇을 주지 않고, 몇 번 눌렀는지 세지 않는다. 한 번은 2초 안에 끝난다.
import { HOME, LAMPS, scaleAt, type HomeTime, type HomeWeather } from './home-plan'

export const TOUCH_S = 1.5
export type Knows = (word: string) => boolean
/** 누를 것 하나. words = 앞에서부터 아이가 아는 첫 낱말을 쓴다 */
export type Target = { words: readonly string[]; at: () => { x: number; y: number }; rx: number; ry: number; /** 움직일 그림의 이름(없으면 그 자리에서 종이 꽃잎만 튄다) */ id?: string }

/** 언덕 너머 상징물(섬 1~6)의 낱말 */
export const MARK_WORDS = [['tower', 'flag'], ['block', 'tower'], ['music'], ['windmill', 'mill', 'farm'], ['train', 'house'], ['castle']] as const
const spot = (x: number, y: number) => () => ({ x, y })
const FLOWERS = [[196, 898, 78], [882, 872, 66], [1336, 902, 60], [1398, 908, 66], [344, 484, 40], [1338, 536, 38], [1218, 742, 44]] as const
const ROAD = [[270, 880], [420, 800], [600, 748], [800, 744], [1000, 730], [1120, 672], [1090, 610], [980, 560], [1080, 500], [1230, 456]] as const

/** 땅과 하늘처럼 그림이 하나로 붙은 것들. 사람과 소품 다음에 찾는다 */
export function landTargets(tier: 1 | 2 | 3, time: HomeTime, weather: HomeWeather): Target[] {
  const out: Target[] = FLOWERS.map(([x, y, r]) => ({ words: ['flower'], at: spot(x, y), rx: r, ry: r }))
  if (tier === 3) for (const o of LAMPS) { const k = scaleAt(o.y); out.push({ words: ['lamp', 'light'], at: spot(o.x, o.y - 170 * k * 0.72), rx: 56 * k + 12, ry: 150 * k, id: 'lamp' }) }
  for (const [x, y] of ROAD) out.push({ words: ['road', 'stone', 'walk'], at: spot(x, y), rx: 90 * scaleAt(y), ry: 40 * scaleAt(y) })
  out.push({ words: ['sea', 'water'], at: spot(1490, 690), rx: 80, ry: 150 })
  if (tier === 3) out.push({ words: ['mountain', 'hill'], at: spot(420, 330), rx: 420, ry: 80 })
  const air = weather === 'rain' ? ['rain', 'wet'] : weather === 'snow' ? ['snow', 'cold'] : weather === 'breeze' ? ['wind'] : []
  out.push({ words: [...air, ...(time === 'night' ? ['star', 'night'] : []), 'sky'], at: spot(HOME.w / 2, 190), rx: HOME.w, ry: 190 }, { words: ['grass', 'green'], at: spot(HOME.w / 2, 780), rx: HOME.w, ry: 260 })
  return out
}
/** 몸의 어디를 눌렀나: 머리 · 손 · 발. rel = 발(0)에서 머리끝(1)까지 */
export type Part = 'head' | 'hand' | 'foot'
export const partAt = (rel: number, stage: 1 | 2 | 3): Part => { const neck = [0.45, 0.56, 0.68][stage - 1], hip = [0.24, 0.33, 0.42][stage - 1]; return rel > neck ? 'head' : rel > hip ? 'hand' : 'foot' }
export const PART_WORDS: Record<Part, readonly string[]> = { head: ['head', 'face', 'eye', 'ear'], hand: ['hand', 'arm', 'body'], foot: ['foot', 'leg', 'shoe'] }
export const firstKnown = (words: readonly string[], knows: Knows): string | null => words.find(knows) ?? null
/** 배운 낱말 하나로 답할 수 있는 첫 대상. 겹치면 앞의 것(사람 → 소품 → 땅) */
export function pick(targets: readonly Target[], x: number, y: number, knows: Knows): { target: Target; word: string } | null {
  for (const t of targets) { const p = t.at(); if (((x - p.x) / t.rx) ** 2 + ((y - p.y) / t.ry) ** 2 > 1) continue; const word = firstKnown(t.words, knows); if (word) return { target: t, word } }
  return null
}
