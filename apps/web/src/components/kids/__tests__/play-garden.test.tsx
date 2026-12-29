// apps/web/src/components/kids/__tests__/play-garden.test.tsx
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayGarden } from '../PlayGarden'
import { CHEAPEST_SEED, gardenWeather, harvestCoins, HYBRIDS, plotNeighbors, seedOf, SEEDS, WEATHER, WEATHERS } from '@/lib/play-content/garden'
import { speakEnglish } from '@/lib/play-content/speak'
import { PlayRecallProvider } from '../PlayRecall'
import { HubWalletProvider } from '../HubWalletContext'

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
    expect(water.querySelector('.play-garden-water-label')?.textContent).toBe('Water')
    expect(water.getAttribute('aria-label')).toContain('Water plot 2')
    // 다 핀 밭은 물 대신 거두기 안내
    expect(plots[0].querySelector('.play-garden-water')).toBeNull()
    expect(plots[0].querySelector('.play-garden-band-note')?.textContent).toBe('Tap to pick')
  })

  it('거둘 때 영어 이름을 듣고 그림 3개 중 고른다 — 틀리면 그 그림만 흐려지고, 맞으면 거둔다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    const before = coins()
    const ripe = host.querySelector<HTMLButtonElement>('.play-garden-plots > li .play-garden-plot-art')!
    expect(ripe.getAttribute('aria-label')).toContain('Tap to hear its name and pick it')
    await act(async () => ripe.click())
    const check = host.querySelector('.play-garden-check')!
    expect(check.querySelector('.play-garden-check-listen')?.textContent).toBe('tulip')
    expect(document.activeElement).toBe(check.querySelector('.play-garden-check-listen'))
    const choices = [...check.querySelectorAll<HTMLButtonElement>('.play-garden-check-choices button')]
    expect(choices).toHaveLength(3)
    const wrong = choices.find(button => button.dataset.choice !== 'tulip')!
    // 보기 이름은 정답을 말하지 않는다(그림 번호만)
    expect(choices.map(button => button.getAttribute('aria-label'))).toEqual(['Pick flower picture 1', 'Pick flower picture 2', 'Pick flower picture 3'])
    await act(async () => wrong.click())
    expect(wrong.getAttribute('data-wrong')).toBe('true')
    expect(JSON.parse(localStorage.getItem(KEY)!).vase).toEqual([])
    expect(host.querySelector('.play-garden-check-note')?.textContent).toContain('Listen once more')
    const right = choices.find(button => button.dataset.choice === 'tulip')!
    await act(async () => right.click())
    expect(host.querySelector('.play-garden-check')).toBeNull()
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.vase).toEqual(['tulip'])
    expect(stored.vaseStars).toEqual([3])
    // 별 3 튤립: 씨앗값 10 을 모두 돌려받고 이득 3 은 earned 로 — 지갑이 13 오른다
    expect(stored.earned).toBe(harvestCoins('tulip', 3) - seedOf('tulip').price)
    expect(coins()).toBe(before + harvestCoins('tulip', 3))
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('That is more than the seeds cost')
  })

  it('나중에 거두기를 누르면 꽃은 밭에 그대로 남는다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-plot-art')!.click())
    const cancel = [...host.querySelectorAll<HTMLButtonElement>('.play-garden-check button')].find(button => button.textContent?.includes('Later'))!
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
      expect(card.querySelector('.play-garden-seed-meta')?.textContent).toBe(`${seed.daysPerStage * 3} ${seed.daysPerStage * 3 === 1 ? 'day' : 'days'}3 +${seed.gain}`)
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
      expect(plot.querySelector('.play-garden-plant-cue')?.textContent ?? null).toBe(affordable ? 'Plant' : null)
      // 누르는 곳(밭 그림 단추)과 이름은 그대로
      expect(plot.querySelector('.play-garden-plot-art')?.getAttribute('aria-label')).toContain('Empty plot')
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
    expect(host.querySelector('.play-garden-grow')?.textContent).toContain('More English days make 12 plots')
    // 남은 날 수는 말하지 않는다(재촉 없음)
    expect(host.querySelector('.play-garden-grow')?.textContent).not.toMatch(/\d+ more/)
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('made the garden bigger: 9 plots')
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
    expect(plots[2].querySelector('.play-garden-plot-art')?.getAttribute('aria-label')).toContain('Plot 3: orange tulip')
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
    const right = [...host.querySelectorAll<HTMLButtonElement>('.play-garden-check-choices button')].find(button => button.dataset.choice === 'orange-tulip')!
    await act(async () => right.click())
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.book).toEqual({ 'orange-tulip': 1 })
    expect(stored.vase).toEqual([])
    expect(coins()).toBe(before)
    expect(host.querySelector('.play-garden-book em')?.textContent).toBe(`1/${HYBRIDS.length}`)
    const cell = host.querySelector<HTMLButtonElement>('button.play-garden-book-cell')!
    expect(cell.getAttribute('aria-label')).toContain('Hear orange tulip')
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
    expect(tag.textContent).toContain('Read')
    expect(plot.querySelector('.play-garden-plot-art')?.getAttribute('aria-label')).toContain('Read play grows it')
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('so your sunflower grew a step')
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
    const wrong = choices.find(button => button.dataset.choice === wrongKind)!
    await act(async () => wrong.click())
    expect(wrong.getAttribute('data-wrong')).toBe('true')
    expect(JSON.parse(localStorage.getItem(KEY)!).weatherDay).toBeUndefined()
    expect(card.querySelector('.play-garden-weather-note')?.textContent).toContain('Listen once more')
    const right = choices.find(button => button.dataset.choice === weather)!
    await act(async () => right.click())
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.weatherDay).toBe(DAY)
    // 자라는 해바라기만 물을 받는다(다 핀 튤립은 그대로)
    expect(stored.plots[1].wateredDay).toBe(DAY)
    expect(stored.plots[0].wateredDay).toBeUndefined()
    expect(host.querySelector('.play-garden-weather-choices')).toBeNull()
    expect(host.querySelector('.play-garden-weather-done')).not.toBeNull()
    // 물은 받았지만 팻말 낱말에는 아직 답할 수 있다(간격 학습 기회를 날씨가 빼앗지 않는다)
    const band = host.querySelector('.play-garden-plots > li[data-plot="1"] .play-garden-water')!
    expect(band.hasAttribute('disabled')).toBe(false)
    expect(band.textContent).toBe('Sign')
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('watered your growing flowers')
  })

  it('씨앗 가게는 밭 위에 있고(패드 가로에서 밭 아래로 숨지 않게), 씨앗마다 키우는 기능이 보인다', async () => {
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    const shop = host.querySelector('.play-garden-shop')!
    const scene = host.querySelector('.play-garden-scene')!
    expect(shop.compareDocumentPosition(scene) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const cards = [...shop.querySelectorAll('.play-garden-seed-card')]
    cards.forEach((card, index) => {
      expect(card.querySelector('.play-garden-seed-skill')?.getAttribute('data-skill')).toBe(SEEDS[index].skill)
      expect(card.querySelector('.play-garden-seed-pick')?.getAttribute('aria-label')).toContain('play grows it')
    })
  })

  it('첫 화면은 밭: 날씨 고르기는 밭 아래, 가게 설명 문단 없이 머리 줄 한 줄(빈 밭 안내)', async () => {
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    const scene = host.querySelector('.play-garden-scene')!
    const weather = host.querySelector('.play-garden-weather')!
    expect(scene.compareDocumentPosition(weather) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(host.querySelector('.play-garden-shop-note')).toBeNull()
    const head = host.querySelector('.play-garden-shop-head')!
    expect(head.querySelector('.play-garden-field-hint')?.textContent).toBe('Pick seeds to plant')
    // 밭 앞에는 제목 · 상태 · 안내 · 가게만
    const before = [...host.querySelector('.play-garden')!.children].filter(node => node.compareDocumentPosition(scene) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(before.map(node => (node.tagName === 'H3' ? 'h3' : node.className.split(' ')[0]))).toEqual(['h3', 'play-garden-status', 'play-garden-hint', 'play-garden-shop'])
  })

  it('G8 씨앗 가게 서랍: 빈 밭이 있어도 처음엔 접혀 밭이 주인공 — 씨앗 없이 빈 밭을 누르면 열린다', async () => {
    localStorage.setItem(KEY, JSON.stringify({ plots: [], vase: [], paid: 0, refunded: 0, decor: [], seenPlots: 9 }))
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    const toggle = host.querySelector<HTMLButtonElement>('.play-garden-shop-toggle')!
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(host.querySelector('.play-garden-seeds')!.hasAttribute('hidden')).toBe(true)
    const empty = host.querySelector<HTMLButtonElement>('.play-garden-plot[data-empty] .play-garden-plot-art')!
    await act(async () => empty.click())
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(host.querySelector('.play-garden-seeds')!.hasAttribute('hidden')).toBe(false)
  })

  it('씨앗 가게 서랍: 밭이 다 차면 접힌다 — 눌러서 열고 닫는다', async () => {
    const full = { seed: 'daisy', plantedAt: 9, signDays: [] }
    localStorage.setItem(KEY, JSON.stringify({ plots: Array.from({ length: 9 }, () => full), vase: [], paid: 54, refunded: 0, decor: [], seenPlots: 9 }))
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    const toggle = host.querySelector<HTMLButtonElement>('.play-garden-shop-toggle')!
    const seeds = host.querySelector('.play-garden-seeds')!
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.getAttribute('aria-controls')).toBe(seeds.id)
    expect(seeds.hasAttribute('hidden')).toBe(true)
    expect(host.querySelector('.play-garden-field-hint')).toBeNull()
    await act(async () => toggle.click())
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(seeds.hasAttribute('hidden')).toBe(false)
    await act(async () => toggle.click())
    expect(seeds.hasAttribute('hidden')).toBe(true)
  })

  it('아직 꽂지 않은 밭끼리 팻말 낱말이 겹치지 않는다(낱말이 넉넉하면)', async () => {
    const mine: PlayGrowth = { ...growth, learnedWords: ['bag', 'bed', 'box'], knownWords: ['bed', 'box'] }
    // 셋 다 꽂지 않은 자라는 밭 — 옛 방식은 같은 낱말을 두 밭에 냈다
    localStorage.setItem(KEY, JSON.stringify({
      plots: [{ seed: 'daisy', plantedAt: 9, signDays: [] }, { seed: 'tulip', plantedAt: 8, signDays: [] }, { seed: 'rose', plantedAt: 7, signDays: [] }, null, null, null],
      vase: [], paid: 30, refunded: 0, decor: [], seenPlots: 9,
    }))
    await act(async () => root.render(<PlayGarden growth={mine} childId="kid-g" day={DAY} />))
    const signs = [...host.querySelectorAll('.play-garden-plots .play-garden-word-sign-board')].map(node => node.textContent)
    expect(signs).toHaveLength(3)
    expect(new Set(signs).size).toBe(3)
  })

  it('빈 밭 표지판은 무엇을 뜻하는지 짧은 글이 있고, 조용한 빈 밭은 칸마다 흙 그림이 다르다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={DAY} />))
    expect(host.querySelector('.play-garden-sign .play-garden-sign-text')?.textContent).toBe(coins() >= CHEAPEST_SEED ? 'Seeds to buy' : 'Earn coins')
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
    expect(beds[1].getAttribute('aria-label')).toContain('Grow this one this week')
    expect(beds[0].getAttribute('aria-label')).toContain('Listen bed: 40 this week')
  })
})

