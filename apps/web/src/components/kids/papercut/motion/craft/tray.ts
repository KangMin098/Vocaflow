// apps/web/src/components/kids/papercut/motion/craft/tray.ts
// 핍 짓기의 조각들 — 그 아이가 마친 유닛의 낱말에서만 고른다. 화면을 모르는 셈만 한다.
import type { Group } from '../grow/cast'
import { friendWords } from './friends'
import { nounKind } from './nouns'
import { COLORS, homeSpot, lineOf, SIZES, SPOTS, slotOf, type ColorWord, type Piece, type Place, type Prep, type SizeWord } from './say'

export type Tile = { word: string; kind: 'color' | 'size' | 'noun' | 'prep' | 'place' | 'friend' }
export type Tray = { colors: ColorWord[]; sizes: SizeWord[]; nouns: string[]; preps: Prep[]; places: Place[]; friends: string[] }
/** 늦게 배운 이름씨가 앞에 온다. hasPicture = 그림이 있는 낱말만 몸에 붙는다 */
export function trayOf(words: readonly string[], islandsDone: number, hasPicture: (w: string) => boolean): Tray {
  const known = new Set(words.map(w => w.toLowerCase())), list = [...known].reverse(), has = (w: string) => known.has(w)
  /** 쓰고 메는 것이 맨 앞: 말이 몸이 되는 것이 가장 잘 보인다 */
  const worn = (w: string) => Number(nounKind(w) === 'hat' || nounKind(w) === 'pack')
  return {
    colors: (Object.keys(COLORS) as ColorWord[]).filter(has), sizes: (Object.keys(SIZES) as SizeWord[]).filter(has), nouns: list.filter(w => nounKind(w) && !(w in COLORS) && hasPicture(w)).sort((a, b) => worn(b) - worn(a)),
    preps: (['on', 'in', 'under'] as const).filter(has), places: (['head', 'hand', 'arm', 'back'] as const).filter(has), friends: has('with') ? friendWords(islandsDone) : [],
  }
}
export const canGo = (prep: Prep, place: Place): boolean => !!SPOTS[`${prep} ${place}`]

/** 낱말 하나 판(무리 1): 누른 낱말이 그 자리를 차지하고, 다시 누르면 벗는다. 자리마다 하나 */
export function tapWord(now: readonly string[], w: string): string[] {
  const seat = (x: string) => (x in COLORS ? 'color' : x in SIZES ? 'size' : slotOf(homeSpot(x))); return now.includes(w) ? now.filter(x => x !== w) : [...now.filter(x => seat(x) !== seat(w)), w]
}
export const wordLine = (now: readonly string[]): string => now.map(w => `${w}.`).join(' ')

/** 말 짓기 판(무리 2 · 3): 조각 하나를 문장에 끼우거나 뺀다 */
export function tapPiece(p: Piece, t: Tile): Piece {
  const same = (p as Record<string, unknown>)[t.kind] === t.word, n: Piece = { ...p }
  if (t.kind === 'noun') { if (same) return { color: p.color, size: p.size, friend: p.friend }; n.noun = t.word; return n }
  if (same) { delete n[t.kind]; if (t.kind === 'prep') delete n.place; return n }
  if (t.kind === 'prep') { const prep = t.word as Prep; if (!n.noun) return p; n.prep = prep; if (n.place && !canGo(prep, n.place)) delete n.place; return n }
  if (t.kind === 'place') { const place = t.word as Place; if (!n.noun) return p; n.place = place; if (!n.prep || !canGo(n.prep, place)) n.prep = (['on', 'in', 'under'] as const).find(x => canGo(x, place)); return n }
  return { ...n, [t.kind]: t.word }
}
/** 자리 말만 있고 자리가 비었으면(on my …) 아직 문장이 아니다: 그 부분은 빼고 읽는다 */
export const settled = (p: Piece): Piece => (p.prep && !p.place ? { ...p, prep: undefined } : p)
export const pieceLine = (ps: readonly Piece[]): string => ps.map(p => lineOf(settled(p), true)).filter(Boolean).join(' ')
/** 다 지은 조각에서 몇 판까지 여나 */
export const linesFor = (g: Group): 1 | 2 => (g === 3 ? 2 : 1)

/** 기기에 두었던 한 줄을 판의 줄 수만큼 조각으로. 「I go with …」는 앞 문장에 딸린 말이다 */
export function rowsOf(line: string, many: number): Piece[] {
  const out: Piece[] = []; for (const s of line.split(/[.!?]/).filter(t => t.trim())) { const p = pieceOf(s), last = out[out.length - 1]; if (last && p.friend && !p.noun && !p.color && !p.size && !last.friend) last.friend = p.friend; else out.push(p) }
  return Array.from({ length: many }, (_, i) => out[i] ?? {})
}
/** 한 문장을 조각으로. 못 읽으면 빈 판 */
export function pieceOf(line: string): Piece {
  const w = line.toLowerCase().replace(/[^a-z ]/g, ' ').trim().split(/\s+/).filter(Boolean), p: Piece = {}
  for (let i = 0; i < w.length; i++) { const x = w[i]; if (x in COLORS) p.color = x as ColorWord; else if (x in SIZES) p.size = x as SizeWord; else if (x === 'with') { p.friend = w[w.length - 1]; break } else if (x === 'on' || x === 'in' || x === 'under') p.prep = x; else if (p.prep && (x === 'head' || x === 'hand' || x === 'arm' || x === 'back')) p.place = x; else if (!p.noun && nounKind(x)) p.noun = x }
  return p
}
