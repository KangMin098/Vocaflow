// apps/web/src/lib/play-world/friends/scenes.ts
// 62차 6 — 말벗 이야기 장면 자리: 섬에 처음 들어갈 때(island-open) · 레벨을 마칠 때(level-finish) · 섬을 마칠 때(island-finish).
// 자료는 scenes.json(PLAY_WORD_FRIENDS_STORY.md §1 에서 scripts/play/friends-scenes-from-story.mjs 가 뽑는다). 영어 대사만 싣는다.
// 장면마다 media 하나: 영상 주소(video) · D2 장면 컴포넌트 키(component) · 멈춘 그림(still) 가운데 있는 것. 없으면 장면은 조용히 뜨지 않는다.
// 아이마다 한 번만 — 이 기기에 「본 장면」을 둔다(말벗 seen 과 같은 방식 · 서버 값 없음). 진행을 막지 않는다.
import raw from './scenes.json'
import { islandOpening } from '../motion/media-r64'
import { islandTravel } from './island-travel'

export type SceneKind = 'island-open' | 'level-finish' | 'island-finish'
export type SceneMedia = { video?: string; component?: string; still?: string }
export type SceneLine = { speaker: string; text: string }
export type FriendsScene = { id: string; kind: SceneKind; island: number; level?: number; lines: SceneLine[]; media?: SceneMedia }

const KINDS: readonly SceneKind[] = ['island-open', 'level-finish', 'island-finish']
const HANGUL = /[ㄱ-ㆎ가-힣]/
const url = (v: unknown): v is string => typeof v === 'string' && v.length <= 400 && !HANGUL.test(v) && (v.startsWith('/') || /^https:\/\/[^\s]+$/.test(v))
const key = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,60}$/.test(v)

function cleanMedia(v: unknown): SceneMedia | undefined {
  if (!v || typeof v !== 'object') return undefined
  const m = v as Record<string, unknown>, out: SceneMedia = {}
  if (url(m.video)) out.video = m.video
  if (key(m.component)) out.component = m.component
  if (url(m.still)) out.still = m.still
  return Object.keys(out).length ? out : undefined
}

/** 무엇이 와도 쓸 수 있는 장면 목록으로. 한국어 대사 · 모양이 틀린 줄은 버린다 */
export function cleanScenes(input: unknown): FriendsScene[] {
  const rows = input && typeof input === 'object' && Array.isArray((input as { scenes?: unknown }).scenes) ? (input as { scenes: unknown[] }).scenes : []
  const seen = new Set<string>(), out: FriendsScene[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const r = row as Record<string, unknown>
    if (typeof r.id !== 'string' || seen.has(r.id) || !KINDS.includes(r.kind as SceneKind) || !Number.isInteger(r.island) || (r.island as number) < 1 || (r.island as number) > 6) continue
    const lines = (Array.isArray(r.lines) ? r.lines : []).filter((l): l is SceneLine => !!l && typeof (l as SceneLine).text === 'string' && typeof (l as SceneLine).speaker === 'string' && !HANGUL.test((l as SceneLine).text + (l as SceneLine).speaker))
    const level = Number.isInteger(r.level) ? (r.level as number) : undefined
    if (r.kind === 'level-finish' && !(level && level >= 1 && level <= 30)) continue
    seen.add(r.id)
    const media = cleanMedia(r.media)
    out.push({ id: r.id, kind: r.kind as SceneKind, island: r.island as number, ...(level ? { level } : {}), lines: lines.map(l => ({ speaker: l.speaker, text: l.text })), ...(media ? { media } : {}) })
  }
  return out
}

/** 64차 4A: 섬마다 처음 들어설 때 콘티 장면 앞에 트는 8초 영상(주인공 없음 · 개발 Storage). 같은 「본 장면」 기록으로 한 번만 */
export function withArrivals(scenes: readonly FriendsScene[]): FriendsScene[] {
  const out: FriendsScene[] = []
  for (let island = 1; island <= 6; island++) {
    const o = islandOpening(island)
    if (o) out.push({ id: `i${island}-arrive`, kind: 'island-open', island, lines: [], media: { video: o.video, still: o.poster } })
  }
  return [...out, ...scenes.filter(s => !out.some(a => a.id === s.id))]
}

