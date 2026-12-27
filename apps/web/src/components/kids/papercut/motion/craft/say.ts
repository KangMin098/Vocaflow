// apps/web/src/components/kids/papercut/motion/craft/say.ts
// 말로 빚는 핍(PLAY_CHARACTER_GROWTH_DESIGN §11) — 지은 말을 자리에 채운다. 문법 검사기가 아니다: 꾸미는 말 + 이름씨 + 자리 말을 읽고, 못 읽으면 그 말은 두고 핍이 갸웃한다.
// 채점 · 보상이 없다. 쓸 수 있는 말은 그 아이가 마친 유닛의 낱말뿐이다(이어 주는 짧은 말 a · the · my · I … 는 틀이 채운다).
import { friendWords } from './friends'
import { nounKind } from './nouns'

/** 색 낱말 → 펠트 색 */
export const COLORS = { red: 0xdc3a30, blue: 0x2f74c9, green: 0x3c9a4e, yellow: 0xf6c431, orange: 0xf28a2e, pink: 0xf78fb3, purple: 0x8455b8, brown: 0x8d5c36, black: 0x3b3a44, white: 0xf8f4ea, gray: 0x9aa1a9, gold: 0xe0a92e } as const
export type ColorWord = keyof typeof COLORS
/** 크기 낱말 → 몸의 배율 · 물건의 배율 */
export const SIZES = { big: [1.2, 1.45], huge: [1.3, 1.75], small: [0.72, 0.62], little: [0.72, 0.62], tiny: [0.56, 0.42] } as const
export type SizeWord = keyof typeof SIZES
export type Prep = 'on' | 'in' | 'under'
export type Place = 'head' | 'hand' | 'arm' | 'back'
/** 물건이 가는 자리. 말이 바뀌면 자리가 바뀐다(on my head ↔ under my head) */
export type Spot = 'on-head' | 'under-head' | 'in-hand' | 'on-hand' | 'under-hand' | 'under-arm' | 'on-arm' | 'in-arm' | 'on-back'
export const SPOTS: Readonly<Record<string, Spot>> = { 'on head': 'on-head', 'under head': 'under-head', 'in hand': 'in-hand', 'on hand': 'on-hand', 'under hand': 'under-hand', 'under arm': 'under-arm', 'on arm': 'on-arm', 'in arm': 'in-arm', 'on back': 'on-back' }
/** 자리 다섯 가운데 어디를 차지하나. 손과 팔은 한 자리다 */
export type Slot = 'head' | 'hand' | 'back'
export const slotOf = (s: Spot): Slot => (s.endsWith('head') ? 'head' : s === 'on-back' ? 'back' : 'hand')
export type Thing = { word: string; color?: ColorWord; size?: SizeWord; at: Spot }
export type Look = { color?: ColorWord; size?: SizeWord; things: readonly Thing[]; friend?: string }
export const NOTHING: Look = { things: [] }
export type Read = { look: Look; /** 읽지 못한 조각(없으면 다 읽었다) */ lost: readonly string[] }

const GLUE = new Set(['a', 'an', 'the', 'my', 'this', 'one']), OPEN = [['i', 'have', 'got'], ['i', 'have'], ['i', 'am'], ["i'm"], ['i', 'go'], ['i', 'look'], ['pip', 'has'], ['pip', 'is'], ['pip', 'goes'], ['it', 'is'], ['look', 'at'], ['look']]
const isColor = (w: string): w is ColorWord => w in COLORS, isSize = (w: string): w is SizeWord => w in SIZES, isPrep = (w: string): w is Prep => w === 'on' || w === 'in' || w === 'under'
const place = (w: string): Place | null => (w === 'head' || w === 'hand' || w === 'arm' || w === 'back' ? w : w === 'hands' ? 'hand' : w === 'arms' ? 'arm' : null)
/** 자리 말이 없을 때 그 물건이 저절로 가는 곳 */
export const homeSpot = (noun: string): Spot => { const k = nounKind(noun); return k === 'hat' ? 'on-head' : k === 'pack' ? 'on-back' : 'in-hand' }

/** 문장으로 자른다. and 는 새 물건의 시작으로 본다 */
const clauses = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'").split(/[.!?,;\n]+|\band\b/).map(c => c.replace(/[^a-z' -]/g, ' ').trim().split(/\s+/).filter(Boolean)).filter(c => c.length)

