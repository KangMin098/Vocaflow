// apps/web/src/components/kids/__tests__/play-garden.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayGarden } from '../PlayGarden'
import { CHEAPEST_SEED, gardenWeather, harvestCoins, HYBRIDS, plotNeighbors, seedOf, SEEDS, WEATHER, WEATHERS } from '@/lib/play-content/garden'
import { speakEnglish } from '@/lib/play-content/speak'

vi.mock('@/lib/play-content/speak', async importOriginal => ({ ...(await importOriginal<typeof import('@/lib/play-content/speak')>()), speakEnglish: vi.fn() }))
import type { PlayGrowth } from '@/lib/play-content/growth'

const s = (n: number) => ({ total: n, today: 0, week: n })
const growth: PlayGrowth = { skills: { listen: s(40), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 10 }
const KEY = 'everyen-play-garden:kid-g'

let host: HTMLDivElement, root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); localStorage.clear(); vi.mocked(speakEnglish).mockClear() })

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
    // 영어로 논 날 10일 → 밭 9칸
    expect(plots).toHaveLength(9)
    const growing = plots[1]
    const water = growing.querySelector('.play-garden-water')!
    expect(water.closest('.play-garden-band')).not.toBeNull()
    expect(water.closest('.play-garden-plot-art')).toBeNull()
    expect(growing.querySelector('.play-garden-plot-art svg.play-garden-plant')?.getAttribute('data-seed')).toBe('sunflower')
    // 물 주기는 아이콘 + 짧은 말(한 줄 — CSS nowrap) · 이름은 aria-label 이 가진다
    expect(water.querySelector('svg')).not.toBeNull()
    expect(water.querySelector('.play-garden-water-label')?.textContent).toBe('물 주기')
    expect(water.getAttribute('aria-label')).toContain('물 주기')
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
      // 꽃 그림은 48px 이상(무엇을 사는지 한눈에)
      expect(Number(card.querySelector('.play-garden-seed-pick svg.play-garden-flower')?.getAttribute('width'))).toBeGreaterThanOrEqual(48)
    }
  })

  it('빈 밭은 첫 칸에만 표지판을 세우고, 나머지는 맨흙 + 작은 「심기」로 조용히 둔다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    const empty = [...host.querySelectorAll('.play-garden-plots > li[data-empty]')]
    expect(empty).toHaveLength(7)
    const [lead, ...rest] = empty
    expect(lead.getAttribute('data-plot')).toBe('2')
    expect(lead.hasAttribute('data-quiet')).toBe(false)
    expect(lead.querySelector('.play-garden-sign .play-garden-sign-board')).not.toBeNull()
    expect(host.querySelectorAll('.play-garden-plots .play-garden-sign')).toHaveLength(1)
    const affordable = coins() >= CHEAPEST_SEED
    for (const plot of rest) {
      expect(plot.getAttribute('data-quiet')).toBe('true')
      expect(plot.querySelector('.play-garden-sign')).toBeNull()
      expect(plot.querySelector('.play-garden-band-note')).toBeNull()
      expect(plot.querySelector('.play-garden-plant-cue')?.textContent ?? null).toBe(affordable ? '심기' : null)
      // 누르는 곳(밭 그림 단추)과 이름은 그대로
      expect(plot.querySelector('.play-garden-plot-art')?.getAttribute('aria-label')).toContain('빈 밭')
    }
  })

  it('12칸 밭은 어느 폭에서나 4열로 그리고, 화면 자리 = 교배 이웃이다', async () => {
    await act(async () => root.render(<PlayGarden growth={{ ...growth, playDays: 25 }} childId="kid-g" />))
    const list = host.querySelector<HTMLOListElement>('.play-garden-plots')!
    expect(list.getAttribute('data-cols')).toBe('4')
    expect(list.style.gridTemplateColumns).toBe('repeat(4, minmax(0, 1fr))')
    const order = [...list.children].map(li => Number(li.getAttribute('data-plot')))
    expect(order).toEqual([0, 1, 2, 9, 3, 4, 5, 10, 6, 7, 8, 11])
    // 4열 자동 배치에서 위·아래·왼·오른으로 붙은 칸 = plotNeighbors
    order.forEach((index, position) => {
      const near = [position - 4, position + 4, position % 4 > 0 ? position - 1 : -1, position % 4 < 3 ? position + 1 : -1]
        .filter(at => at >= 0 && at < order.length).map(at => order[at]).sort((a, b) => a - b)
      expect([...plotNeighbors(index, 12)].sort((a, b) => a - b)).toEqual(near)
    })
  })

  it('6·9칸 밭은 3열이다', async () => {
    await act(async () => root.render(<PlayGarden growth={{ ...growth, playDays: 2 }} childId="kid-g" />))
    const list = host.querySelector<HTMLOListElement>('.play-garden-plots')!
    expect(list.getAttribute('data-cols')).toBe('3')
    expect(list.style.gridTemplateColumns).toBe('repeat(3, minmax(0, 1fr))')
    expect(list.children).toHaveLength(6)
  })

  it('논 날 이정표로 밭이 늘고, 늘어난 것을 한 번 알려 준다', async () => {
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    expect(host.querySelectorAll('.play-garden-plots > li')).toHaveLength(9)
    expect(host.querySelector('.play-garden-grow')?.textContent).toContain('10일 더 놀면 밭이 12칸으로')
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('밭이 9칸으로 늘었어요')
    expect(JSON.parse(localStorage.getItem(KEY)!).seenPlots).toBe(9)
  })

  it('별 3 꽃 둘이 이웃해 다 피면, 다음 논 날 옆 빈 밭에 새 색 꽃 새싹이 돋는다', async () => {
    localStorage.setItem(KEY, JSON.stringify({
      plots: [{ seed: 'tulip', plantedAt: 0, quality: 3 }, { seed: 'sunflower', plantedAt: 0, quality: 6 }, null, null, null, null],
      vase: [], paid: 24, refunded: 0, decor: [],
    }))
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plots[2]).toMatchObject({ seed: 'tulip', hue: 'orange-tulip' })
    expect(stored.paid).toBe(24)
    const plots = [...host.querySelectorAll('.play-garden-plots > li')]
    expect(plots[2].getAttribute('data-hybrid')).toBe('orange-tulip')
    expect(plots[2].querySelector('.play-garden-plot-art')?.getAttribute('aria-label')).toContain('새 색 꽃 주황 튤립')
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('orange tulip')
  })

  it('다 핀 새 색 꽃은 듣고 골라 거두면 꽃 도감에 모이고, 도감 칸을 누르면 영어 이름을 들려준다', async () => {
    localStorage.setItem(KEY, JSON.stringify({
      plots: [{ seed: 'tulip', plantedAt: 0, hue: 'orange-tulip' }, null, null, null, null, null],
      vase: [], paid: 0, refunded: 0, decor: [], seenPlots: 9,
    }))
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    const before = coins()
    // 도감: 8칸, 아직 못 만난 칸은 짝(색 섞기)만 보인다
    expect(host.querySelectorAll('.play-garden-book-grid > li')).toHaveLength(HYBRIDS.length)
    expect(host.querySelector('.play-garden-book-mix')?.textContent).toBe('red + yellow = ?')
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-plot-art')!.click())
    expect(speakEnglish).toHaveBeenLastCalledWith('orange tulip')
    const right = [...host.querySelectorAll<HTMLButtonElement>('.play-garden-check-choices button')].find(button => button.getAttribute('aria-label') === '주황 튤립 그림 고르기')!
    await act(async () => right.click())
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.book).toEqual({ 'orange-tulip': 1 })
    expect(stored.vase).toEqual([])
    expect(coins()).toBe(before)
    expect(host.querySelector('.play-garden-book em')?.textContent).toBe(`1/${HYBRIDS.length}`)
    const cell = host.querySelector<HTMLButtonElement>('button.play-garden-book-cell')!
    expect(cell.getAttribute('aria-label')).toContain('orange tulip 듣기')
    vi.mocked(speakEnglish).mockClear()
    await act(async () => cell.click())
    expect(speakEnglish).toHaveBeenCalledWith('orange tulip')
  })
})

