// apps/web/src/components/kids/__tests__/play-garden.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PlayGarden } from '../PlayGarden'
import { harvestCoins, seedOf, SEEDS } from '@/lib/play-content/garden'
import type { PlayGrowth } from '@/lib/play-content/growth'

const s = (n: number) => ({ total: n, today: 0, week: n })
const growth: PlayGrowth = { skills: { listen: s(40), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 10 }
const KEY = 'everyen-play-garden:kid-g'

let host: HTMLDivElement, root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); localStorage.clear() })

/** 1번 밭: 다 자란 튤립(물 2번 = 별 3) · 2번 밭: 자라는 해바라기 */
function seedGarden() {
  localStorage.setItem(KEY, JSON.stringify({
    plots: [{ seed: 'tulip', plantedAt: 0, quality: 2 }, { seed: 'sunflower', plantedAt: 9 }, null, null, null, null],
    vase: [], paid: 24, refunded: 0, decor: [],
  }))
}
const coins = () => Number(host.querySelector('.play-garden-coins')?.textContent)

describe('나의 정원', () => {
  it('물 주기 단추는 식물 그림 칸 밖, 아래 띠에 있다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    const plots = [...host.querySelectorAll('.play-garden-plots > li')]
    expect(plots).toHaveLength(6)
    const growing = plots[1]
    const water = growing.querySelector('.play-garden-water')!
    expect(water.closest('.play-garden-band')).not.toBeNull()
    expect(water.closest('.play-garden-plot-art')).toBeNull()
    expect(growing.querySelector('.play-garden-plot-art svg.play-garden-plant')?.getAttribute('data-seed')).toBe('sunflower')
    // 다 핀 밭은 물 대신 거두기 안내
    expect(plots[0].querySelector('.play-garden-water')).toBeNull()
    expect(plots[0].querySelector('.play-garden-band-note')?.textContent).toBe('눌러서 거두기')
  })

  it('거둘 때 영어 이름을 듣고 그림 3개 중 고른다 — 틀리면 그 그림만 흐려지고, 맞으면 거둔다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    const before = coins()
    const ripe = host.querySelector<HTMLButtonElement>('.play-garden-plots > li .play-garden-plot-art')!
    expect(ripe.getAttribute('aria-label')).toContain('영어 이름 듣고 거두기')
    await act(async () => ripe.click())
    const check = host.querySelector('.play-garden-check')!
    expect(check.querySelector('.play-garden-check-listen')?.textContent).toBe('tulip')
    expect(document.activeElement).toBe(check.querySelector('.play-garden-check-listen'))
    const choices = [...check.querySelectorAll<HTMLButtonElement>('.play-garden-check-choices button')]
    expect(choices).toHaveLength(3)
    const wrong = choices.find(button => !button.getAttribute('aria-label')!.startsWith('튤립'))!
    await act(async () => wrong.click())
    expect(wrong.getAttribute('data-wrong')).toBe('true')
    expect(JSON.parse(localStorage.getItem(KEY)!).vase).toEqual([])
    expect(host.querySelector('.play-garden-check-note')?.textContent).toContain('한 번 더 들어 봐요')
    const right = choices.find(button => button.getAttribute('aria-label') === '튤립 그림 고르기')!
    await act(async () => right.click())
    expect(host.querySelector('.play-garden-check')).toBeNull()
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.vase).toEqual(['tulip'])
    expect(stored.vaseStars).toEqual([3])
    // 별 3 튤립: 씨앗값 10 을 모두 돌려받고 이득 3 은 earned 로 — 지갑이 13 오른다
    expect(stored.earned).toBe(harvestCoins('tulip', 3) - seedOf('tulip').price)
    expect(coins()).toBe(before + harvestCoins('tulip', 3))
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('씨앗값보다 3개 더')
  })

  it('나중에 거두기를 누르면 꽃은 밭에 그대로 남는다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-plot-art')!.click())
    const cancel = [...host.querySelectorAll<HTMLButtonElement>('.play-garden-check button')].find(button => button.textContent?.includes('나중에 거두기'))!
    await act(async () => cancel.click())
    expect(host.querySelector('.play-garden-check')).toBeNull()
    expect(JSON.parse(localStorage.getItem(KEY)!).plots[0]).toMatchObject({ seed: 'tulip' })
  })

  it('씨앗 카드마다 자라는 기간·별 3 이득과 스피커 아이콘이 있다', async () => {
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    const cards = [...host.querySelectorAll('.play-garden-seed-card')]
    expect(cards).toHaveLength(SEEDS.length)
    for (const [index, seed] of SEEDS.entries()) {
      const card = cards[index]
      expect(card.querySelector('.play-garden-seed-meta')?.textContent).toBe(`${seed.daysPerStage * 3}일3 +${seed.gain}`)
      const say = card.querySelector('.play-garden-say')!
      expect(say.querySelector('svg')).not.toBeNull()
      expect(say.querySelector('span')?.textContent).toBe(seed.english)
    }
  })
})