describe('낱말 팻말 물주기', () => {
  /** 이 아이가 기억한 낱말(그림이 있는 낱말) — bag 은 지금 흐려진 낱말(다시 만날 낱말) */
  const words: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: { total: 41, today: 1, week: 41 } }, learnedWords: ['bag', 'bed', 'box'], knownWords: ['bed', 'box'] }
  /** 2번 밭: 팻말 bag 이 꽂힌 자라는 해바라기(팻말 규칙 밭) */
  function signGarden(extra: Record<string, unknown> = {}) {
    localStorage.setItem(KEY, JSON.stringify({
      plots: [{ seed: 'tulip', plantedAt: 0, quality: 2 }, { seed: 'sunflower', plantedAt: 9, sign: 'bag', signDays: [], ...extra }, null, null, null, null],
      vase: [], paid: 24, refunded: 0, decor: [], seenPlots: 9,
    }))
  }
  const submit = vi.fn(async () => ({ correct: true }))
  afterEach(() => { submit.mockClear() })
  const render = (g: PlayGrowth) => root.render(<PlayRecallProvider childId="kid-g" submit={submit}><PlayGarden growth={g} childId="kid-g" day={DAY} /></PlayRecallProvider>)
  const plot1 = () => host.querySelector('.play-garden-plots > li[data-plot="1"]')!
  const waterBtn = () => plot1().querySelector<HTMLButtonElement>('.play-garden-water')!
  const choiceBy = (id: string) => [...host.querySelectorAll<HTMLButtonElement>('.play-garden-signquiz .play-garden-check-choices button')].find(button => button.dataset.choice === id)!

  it('밭에 팻말 낱말이 꽂혀 있고, 물 주기를 누르면 그 낱말을 듣고 그림 3개 중 고른다', async () => {
    signGarden()
    await act(async () => render(words))
    expect(plot1().querySelector('.play-garden-word-sign-board')?.textContent).toBe('bag')
    expect(plot1().querySelectorAll('.play-garden-word-sign-days i')).toHaveLength(2)
    expect(plot1().querySelector('.play-garden-plot-art')?.getAttribute('aria-label')).toContain('sign word bag, right on 0 of 2 days')
    await act(async () => waterBtn().click())
    const quiz = host.querySelector('.play-garden-signquiz')!
    expect(speakEnglish).toHaveBeenLastCalledWith('bag')
    expect(document.activeElement).toBe(quiz.querySelector('.play-garden-check-listen'))
    const choices = [...quiz.querySelectorAll<HTMLButtonElement>('.play-garden-check-choices button')]
    expect(choices).toHaveLength(3)
    expect(choices.map(button => button.dataset.choice).sort()).toEqual(['bag', 'bed', 'box'])
    // 고르기 전 보기 이름은 그림 번호만(정답 낱말·한국어 뜻을 말하지 않는다)
    expect(choices.map(button => button.getAttribute('aria-label'))).toEqual(['Pick picture 1', 'Pick picture 2', 'Pick picture 3'])
    // 그림은 검토된 낱말 그림(KidsFigure)
    expect(quiz.querySelector('.kids-word-art')).not.toBeNull()
  })

  it('맞히면 물이 흙에 스며들고 그날이 밭에 적힌다 — 첫 응답은 다시 떠올리기 증거로 한 번만', async () => {
    signGarden()
    await act(async () => render(words))
    await act(async () => waterBtn().click())
    await act(async () => choiceBy('bag').click())
    await act(async () => {})
    expect(host.querySelector('.play-garden-signquiz')).toBeNull()
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plots[1]).toMatchObject({ sign: 'bag', signDays: ['2026-12-12'], wateredDay: DAY, signTry: DAY, quality: 1 })
    expect(plot1().querySelector('.play-garden-plot-art')?.getAttribute('data-soak')).toBe('true')
    expect(plot1().querySelector('.play-garden-soak')).not.toBeNull()
    expect(plot1().querySelector('.play-garden-word-sign')?.getAttribute('data-today')).toBe('true')
    expect(plot1().querySelectorAll('.play-garden-word-sign-days i[data-on]')).toHaveLength(1)
    expect(submit).toHaveBeenCalledTimes(1)
    expect(submit).toHaveBeenCalledWith('kid-g', 'bag', 'bag', expect.arrayContaining(['bag', 'bag']))
    const hint = host.querySelector('.play-garden-hint')!
    expect(hint.textContent).toContain('bag — yes! The water soaked in.')
    expect(hint.textContent).toContain('Get it right on another day')
    expect(hint.querySelector('.play-garden-recorded')?.textContent).toBe('Saved')
    // 오늘은 더 답하지 않는다(첫 응답만)
    expect(waterBtn().hasAttribute('disabled')).toBe(true)
    expect(waterBtn().textContent).toBe('Wet')
  })

  it('다른 날 두 번째로 맞히면 별 3 자리가 열린다(같은 날 두 번은 하루)', async () => {
    signGarden({ signDays: ['2026-12-11'], quality: 1 })
    await act(async () => render(words))
    await act(async () => waterBtn().click())
    await act(async () => choiceBy('bag').click())
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plots[1].signDays).toEqual(['2026-12-11', '2026-12-12'])
    // 해바라기는 물 품질 4 가 필요 — 품질 2 라 별 2, 별 3 자리만 열렸다
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('The 3rd star is open')
    expect(plot1().querySelectorAll('.play-garden-word-sign-days i[data-on]')).toHaveLength(2)
  })

  it('틀려도 물은 주고(벌칙 없음) 정답 그림을 보여 준다 — 다시 골라도 더 보내거나 적지 않는다', async () => {
    signGarden()
    await act(async () => render(words))
    await act(async () => waterBtn().click())
    await act(async () => choiceBy('bed').click())
    await act(async () => {})
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plots[1]).toMatchObject({ wateredDay: DAY, signTry: DAY, signDays: [] })
    expect(stored.plots[1].quality).toBeUndefined()
    expect(stored.paid).toBe(24)
    expect(submit).toHaveBeenCalledWith('kid-g', 'bag', 'bed', expect.arrayContaining(['bag', 'bed']))
    const quiz = host.querySelector('.play-garden-signquiz')!
    expect(quiz.querySelector('button[data-wrong]')?.getAttribute('aria-label')).toContain('your pick')
    expect(quiz.querySelector('button[data-answer]')?.getAttribute('aria-label')).toContain('the sign word')
    expect(quiz.querySelector('.play-garden-check-note')?.textContent).toContain('The sign word was bag')
    expect(speakEnglish).toHaveBeenLastCalledWith('bag')
    // 정답을 다시 눌러도 첫 응답이 남는다
    await act(async () => quiz.querySelector<HTMLButtonElement>('button[data-answer]')!.click())
    expect(JSON.parse(localStorage.getItem(KEY)!).plots[1].signDays).toEqual([])
    expect(submit).toHaveBeenCalledTimes(1)
    const done = [...quiz.querySelectorAll<HTMLButtonElement>('.play-garden-cancel')].find(button => button.textContent?.includes('OK'))!
    await act(async () => done.click())
    expect(host.querySelector('.play-garden-signquiz')).toBeNull()
    expect(host.querySelector('.play-garden-hint')?.textContent).toContain('Watered! The sign word was bag')
  })

  it('낱말 목록이 없으면 꽃의 영어 이름으로 묻고, 서버 증거로는 보내지 않는다', async () => {
    localStorage.setItem(KEY, JSON.stringify({
      plots: [null, { seed: 'sunflower', plantedAt: 9, signDays: [] }, null, null, null, null], vase: [], paid: 14, refunded: 0, decor: [], seenPlots: 9,
    }))
    await act(async () => render(growth))
    expect(plot1().querySelector('.play-garden-word-sign')).toBeNull()
    await act(async () => waterBtn().click())
    expect(speakEnglish).toHaveBeenLastCalledWith('sunflower')
    await act(async () => choiceBy('sunflower').click())
    await act(async () => {})
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plots[1]).toMatchObject({ signDays: ['2026-12-12'] })
    expect(stored.plots[1].sign).toBeUndefined()
    expect(submit).not.toHaveBeenCalled()
    expect(host.querySelector('.play-garden-recorded')).toBeNull()
  })

  it('심을 때 내 낱말 팻말을 꽂는다(다시 만날 낱말 먼저)', async () => {
    await act(async () => render({ ...words, playDays: 2 }))
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-seed-card[data-skill="listen"] .play-garden-seed-pick')!.click())
    await act(async () => host.querySelector<HTMLButtonElement>('.play-garden-plots > li[data-plot="0"] .play-garden-plot-art')!.click())
    expect(JSON.parse(localStorage.getItem(KEY)!).plots[0]).toEqual({ seed: 'daisy', plantedAt: 2, sign: 'bag', signDays: [] })
  })

  it('입구가 없으면(체험) 놀이는 그대로 하고 기록 문구를 보이지 않는다', async () => {
    signGarden()
    await act(async () => root.render(<PlayGarden growth={words} childId="kid-g" day={DAY} />))
    await act(async () => waterBtn().click())
    await act(async () => choiceBy('bag').click())
    expect(JSON.parse(localStorage.getItem(KEY)!).plots[1].signDays).toEqual(['2026-12-12'])
    expect(host.querySelector('.play-garden-recorded')).toBeNull()
  })
})

