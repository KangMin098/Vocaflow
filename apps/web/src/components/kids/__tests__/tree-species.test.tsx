// apps/web/src/components/kids/__tests__/tree-species.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PlayGrowthTree } from '../PlayGrowthTree'
import { nextSpecies, speciesForLevel, TREE_SPECIES } from '@/lib/play-content/tree-species'
import type { PlayGrowth } from '@/lib/play-content/growth'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const growth: PlayGrowth = { skills: { listen: { total: 20, today: 1, week: 3 }, speak: { total: 5, today: 0, week: 1 }, read: { total: 12, today: 0, week: 2 }, write: { total: 2, today: 0, week: 1 } }, words: { known: 5, met: 9, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 2 }

describe('레벨별 나무 종', () => {
  it('maps course level to a distinct species, clamped at both ends', () => {
    expect(new Set(TREE_SPECIES.map(s => s.id)).size).toBe(TREE_SPECIES.length)
    expect(speciesForLevel(undefined).id).toBe('apple')
    expect(speciesForLevel(3).id).toBe('maple')
    expect(speciesForLevel(99).id).toBe('rainbow')
    expect(nextSpecies(speciesForLevel(5))).toBeNull()
  })
  it('renders the species of the child’s level with the next one teased', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth} levelOrder={2} />))
    expect(host.querySelector('.play-tree-live')?.getAttribute('data-species')).toBe('cherry')
    const species = host.querySelector('.play-tree-species')!.cloneNode(true) as Element
    const spoken = species.cloneNode(true) as Element
    species.querySelectorAll('.kids-sr').forEach(node => node.remove()); spoken.querySelectorAll('[aria-hidden="true"]').forEach(node => node.remove())
    expect(species.textContent).toBe('Level 2 Cherry treeNext: Maple tree') // 아이 눈에는 영어
    expect(spoken.textContent).toBe('Level 2 Cherry treeNext: Maple tree') // 화면 읽기도 영어(검수 08)
  })
})
