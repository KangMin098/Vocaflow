// apps/web/src/components/kids/papercut/game-art/__tests__/home-layers.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRICULUM_ISLANDS } from '@/lib/play-content/curriculum-plan'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'
import { PaperHome } from '../../PaperHome'
import { GameArtSwitchContext } from '../context'
import { homeIslandId, homeLayerKeys } from '../home-layers'

vi.mock('@/lib/play-content/sfx', () => ({ sfxStep: vi.fn(), sfxDawnBird: vi.fn() }))
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

async function render(islandId?: string | null, art = true) {
  const noop = () => {}
  await act(async () => root.render(<GameArtSwitchContext.Provider value={art}><PaperHome islandId={islandId} course={KIDS_COURSES[0]} cursor={0} complete={false} stars={0} startHref={null} onBlocked={noop} todayBookCover={null} onTodayBook={noop} onBooks={noop} onPlay={noop} onMe={noop} onMap={noop} onAdult={noop} shopOpen={false} onShop={null} play={noop} playingAudio={null} /></GameArtSwitchContext.Provider>))
}
const pair = () => [...host.querySelectorAll<HTMLImageElement>('.ph-game-far,.ph-game-mid')].map(image => image.getAttribute('src'))

describe('published island home backgrounds', () => {
  it('uses actual unit membership, including ambiguous and missing membership', () => {
    const island = CURRICULUM_ISLANDS[1]
    expect(homeIslandId(CURRICULUM_ISLANDS, island.levels[0].unitIds[0])).toBe('letter-island')
    expect(homeIslandId(CURRICULUM_ISLANDS, null)).toBeNull()
    expect(homeIslandId(CURRICULUM_ISLANDS, 'not-published')).toBeNull()
    expect(homeIslandId([island, { ...island, id: 'ambiguous' }], island.levels[0].unitIds[0])).toBeNull()
  })
  it('falls back as a pair when either registry entry is missing', () => {
    for (const missing of ['home2-far', 'home2-mid']) expect(homeLayerKeys('letter-island', key => key !== missing)).toEqual(homeLayerKeys(null))
    for (const id of [undefined, null, 'sound-island', 'unknown']) expect(homeLayerKeys(id).far).toBe('home1-far')
  })
  it('reuses the accepted sky for Phonics but restores both defaults if either required layer is absent', () => {
    expect(homeLayerKeys('phonics-island', () => true)).toEqual({ far: 'home2-far', mid: 'home3-mid', front: 'home1-front' })
    for (const missing of ['home2-far', 'home3-mid']) expect(homeLayerKeys('phonics-island', key => key !== missing)).toEqual(homeLayerKeys(null))
  })
  it('renders the Phonics terrain with the existing sky and foreground', async () => {
    await render('phonics-island')
    expect(pair()).toEqual(['/kids/papercut/home2-far.webp', '/kids/papercut/home3-mid.webp'])
    expect(host.querySelector('.ph-game-front')?.getAttribute('src')).toBe('/kids/papercut/home1-front.webp')
  })
  it('restores the default pair when Phonics terrain fails to load', async () => {
    await render('phonics-island')
    await act(async () => host.querySelector('.ph-game-mid')!.dispatchEvent(new Event('error')))
    expect(pair()).toEqual(['/kids/papercut/home1-far.webp', '/kids/papercut/home1-mid.webp'])
  })
  it('selects Letter layers and retains the shared foreground, then restores the default', async () => {
    await render('letter-island')
    expect(pair()).toEqual(['/kids/papercut/home2-far.webp', '/kids/papercut/home2-mid.webp'])
    expect(host.querySelector('.ph-game-front')?.getAttribute('src')).toBe('/kids/papercut/home1-front.webp')
    await render('sound-island')
    expect(pair()).toEqual(['/kids/papercut/home1-far.webp', '/kids/papercut/home1-mid.webp'])
  })
  for (const layer of ['far', 'mid']) it(`restores both default layers if the Letter ${layer} image fails`, async () => {
    await render('letter-island')
    await act(async () => host.querySelector(`.ph-game-${layer}`)!.dispatchEvent(new Event('error')))
    expect(pair()).toEqual(['/kids/papercut/home1-far.webp', '/kids/papercut/home1-mid.webp'])
  })
  it('preserves the existing SVG fallback when game art is disabled', async () => {
    await render('letter-island', false)
    expect(pair()).toEqual([])
    expect(host.querySelector('.ph-ground-wrap')).not.toBeNull()
  })
})
