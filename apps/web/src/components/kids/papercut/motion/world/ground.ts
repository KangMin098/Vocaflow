// apps/web/src/components/kids/papercut/motion/world/ground.ts
// 장면들이 서는 뒤(하늘 한 장 + 땅 한 장) — 아이가 지금 걷는 섬에 맞춰 바뀐다(PLAY_DESIGN_BASELINE 「세계도 함께 오른다」).
// 섬 1~3 은 지금 그림 그대로, 섬 4 밀밭 · 섬 5 기차역 마을 · 섬 6 책으로 쌓은 성. 크기와 물끝이 같아 장면은 주소만 바꿔 든다.
// 뜻 장면에서 뒤는 움직이지 않는다. 그림은 scripts/play-world/grow/make_ground.py 가 짓는다.
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { growthNow } from '../grow/growth'
import { animeNow } from './anime'
import words from './words-anime.json'

/** 지금 걷는 섬(1~6). 다 마쳤으면 6 */
export const islandNow = (islandsDone = growthNow().islandsDone): number => Math.min(6, Math.max(0, islandsDone) + 1)
const SWAP = { sky: '/weather/sky-bg.webp', field: '/weather/field.webp', room: '/color/color-bg.webp', kitchen: '/market/kitchen-bg.webp', market: '/market/market-bg.webp', machine: '/machine/machine-bg.webp' } as const
type Kind = keyof typeof SWAP
/** 주소 하나를 그 섬의 것으로. 바꿀 것이 아니면 그대로 */
export function groundUrl(url: string, kind: Kind, island = islandNow()): string {
  if (animeNow() && url.endsWith(SWAP[kind]) && (kind === 'sky' || kind === 'field' || kind === 'room')) return url.slice(0, -SWAP[kind].length) + (kind === 'room' ? '/anime/bg/stage-room.webp' : `/anime/bg/stage${island}-${kind}.webp`) // 새 주인공은 새 그림의 무대에 선다
  if (animeNow() && url.endsWith(SWAP[kind])) return `${url.slice(0, -SWAP[kind].length)}/anime/bg/bench-${kind}.webp`
  if (island < 4 || !url.endsWith(SWAP[kind])) return url
  return url.slice(0, -SWAP[kind].length) + (kind !== 'sky' && kind !== 'field' ? `/world/${kind}${island < 6 ? 2 : 3}.webp` : `/world/ground${island}-${kind}.webp`)
}
/** 새 그림의 결로 옮긴 낱말 장면의 조각들(칸의 자리는 옛 그림과 같다). scripts/play-world/layered/props/make-inked.py 가 짓는다 */
export const INKED = ['home/home', 'home/food', 'life/life', 'weather/weather', 'thing/beast', 'thing/door', 'thing/meal', 'thing/ride', 'thing/snack', 'thing/tune', 'thing/wear', 'color/color', 'machine/machine', 'animals/animals', 'symbol/castle', 'symbol/conch', 'symbol/mill', 'symbol/station', 'symbol/tower', 'symbol/xylo'] as const
export const inkedUrl = (url: string): string => { const n = animeNow() ? INKED.find(k => url.endsWith(`/${k}-atlas.webp`)) : null; return n ? `${url.slice(0, -`/${n}-atlas.webp`.length)}/anime/atlas/${n.startsWith('symbol') ? n.replace('/', '-') : n.split('/')[1]}.webp` : url }
/** 장면이 받은 묶음에서 조각 그림만 바꾼다. 새 주인공이 아니면 그대로 */
export function inked<T extends object>(assets: T): T { const out = { ...assets } as Record<string, unknown>; for (const [k, v] of Object.entries(out)) if (typeof v === 'string') out[k] = inkedUrl(v); return out as T }
/** 바다를 지나는 장면의 그림(하늘과 바다 · 물결 · 섬 · 종이배 · 깃발 · 구름 · 나루)을 새 그림으로. 이름과 크기가 같다. scripts/play-world/layered/props/make-sea.py 가 짓는다 */
const AT_SEA = /\/(?:world\/)?(sea-bg|sea2-bg|sea3-bg|wave2-[12]|sea-wave-[12]|map-island-[1-6]|map-boat|map-cloud-[abc]|flag-[abc]|harbor-pier|prop-pinwheel)\.webp$/
export const seaUrl = (url: string): string => (animeNow() ? url.replace(AT_SEA, (_, n: string) => `/anime/sea/${/^sea\d-bg$/.test(n) ? 'sea-bg' : n}.webp`) : url)
/** 놀이의 옛 그림(성문 다리 · 기관차 · 기차 칸 · 우편 · 글자 책상 · 눈 덮인 들)을 새 그림으로. 칸의 자리가 같다. scripts/play-world/layered/props/make-games.py 가 짓는다 */
const GAMES: Readonly<Record<string, string>> = { 'castle/castle-atlas': 'castle', 'quality-r56/masonry': 'castle', 'rail/engine': 'engine', 'train/cars': 'cars', 'post/mailparts': 'mail', 'letters/desk-bg': 'desk', 'weather/field-snow': 'snow-field' }
export const gameUrl = (url: string): string => { const k = animeNow() ? Object.keys(GAMES).find(n => url.endsWith(`/${n}.webp`)) : undefined; return k ? `${url.slice(0, -`/${k}.webp`.length)}/anime/game/${GAMES[k]}.webp` : url }
/** 낱말 그림을 새 그림체로(D1 의 words-anime). 목록에 있는 낱말만 바뀌고, 한 판에 여럿이 든 묶음 그림은 낱말 이름을 함께 주면 바뀐다 */
const WORDS = words as Readonly<Record<string, string>>
export const wordUrl = (word: string): string | null => { const n = animeNow() ? WORDS[word] : undefined; return n === undefined ? null : `/kids/papercut/words-anime/${n ? `${n}/` : ''}${word}.webp` }
export const picUrl = (src: string): string => { const m = src.match(/\/kids\/(?:papercut\/words|media\/[a-z-]+\/(?:pics|reviewed-r58))\/([a-z]+)\.webp$/); return (m && wordUrl(m[1])) ?? src }
/** 낱말의 그림(한 장이든 묶음의 한 칸이든). 새 그림이 있으면 한 장짜리로 */
export const wordPic = <T extends { src: string }>(word: string, pic: T): T | { src: string } => { const u = wordUrl(word); return u ? { src: u } : pic }