/** 2026-12-12 일 번호(시계를 읽지 않는다) */
const DAY = Date.UTC(2026, 11, 12) / 86_400_000

describe('기능별 꽃 · 날씨 · 화면 정리', () => {
  it('자라는 밭에 기능 이름표가 붙고, 오늘 그 기능 놀이를 했으면 한 칸 더 자란다(하루 한 번)', async () => {
    // 2번 밭 해바라기(읽기, 논 날 9에 심음) · 오늘 읽기 2번
    seedGarden()
    const reading: PlayGrowth = { ...growth, skills: { ...growth.skills, read: { total: 2, today: 2, week: 2 } } }
    await act(async () => root.render(<PlayGarden growth={reading} childId="kid-g" day={DAY} />))
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plots[1]).toMatchObject({ seed: 'sunflower', boost: 1, boostDay: DAY, peak: 1 })
    const plot = host.querySelector('.play-garden-plots > li[data-plot="1"]')!
    expect(plot.getAttribute('data-stage')).toBe('1')
    expect(plot.getAttribute('data-boosted')).toBe('true')
    const tag = plot.querySelector('.play-garden-skill')!
    expect(tag.getAttribute('data-skill')).toBe('read')
    expect(tag.querySelector('svg')).not.toBeNull()
    expect(tag.textContent).toContain('읽기')
    expect(plot.querySelector('.play-garden-plot-art')?.getAttribute('aria-label')).toContain('읽기 놀이가 이 꽃을 키워요')
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('읽기 놀이를 해서 해바라기가 한 칸 더 자랐어요')
    // 다시 그려도 같은 날에는 더하지 않는다
    await act(async () => root.render(<PlayGarden growth={{ ...reading, skills: { ...reading.skills, read: { total: 3, today: 3, week: 3 } } }} childId="kid-g" day={DAY} />))
    expect(JSON.parse(localStorage.getItem(KEY)!).plots[1].boost).toBe(1)
  })

  it('다른 기능 놀이만 한 날은 그 꽃이 한 칸 더 자라지 않는다', async () => {
    seedGarden()
    const listening: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: { total: 41, today: 1, week: 41 } } }
    await act(async () => root.render(<PlayGarden growth={listening} childId="kid-g" day={DAY} />))
    expect(JSON.parse(localStorage.getItem(KEY)!).plots[1].boost).toBeUndefined()
    expect(host.querySelector('.play-garden-plots > li[data-plot="1"]')?.hasAttribute('data-boosted')).toBe(false)
  })

  it('날씨 영어 낱말을 듣고 그림을 맞히면 오늘 자라는 밭에 물이 저절로 — 틀리면 그 그림만 흐려진다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    const weather = gardenWeather(DAY)
    const card = host.querySelector('.play-garden-weather')!
    expect(card.getAttribute('data-weather')).toBe(weather)
    expect(host.querySelector('.play-garden-scene')?.getAttribute('data-weather')).toBe(weather)
    expect(host.querySelector('.play-garden-sky')?.getAttribute('aria-hidden')).toBe('true')
    const listen = card.querySelector<HTMLButtonElement>('.play-garden-weather-listen')!
    await act(async () => listen.click())
    expect(speakEnglish).toHaveBeenLastCalledWith(WEATHER[weather].english)
    const choices = [...card.querySelectorAll<HTMLButtonElement>('.play-garden-weather-choices button')]
    expect(choices).toHaveLength(WEATHERS.length)
    const wrongKind = WEATHERS.find(kind => kind !== weather)!
    const wrong = choices.find(button => button.getAttribute('aria-label') === `${WEATHER[wrongKind].name} 그림 고르기`)!
    await act(async () => wrong.click())
    expect(wrong.getAttribute('data-wrong')).toBe('true')
    expect(JSON.parse(localStorage.getItem(KEY)!).weatherDay).toBeUndefined()
    expect(card.querySelector('.play-garden-weather-note')?.textContent).toContain('한 번 더 들어 봐요')
    const right = choices.find(button => button.getAttribute('aria-label') === `${WEATHER[weather].name} 그림 고르기`)!
    await act(async () => right.click())
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.weatherDay).toBe(DAY)
    // 자라는 해바라기만 물을 받는다(다 핀 튤립은 그대로)
    expect(stored.plots[1].wateredDay).toBe(DAY)
    expect(stored.plots[0].wateredDay).toBeUndefined()
    expect(host.querySelector('.play-garden-weather-choices')).toBeNull()
    expect(host.querySelector('.play-garden-weather-done')).not.toBeNull()
    expect(host.querySelector('.play-garden-plots > li[data-plot="1"] .play-garden-water')?.hasAttribute('disabled')).toBe(true)
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('물이 저절로')
  })

  it('씨앗 가게는 밭 위에 있고(패드 가로에서 밭 아래로 숨지 않게), 씨앗마다 키우는 기능이 보인다', async () => {
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    const shop = host.querySelector('.play-garden-shop')!
    const scene = host.querySelector('.play-garden-scene')!
    expect(shop.compareDocumentPosition(scene) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const cards = [...shop.querySelectorAll('.play-garden-seed-card')]
    cards.forEach((card, index) => {
      expect(card.querySelector('.play-garden-seed-skill')?.getAttribute('data-skill')).toBe(SEEDS[index].skill)
      expect(card.querySelector('.play-garden-seed-pick')?.getAttribute('aria-label')).toContain('놀이가 키우는 꽃')
    })
  })

  it('빈 밭 표지판은 무엇을 뜻하는지 짧은 글이 있고, 조용한 빈 밭은 칸마다 흙 그림이 다르다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    expect(host.querySelector('.play-garden-sign .play-garden-sign-text')?.textContent).toBe(coins() >= CHEAPEST_SEED ? '살 수 있는 씨앗' : '금화를 모아요')
    const variants = [...host.querySelectorAll('.play-garden-plots > li[data-quiet] .play-garden-ground')].map(svg => svg.getAttribute('data-variant'))
    expect(variants.length).toBeGreaterThan(4)
    expect(new Set(variants).size).toBe(5)
    // 이웃한 조용한 밭끼리 같은 그림이 붙지 않는다
    variants.slice(1).forEach((variant, index) => expect(variant).not.toBe(variants[index]))
  })

  it('네 화단: 이번 주 기능별 놀이 수가 꽃 높이로, 가장 덜 한 기능은 「더 키울 화단」', async () => {
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    const beds = [...host.querySelectorAll('.play-garden-beds .play-garden-bed')]
    expect(beds.map(bed => bed.getAttribute('data-skill'))).toEqual(['listen', 'speak', 'read', 'write'])
    expect(beds.map(bed => bed.getAttribute('data-level'))).toEqual(['3', '0', '0', '0'])
    expect(beds[0].querySelector('svg.play-garden-plant')).not.toBeNull()
    expect(beds[1].getAttribute('data-weak')).toBe('true')
    expect(beds[1].getAttribute('aria-label')).toContain('이번 주 더 키울 화단')
    expect(beds[0].getAttribute('aria-label')).toContain('듣기 화단: 이번 주 40번')
  })
})