describe('물뿌리개 끌기(G9)', () => {
  const words: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: { total: 41, today: 1, week: 41 } }, learnedWords: ['bag', 'bed', 'box'], knownWords: ['bed', 'box'] }
  const submit = vi.fn(async () => ({ correct: true }))
  afterEach(() => { submit.mockClear() })
  /** 1번 밭: 팻말 bag 해바라기 · 2번 밭: 팻말 bed 데이지 — 둘 다 자라는 중(목마른 밭) · 0번 밭: 다 핀 튤립 */
  function twoThirsty() {
    localStorage.setItem(KEY, JSON.stringify({
      plots: [{ seed: 'tulip', plantedAt: 0, quality: 2 }, { seed: 'sunflower', plantedAt: 9, sign: 'bag', signDays: [] }, { seed: 'daisy', plantedAt: 9, sign: 'bed', signDays: [] }, null, null, null],
      vase: [], paid: 30, refunded: 0, decor: [], seenPlots: 9,
    }))
  }
  const render = () => root.render(<PlayRecallProvider childId="kid-g" submit={submit}><PlayGarden growth={words} childId="kid-g" day={DAY} /></PlayRecallProvider>)
  const plotLi = (index: number) => host.querySelector<HTMLLIElement>(`.play-garden-plots > li[data-plot="${index}"]`)!
  const can = () => host.querySelector<HTMLButtonElement>('.play-garden-can-tool')!
  const quizWord = () => host.querySelector('.play-garden-signquiz .play-garden-check-listen')?.textContent ?? null
  const choiceBy = (id: string) => [...host.querySelectorAll<HTMLButtonElement>('.play-garden-signquiz .play-garden-check-choices button')].find(button => button.dataset.choice === id)!
  /** 밭 칸 자리(happy-dom 은 배치를 하지 않는다): n번 밭 = 가로 100px 간격, 세로 200~350 */
  function layPlots() {
    host.querySelectorAll<HTMLLIElement>('.play-garden-plots > li').forEach(li => {
      const n = Number(li.dataset.plot)
      li.getBoundingClientRect = () => ({ left: n * 100, right: n * 100 + 90, top: 200, bottom: 350, width: 90, height: 150, x: n * 100, y: 200, toJSON: () => ({}) }) as DOMRect
    })
  }
  const pointer = (type: string, x: number, y: number) => act(async () => { can().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, isPrimary: true, button: 0, clientX: x, clientY: y })) })
  const center = (index: number): [number, number] => [index * 100 + 45, 270]

  it('물뿌리개는 밭 위 머리 줄에 있고, 물 줄 밭 수를 알려 준다 — 밭마다 「물 주기」 단추도 그대로', async () => {
    twoThirsty()
    await act(async () => render())
    expect(can().closest('.play-garden-shop-head')).not.toBeNull()
    expect(can().getAttribute('aria-label')).toContain('2 thirsty plots')
    expect(can().getAttribute('aria-label')).toContain('Drag it over a plot')
    expect(can().querySelector('.play-garden-can-count')?.textContent).toBe('2')
    expect(can().querySelector('svg.play-garden-can')).not.toBeNull()
    expect(plotLi(1).querySelector('.play-garden-water')?.textContent).toBe('Water')
    expect(plotLi(2).querySelector('.play-garden-water')?.textContent).toBe('Water')
  })

  it('끌면서 지나간 밭마다 차례 번호가 붙고, 놓으면 첫 밭에서 기울며 물 → 지나간 차례대로 팻말 듣기가 이어진다', async () => {
    twoThirsty()
    await act(async () => render())
    layPlots()
    await pointer('pointerdown', 5, 5)
    // 2번 밭을 먼저, 1번 밭을 나중에 지나간다(차례 = 지나간 순서)
    await pointer('pointermove', ...center(2))
    expect(can().getAttribute('data-dragging')).toBe('true')
    expect(can().getAttribute('data-over')).toBe('true')
    expect(can().style.transform).toBe(`translate(${center(2)[0] - 5}px, ${center(2)[1] - 5}px)`)
    expect(plotLi(2).getAttribute('data-can-over')).toBe('true')
    await pointer('pointermove', ...center(1))
    expect(plotLi(2).getAttribute('data-can-step')).toBe('1')
    expect(plotLi(1).getAttribute('data-can-step')).toBe('2')
    expect(plotLi(1).querySelector('.play-garden-can-step')?.textContent).toBe('2')
    // 다 핀 밭(0번) 위를 지나도 차례에 들지 않는다
    await pointer('pointermove', ...center(0))
    expect(plotLi(0).hasAttribute('data-can-step')).toBe(false)
    expect(can().hasAttribute('data-over')).toBe(false)
    await pointer('pointerup', ...center(0))
    expect(can().hasAttribute('data-dragging')).toBe(false)
    expect(host.querySelector('[data-can-step]')).toBeNull()
    // 첫 밭(2번): 기울며 물 + 팻말 bed 듣기
    expect(plotLi(2).querySelector('.play-garden-pour svg.play-garden-can')).not.toBeNull()
    expect(quizWord()).toBe('bed')
    expect(speakEnglish).toHaveBeenLastCalledWith('bed')
    await act(async () => choiceBy('bed').click())
    await act(async () => {})
    // 맞히면 2번 밭은 스며들고, 바로 다음 차례(1번 밭)로 이어진다
    expect(plotLi(2).querySelector('.play-garden-plot-art')?.getAttribute('data-soak')).toBe('true')
    expect(plotLi(1).querySelector('.play-garden-pour')).not.toBeNull()
    expect(quizWord()).toBe('bag')
    expect(speakEnglish).toHaveBeenLastCalledWith('bag')
    await act(async () => choiceBy('bag').click())
    await act(async () => {})
    expect(host.querySelector('.play-garden-signquiz')).toBeNull()
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plots[2]).toMatchObject({ signDays: ['2026-12-12'], wateredDay: DAY, signTry: DAY })
    expect(stored.plots[1]).toMatchObject({ signDays: ['2026-12-12'], wateredDay: DAY, signTry: DAY })
    // 밭마다 첫 응답 하나씩만 증거로
    expect(submit).toHaveBeenCalledTimes(2)
    expect(can().hasAttribute('disabled')).toBe(true)
    expect(can().getAttribute('aria-label')).toContain('all watered today')
  })

  it('밭 하나에 놓으면 그 밭만 — 밭 밖에 놓고 지나간 밭도 없으면 아무 일도 없다', async () => {
    twoThirsty()
    await act(async () => render())
    layPlots()
    const before = localStorage.getItem(KEY)
    await pointer('pointerdown', 5, 5)
    await pointer('pointermove', 40, 600)
    await pointer('pointerup', 40, 600)
    expect(host.querySelector('.play-garden-signquiz')).toBeNull()
    expect(host.querySelector('.play-garden-pour')).toBeNull()
    expect(localStorage.getItem(KEY)).toBe(before)
    await pointer('pointerdown', 5, 5)
    await pointer('pointermove', ...center(1))
    await pointer('pointerup', ...center(1))
    expect(quizWord()).toBe('bag')
    await act(async () => choiceBy('bag').click())
    expect(host.querySelector('.play-garden-signquiz')).toBeNull()
    expect(JSON.parse(localStorage.getItem(KEY)!).plots[2].signTry).toBeUndefined()
  })

  it('키보드 대안: 물뿌리개를 누르면 물 줄 밭을 화면 차례로 — 틀려도 「알겠어요」로 다음 밭, 「나중에 주기」는 차례를 멈춘다', async () => {
    twoThirsty()
    await act(async () => render())
    await act(async () => can().click())
    expect(quizWord()).toBe('bag')
    expect(document.activeElement).toBe(host.querySelector('.play-garden-signquiz .play-garden-check-listen'))
    // 틀린 첫 응답(벌칙 없음 — 물은 준다)
    await act(async () => choiceBy('box').click())
    await act(async () => {})
    const done = [...host.querySelectorAll<HTMLButtonElement>('.play-garden-signquiz .play-garden-cancel')].find(button => button.textContent?.includes('OK'))!
    await act(async () => done.click())
    expect(quizWord()).toBe('bed')
    const later = [...host.querySelectorAll<HTMLButtonElement>('.play-garden-signquiz .play-garden-cancel')].find(button => button.textContent?.includes('Later'))!
    await act(async () => later.click())
    expect(host.querySelector('.play-garden-signquiz')).toBeNull()
    const stored = JSON.parse(localStorage.getItem(KEY)!)
    expect(stored.plots[1]).toMatchObject({ wateredDay: DAY, signTry: DAY, signDays: [] })
    expect(stored.plots[2].signTry).toBeUndefined()
    // 남은 밭은 밭 띠의 「물 주기」 단추로도 그대로 연다
    await act(async () => plotLi(2).querySelector<HTMLButtonElement>('.play-garden-water')!.click())
    expect(quizWord()).toBe('bed')
  })
})

