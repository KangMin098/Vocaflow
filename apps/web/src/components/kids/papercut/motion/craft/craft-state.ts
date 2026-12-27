// apps/web/src/components/kids/papercut/motion/craft/craft-state.ts
// 지금 지어 둔 핍의 모습. 저장하지 않는다: 구현이 기기에 둔 한 줄을 처음에 setCraft 로 넘기고, 아이가 새로 지으면 onSay 로 돌려받아 기기에 둔다. 서버로 보내지 않는다.
import type { PlacePicture } from '../grow/progress'
import { meaningEntry } from '../registry'
import { NOTHING, readSay, slotOf, type Look, type Slot } from './say'

export type CraftWords = { /** 그 아이가 마친 유닛의 낱말 */ words: readonly string[]; /** 이미 만난 섬 친구 */ friends?: readonly string[]; /** 낱말 → 그 낱말의 그림 */ pictureOf: (word: string) => PlacePicture | null | undefined }
export type Craft = { look: Look; pictureOf: (word: string) => PlacePicture | null }
/** 펠트 그림(주소 하나)이 있으면 그것을, 없으면 수업이 쓰는 그림판의 칸을 */
export const pictureFor = (given: CraftWords['pictureOf']) => (w: string): PlacePicture | null => { const g = given(w); if (typeof g === 'string') return g; const p = meaningEntry(w)?.picture; return p && p !== 'word' ? p : g ?? null }
export type Rest = Slot | 'color' | 'size'
let now: Craft = { look: NOTHING, pictureOf: () => null }, rest: readonly Rest[] = []
const ears = new Set<() => void>(), tell = () => { for (const f of [...ears]) f() }
/** 지은 말 한 줄로 모습을 정한다. 배운 낱말이 아니면 그 말은 읽히지 않는다 */
export function setCraft(line: string, by: CraftWords): Look { const { look } = readSay(line, new Set(by.words.map(w => w.toLowerCase())), new Set(by.friends ?? [])); now = { look, pictureOf: pictureFor(by.pictureOf) }; tell(); return look }
export const watchCraft = (f: () => void): (() => void) => { ears.add(f); return () => { ears.delete(f) } }
/** 뜻을 가리지 않게 잠시 내려놓을 자리(뜻 장면이 시작할 때 부르고, 끝나면 빈 목록으로) */
export function restCraft(slots: readonly Rest[]): void { if (slots.join() === rest.join()) return; rest = slots; tell() }
export function craftNow(): Craft {
  if (!rest.length) return now
  const l = now.look; return { ...now, look: { color: rest.includes('color') ? undefined : l.color, size: rest.includes('size') ? undefined : l.size, things: l.things.filter(t => !rest.includes(slotOf(t.at))), friend: l.friend } }
}
/** 그 뜻 장면에서 내려놓을 것. 뜻 장면의 핍은 늘 손을 쓰므로 든 것은 언제나 내려놓는다 */
export function restFor(scene: string, word: string, template?: string): Rest[] {
  const w = word.toLowerCase(), out = new Set<Rest>(['hand']), kind = scene === 'slot' ? template : scene
  if (kind === 'wear' || kind === 'body') for (const r of ['head', 'back', 'color', 'size'] as const) out.add(r)
  if (kind === 'color') out.add('color')
  if (kind === 'size' || kind === 'family') out.add('size')
  if (kind === 'home' || kind === 'do') out.add('back') // 눕고 앉을 때 등의 것이 바닥을 뚫지 않게
  // 지금 배우는 낱말과 같은 것을 이미 지녔으면 그것도 내려놓는다(둘이 되지 않게)
  for (const t of now.look.things) if (t.word === w) out.add(slotOf(t.at))
  return [...out].sort()
}