/** 실내라야 하는 낱말(침대 · 잠 · 문)의 방. 새 주인공이 아니면 그대로 */
export const indoorUrl = (url: string): string => (animeNow() && url.endsWith(SWAP.room) ? `${url.slice(0, -SWAP.room.length)}/anime/bg/room-in.webp` : url)
/** 부엌 · 시장 · 기계방: 어느 것이든 제 것으로 */
export const benchUrl = (url: string, island = islandNow()): string => (['kitchen', 'market', 'machine'] as const).reduce((u, k) => groundUrl(u, k, island), url)
/** 장면이 받은 그림 묶음에서 뒤만 바꾼다 */
export function grounded<T extends object>(assets: T, island = islandNow()): T {
  const out = inked(assets) as Record<string, unknown>
  for (const k of ['sky', 'field', 'room'] as const) if (typeof out[k] === 'string') out[k] = groundUrl(out[k], k, island)
  return out as T
}
/** 섬을 알아보게 하는 큰 것(풍차 · 역 · 성). 뜻 장면에는 두지 않는다 — 낱말의 그림과 헷갈린다. 유닛 마침 · 말로 빚기 · 재주에서만 */
export const groundMark = (skyUrl: string): string | null => (/\/world\/ground\d-sky\.webp$/.test(skyUrl) ? skyUrl.replace('-sky.webp', '-mark.webp') : null)
/** 하늘 그림에서 땅에 가려지는 아래쪽은 그리지 않는다(화면을 두 번 칠하지 않게) */
export const SKY_CUT = 700
export function groundPair(PIXI: SceneContext['PIXI'], skyTex: Texture, fieldTex: Texture, markTex?: Texture | null): { sky: Sprite; field: Sprite; mark: Sprite | null } {
  const f = skyTex.frame, k = f.height / 900, sky = new PIXI.Sprite(new PIXI.Texture({ source: skyTex.source, frame: new PIXI.Rectangle(f.x, f.y, f.width, SKY_CUT * k) })), field = new PIXI.Sprite(fieldTex), mark = markTex ? new PIXI.Sprite(new PIXI.Texture({ source: markTex.source, frame: new PIXI.Rectangle(0, 200 * (markTex.height / 900), markTex.width, 400 * (markTex.height / 900)) })) : null
  sky.anchor.set(0.5, 558 / SKY_CUT); field.anchor.set(0.5, (558 - 380) / 520)
  mark?.anchor.set(0.5, 358 / 400)
  return { sky, field, mark }
}

/** 움직이지 않는 뒤 여러 장을 화면 크기 한 장으로 찍어 둔다. 자리를 다시 잡을 때(resize)마다 print 를 부르고, 장면이 끝나면 clear.
 *  색이 바뀌거나 움직이는 층은 넣지 않는다. layers 는 이미 root 에 이어 붙어 있어야 한다 */
export function oneSheet({ PIXI, app, root }: Pick<SceneContext, 'PIXI' | 'app' | 'root'>, layers: readonly Container[]): { print: (w: number, h: number) => void; clear: () => void } {
  const at = Math.min(...layers.map(l => root.getChildIndex(l))), box = new PIXI.Container(); box.addChild(...layers); root.addChildAt(box, at)
  let shot: { s: Sprite; t: Texture } | null = null
  const clear = () => { const o = shot; shot = null; if (o) { o.s.destroy(); o.t.destroy(true) } }
  return { clear, print(w, h) {
    clear(); box.visible = true; if (w < 1 || h < 1) return
    const t = app.renderer.generateTexture({ target: box, frame: new PIXI.Rectangle(0, 0, w, h), resolution: app.renderer.resolution }); box.visible = false; shot = { t, s: new PIXI.Sprite(t) }; root.addChildAt(shot.s, at)
  } }
}