describe('살아 있는 정원 손님(G10)', () => {
  const dayOf = (weather: string) => Array.from({ length: 90 }, (_, i) => DAY + i).find(day => gardenWeather(day) === weather)!
  const played: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: { total: 41, today: 1, week: 41 } } }
  const visitors = () => [...host.querySelectorAll<HTMLButtonElement>('.play-garden-visitor')]

  it('맑은 날: 별 3 핀 꽃에 나비 둘, 오늘 영어로 놀았으면 벌도 — 핀 꽃 밭에만 온다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={played} childId="kid-g" day={dayOf('sunny')} />))
    expect(visitors().map(button => button.dataset.kind)).toEqual(['butterfly', 'butterfly', 'bee'])
    for (const button of visitors()) expect(button.closest('li')?.getAttribute('data-plot')).toBe('0')
    expect(visitors()[2].getAttribute('aria-label')).toContain('because you played in English today')
    expect(visitors()[0].getAttribute('aria-label')).toContain('came to see your 3-star flowers')
    expect(visitors()[0].querySelector('svg.play-garden-visitor-art .play-garden-wing')).not.toBeNull()
  })

  it('손님 단추는 밭 아래 띠의 손님 줄에만 앉는다 — 핀 꽃(거두기 단추) 위를 덮지 않는다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={played} childId="kid-g" day={dayOf('sunny')} />))
    const plot = host.querySelector<HTMLLIElement>('li[data-plot="0"]')!
    const art = plot.querySelector<HTMLButtonElement>('.play-garden-plot-art')!
    const band = plot.querySelector<HTMLDivElement>('.play-garden-band')!
    expect(visitors()).toHaveLength(3)
    for (const button of visitors()) {
      // 거두기 단추와 겹치지 않는 형제 영역(띠) 안 — 거두기 단추 안이나 밭 칸 전체를 덮는 층이 아니다
      expect(button.closest('.play-garden-band')).toBe(band)
      expect(art.contains(button)).toBe(false)
      expect(button.closest('.play-garden-visitors')?.parentElement).toBe(band)
      // 띠는 거두기 단추 뒤에 오는 별도 칸(그림 위 절대 배치 층이 아니다)
      expect(art.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    expect([...plot.children].some(child => child.classList.contains('play-garden-visitors'))).toBe(false)
    // 핀 꽃 거두기 단추는 그대로 누를 수 있다
    expect(art.getAttribute('aria-label')).toContain('pick it')
  })

  it('손님 CSS: 단추 상자는 띠 안에 흐름 배치, 움직임은 눌림을 받지 않는 그림에만 — 움직임 줄이기는 제자리 페이드', () => {
    const css = readFileSync(join(__dirname, '..', 'play-garden.css'), 'utf8').replace(/\r\n/g, '\n')
    const rule = (selector: string) => {
      const at = css.indexOf(`${selector} {`)
      expect(at, selector).toBeGreaterThanOrEqual(0)
      return css.slice(at, css.indexOf('}', at))
    }
    const visitor = rule('.play-garden .play-garden-visitor')
    expect(visitor).not.toMatch(/position:\s*absolute/)
    expect(visitor).not.toMatch(/animation/)
    expect(visitor).toMatch(/width:\s*44px/)
    expect(visitor).toMatch(/height:\s*44px/)
    expect(rule('.play-garden-visitors')).not.toMatch(/position:\s*absolute/)
    const art = rule('.play-garden-visitor-art')
    expect(art).toMatch(/pointer-events:\s*none/)
    expect(art).toMatch(/animation:\s*play-garden-flutter/)
    expect(css).not.toMatch(/\.play-garden-visitor\[data-slot='\d'\]\s*\{\s*(left|right|top)/)
    expect(css).toMatch(/\.kids-root \.play-garden \.play-garden-visitor:focus-visible \{ outline: 3px/)
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\.play-garden-visitor-art[^{]*\{ animation: play-garden-soft/)
  })

  it('오늘 놀지 않은 날은 벌이 오지 않는다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" day={dayOf('sunny')} />))
    expect(visitors().map(button => button.dataset.kind)).toEqual(['butterfly', 'butterfly'])
  })

  it('누르면 영어 이름을 들려주고 말풍선이 뜬다 — 저장·금화는 그대로', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={played} childId="kid-g" day={dayOf('sunny')} />))
    const before = localStorage.getItem(KEY)
    const wallet = coins()
    const bee = visitors().find(button => button.dataset.kind === 'bee')!
    await act(async () => bee.click())
    expect(speakEnglish).toHaveBeenLastCalledWith('bee')
    expect(bee.querySelector('.play-garden-visitor-word')?.textContent).toBe('bee')
    expect(localStorage.getItem(KEY)).toBe(before)
    expect(coins()).toBe(wallet)
  })

  it('눈 오는 날은 숨고, 비 오는 날은 무당벌레 하나, 핀 꽃이 없으면 아무도 없다', async () => {
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={played} childId="kid-g" day={dayOf('snowy')} />))
    expect(visitors()).toHaveLength(0)
    await act(async () => root.unmount()); root = createRoot(host)
    seedGarden()
    await act(async () => root.render(<PlayGarden growth={played} childId="kid-g" day={dayOf('rainy')} />))
    expect(visitors().map(button => button.dataset.kind)).toEqual(['ladybug'])
    await act(async () => root.unmount()); root = createRoot(host)
    localStorage.setItem(KEY, JSON.stringify({ plots: [null, { seed: 'sunflower', plantedAt: 9 }, null, null, null, null], vase: [], paid: 14, refunded: 0, decor: [] }))
    await act(async () => root.render(<PlayGarden growth={played} childId="kid-g" day={dayOf('sunny')} />))
    expect(visitors()).toHaveLength(0)
  })
})

describe('성장 허브 안의 정원', () => {
  it('허브 머리 지갑이 보이면 제목 옆 잔액 칩은 없고, 씨앗값은 그대로 · 허브 밖이면 잔액 칩이 있다', async () => {
    seedGarden()
    await act(async () => root.render(<HubWalletProvider shown><PlayGarden growth={growth} childId="kid-g" /></HubWalletProvider>))
    expect(host.querySelector('.play-garden-coins')).toBeNull()
    expect(host.querySelector('[data-wallet-chip]')).toBeNull()
    expect(host.querySelector('#play-garden-title')?.textContent).toBe('My garden')
    expect(host.querySelector('.play-garden-price')).toBeTruthy()
    await act(async () => root.render(<PlayGarden growth={growth} childId="kid-g" />))
    expect(host.querySelector('.play-garden-coins[data-wallet-chip]')).toBeTruthy()
    expect(Number.isFinite(coins())).toBe(true)
  })
})
