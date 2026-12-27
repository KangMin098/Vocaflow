// apps/web/src/components/kids/papercut/game-art/home-layers.ts
import { GAME_ASSETS } from './assets.generated'

/** Use the published membership, never a title or inferred unit-number prefix. */
export function homeIslandId(islands: readonly { id: string; levels: readonly { unitIds: readonly string[] }[] }[], unitId: string | null | undefined): string | null {
  if (!unitId) return null
  const matches = islands.filter(island => island.levels.some(level => level.unitIds.includes(unitId)))
  return matches.length === 1 ? matches[0].id : null
}

/** Switch the background pair together; the accepted foreground is shared. */
export function homeLayerKeys(islandId: string | null | undefined, has: (key: string) => boolean = key => (key in GAME_ASSETS)) {
  const terrain = islandId === 'letter-island' ? 'home2-mid' : islandId === 'phonics-island' ? 'home3-mid' : null
  const ready = terrain !== null && has('home2-far') && has(terrain)
  return { far: ready ? 'home2-far' : 'home1-far', mid: ready ? terrain : 'home1-mid', front: 'home1-front' } as const
}
