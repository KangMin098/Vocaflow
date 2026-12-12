// apps/web/src/lib/play-content/chants.ts
import type { KidsUnit, KidsWord } from '@/components/kids/contracts'

export interface PlayChantUnit { id: string; title: string; groups: KidsWord[][] }
/** Source order, current server-vetted words, existing 2–4 word exposure contract. */
export function projectPlayChantUnits(units: readonly KidsUnit[], words: readonly KidsWord[]): PlayChantUnit[] {
  const allowed = new Map(words.map(word => [word.word, word]))
  return units.flatMap(unit => {
    if (unit.wordIds.length < 2 || new Set(unit.wordIds).size !== unit.wordIds.length || unit.wordIds.some(id => !allowed.has(id))) return []
    const source = unit.wordIds.map(id => allowed.get(id)!), count = Math.ceil(source.length / 4)
    const groups: KidsWord[][] = []
    let offset = 0
    for (let index = 0; index < count; index++) {
      const size = Math.ceil((source.length - offset) / (count - index))
      groups.push(source.slice(offset, offset + size)); offset += size
    }
    return [{ id: unit.id, title: unit.title, groups }]
  })
}