/** known = 그 아이가 배운 낱말(소문자). friends = 이미 만난 섬 친구의 이름 */
export function readSay(text: string, known: ReadonlySet<string>, friends: ReadonlySet<string> = new Set()): Read {
  let look: Look = NOTHING; const lost: string[] = [], put = (t: Thing) => { look = { ...look, things: [...look.things.filter(o => slotOf(o.at) !== slotOf(t.at)), t] } }
  for (const all of clauses(text)) {
    let c = all; const open = OPEN.find(o => o.every((w, i) => c[i] === w)); if (open) c = c.slice(open.length)
    const adj: { color?: ColorWord; size?: SizeWord } = {}; let noun: string | null = null, prep: Prep | null = null, spot: Spot | null = null, friend: string | null = null, ok = c.length > 0 || !open, i = 0
    const learned = (w: string) => known.has(w)
    while (ok && i < c.length) {
      const w = c[i++], spotAt = prep ? place(w) : null
      if (GLUE.has(w)) continue
      if (w === 'with') { if (!learned('with')) { ok = false; break } while (GLUE.has(c[i])) i++; const f = c[i++]; if (f && (friends.has(f) || (learned(f) && nounKind(f) === 'pal'))) friend = f; else ok = false; continue }
      if (!learned(w) && !(spotAt === 'arm' && learned('arm')) && !(spotAt === 'hand' && learned('hand'))) { ok = false; break }
      if (spotAt) { const s: Spot | undefined = SPOTS[`${prep} ${spotAt}`]; if (s) spot = s; else ok = false; prep = null; continue }
      if (prep) { ok = false; break }
      if (isPrep(w)) { prep = w; continue }
      if (isColor(w) && !noun) { adj.color = w; continue }
      if (isSize(w) && !noun) { adj.size = w; continue }
      if (!noun && nounKind(w)) { noun = w; continue }
      ok = false
    }
    if (!ok || prep || (spot && !noun) || (!noun && !friend && !adj.color && !adj.size)) { lost.push(all.join(' ')); continue }
    if (noun) put({ word: noun, ...adj, at: spot ?? homeSpot(noun) }); else look = { ...look, ...adj }
    if (friend) look = { ...look, friend }
  }
  return { look, lost }
}

/** 이름씨 앞의 a · an */
export const article = (next: string) => (/^[aeiou]/.test(next) ? 'an' : 'a')
/** 셀 수 없거나 짝으로 다니는 것에는 a 를 붙이지 않는다 */
const BARE = new Set(['milk', 'water', 'rice', 'juice', 'jam', 'soup', 'butter', 'paper', 'gold', 'money', 'honey', 'bread', 'meat', 'cheese', 'chocolate', 'fruit', 'toast', 'cream', 'beef', 'pork', 'bacon', 'sauce', 'salt', 'jeans', 'scissors', 'badminton', 'basketball', 'soccer', 'snow', 'rain'])
export type Piece = { color?: ColorWord; size?: SizeWord; noun?: string; prep?: Prep; place?: Place; friend?: string }
/** 고른 조각을 영어 한 줄로. 차례(크기 → 색 → 이름씨 → 자리)는 틀이 지킨다. whole = 문장으로(I have …) */
export function wordsOf(p: Piece, whole = false): string[] {
  const adj = [p.size, p.color].filter((w): w is SizeWord | ColorWord => !!w)
  // 문장에서는 친구를 제 문장으로 말한다: I have a red hat. I go with the penguin.
  const go = p.friend ? (whole ? ['I', 'go', 'with', 'the', p.friend] : ['with', 'the', p.friend]) : [], join = (a: string[]) => (whole && a.length && go.length ? [...a, '.', ...go] : [...a, ...go])
  if (!p.noun) return join(whole && adj.length ? ['I', 'am', ...adj] : adj)
  const core = [...adj, p.noun], np = BARE.has(p.noun) ? core : [article(core[0]), ...core]
  return join([...(whole ? ['I', 'have'] : []), ...np, ...(p.prep ? [p.prep, 'my', ...(p.place ? [p.place] : [])] : [])])
}
export const lineOf = (p: Piece, whole = false): string => { const w = wordsOf(p, whole); return whole && w.length ? `${w.join(' ').replace(/ \./g, '.')}.` : w.join(' ') }
/** 이제껏 만난 섬 친구의 이름(마친 섬 수에서) */
export { friendWords }
