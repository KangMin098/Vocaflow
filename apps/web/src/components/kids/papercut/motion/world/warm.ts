// apps/web/src/components/kids/papercut/motion/world/warm.ts
// 새 그림을 언제 받나 — 한꺼번에 올리지 않는다. 장면은 제가 쓸 것만 올리고 떠날 때 내린다(PixiStage). 여기서는 다음에 쓸 것의 파일만 홈이 한가할 때 받아 둔다: 펼치지 않으므로 메모리를 쓰지 않는다.
// 다 올리면 펼친 크기가 약 880MB(주인공 열두 벌 206 · 친구 208 · 배경 460)라 패드가 견디지 못한다. 한 장면이 쓰는 것은 50~90MB 다.
import type { Growth } from '../grow/growth'
import { BUDDY_ORDER, sheetArt } from '../rig/sheet-buddy'
import { BUSH_ART, homePlace, islandPlace, lightPlace, placeUrls } from './anime'
import { groupAt } from '../grow/growth'

/** 이 진도에서 다음에 쓸 파일: 곧 만날 친구 · 지금 섬 · (섬의 끝이 가까우면) 등대와 다음 배 */
export function nextFiles(g: Growth): string[] {
  const level = Math.max(0, Math.min(29, g.levelsDone)), island = Math.min(6, Math.floor(level / 5) + 1), last = level % 5 === 4, out = [...BUDDY_ORDER.slice(level, level + 1).flatMap(n => sheetArt(n)?.sheet ?? []), BUSH_ART, ...placeUrls(islandPlace(island)), `/kids/papercut/anime/bg/stage${island}-sky.webp`, `/kids/papercut/anime/bg/stage${island}-field.webp`]
  if (last) out.push(...placeUrls(lightPlace(island))); if (last && groupAt(island) !== groupAt(island - 1)) out.push(...placeUrls(homePlace(groupAt(island)))); return out
}
const asked = new Set<string>()
/** 하나씩 차례로 받는다. 느린 망이거나 데이터 아끼기면 받지 않는다 */
export function warmNext(g: Growth): void {
  const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection; if (net?.saveData || /2g/.test(net?.effectiveType ?? '')) return
  const list = nextFiles(g).filter(u => !asked.has(u)), go = () => { const u = list.shift(); if (!u) return; asked.add(u); const i = new Image(); i.onload = i.onerror = go; i.src = u }; go()
}