export const SCENES: FriendsScene[] = withArrivals(cleanScenes(raw))

/** 띄울 수 있는가: 영상 · 컴포넌트 · 멈춘 그림 가운데 하나라도 있어야 한다 */
export const playable = (s: FriendsScene): boolean => !!(s.media && (s.media.video || s.media.component || s.media.still))

/** 마친 레벨 수(앞에서부터 빈틈없이 · 0~30) → 지금 서 있는 장면 자리들, 차례대로.
 *  막 마친 레벨의 만남 → (섬 끝이면) 그 섬 마침 → 들어선 섬 여는 장면. 지난 자리는 다시 띄우지 않는다(밀린 장면을 몰아 틀지 않는다) */
export function frontierScenes(levelsDone: number, scenes: readonly FriendsScene[] = SCENES): FriendsScene[] {
  const done = Math.max(0, Math.min(30, Math.floor(levelsDone)))
  const out: FriendsScene[] = []
  const find = (pred: (s: FriendsScene) => boolean) => { const s = scenes.find(pred); if (s) out.push(s) }
  if (done > 0) find(s => s.kind === 'level-finish' && s.level === done)
  if (done > 0 && done % 5 === 0) find(s => s.kind === 'island-finish' && s.island === done / 5)
  // 섬 여는 자리는 영상(i<n>-arrive) → 콘티 장면 차례로 모두
  if (done < 30) for (const s of scenes) if (s.kind === 'island-open' && s.island === Math.floor(done / 5) + 1) out.push(s)
  return out
}

/** 콘티의 마침 뒤, 다음 섬을 열기 전에만 붙인다. 직접 넘긴 장면 목록은 그대로 쓴다. */
function playbackScenes(done: number, custom?: readonly FriendsScene[]): FriendsScene[] {
  const slots = frontierScenes(done, custom)
  if (custom && custom !== SCENES) return slots
  return slots.flatMap(scene => scene.kind === 'island-finish' ? [scene, ...islandTravel(scene.island)] : [scene])
}

/** 이번에 띄울 장면들: 서 있는 자리 가운데 보지 않았고 media 가 있는 것 */
export const scenesToShow = (levelsDone: number, seen: readonly string[], scenes?: readonly FriendsScene[]): FriendsScene[] =>
  playbackScenes(levelsDone, scenes).filter(s => playable(s) && !seen.includes(s.id))

/** 미리 받을 장면: 지금 자리와 다음 레벨을 마치면 설 자리. 영상 · 멈춘 그림 주소만(컴포넌트는 앱 묶음에 있다) */
export function sceneMediaAhead(levelsDone: number, scenes?: readonly FriendsScene[]): string[] {
  const near = [...playbackScenes(levelsDone, scenes), ...playbackScenes(levelsDone + 1, scenes)]
  const out = new Set<string>()
  for (const scene of near) {
    // 큰 마침·항해 영상은 실제 재생할 때 받고, 그 전에는 대표 그림만 받는다.
    if (scene.media?.video && !scene.id.endsWith('-film')) out.add(scene.media.video)
    if (scene.media?.still) out.add(scene.media.still)
  }
  return [...out]
}

/** 이 기기에 둔 「본 장면」 — 같은 장면을 두 번 띄우지 않는다. 횟수 · 점수 없음 */
const SEEN = 'everyen-play-friends-scenes-seen:'
type Memory = Pick<Storage, 'getItem' | 'setItem'> | null
export function seenScenes(storage: Memory, childId: string): string[] {
  try { const v = JSON.parse(storage?.getItem(SEEN + childId) ?? '[]'); return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : [] } catch { return [] }
}
export function markSceneSeen(storage: Memory, childId: string, id: string): void {
  try { storage?.setItem(SEEN + childId, JSON.stringify([...new Set([...seenScenes(storage, childId), id])])) } catch { /* 저장 거부 */ }
}
