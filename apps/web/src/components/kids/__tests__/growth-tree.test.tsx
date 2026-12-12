// apps/web/src/components/kids/__tests__/growth-tree.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { canDoLines, PlayGrowthTree } from '../PlayGrowthTree'
import type { PlayGrowth } from '@/lib/play-content/growth'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const growth = (over: Partial<PlayGrowth> = {}): PlayGrowth => ({
  skills: { listen: { total: 20, today: 3, week: 8 }, speak: { total: 5, today: 0, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } },
  words: { known: 18, met: 40, next: 30, previous: 10 }, listening: { week: 70, lastWeek: 55 }, daysThisWeek: 3, ...over,
})

describe('나의 영어 나무', () => {
  it('shows the four skills with today growth only where the child practised today', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} />))
    const branches = [...host.querySelectorAll('.play-growth-branch')]
    expect(branches.map(b => b.getAttribute('data-skill'))).toEqual(['listen', 'speak', 'read', 'write'])
    expect(branches[0].getAttribute('aria-label')).toBe('듣기 2단계 새싹: 모두 20번, 오늘 3번 들었어요')
    expect(branches[0].querySelector('.play-growth-stage')?.textContent).toBe('2단계 · 새싹 · 다음까지 20')
    expect(branches[1].querySelector('.play-growth-today')).toBeNull()
    const bar = host.querySelector('.play-growth-bar[role=progressbar]')!
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax')]).toEqual(['18', '30'])
    expect(host.textContent).toContain('이번 주 70%')
    expect(host.querySelectorAll('.play-growth-days span[data-on]')).toHaveLength(3)
  })
  it('waters the tree only with today’s real practice', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} />))
    const water = host.querySelector<HTMLButtonElement>('.play-tree-water')!
    expect(water.disabled).toBe(false)
    await act(async () => water.click())
    expect(water.textContent).toContain('물 줬어요')
    expect(host.querySelector('.play-tree-live')?.getAttribute('data-watered')).toBe('true')
    const reward = host.querySelector('.play-tree-reward')!
    expect(reward.querySelector('b')?.textContent).toBe('물 3개 · 나무가 쑥쑥!')
    expect([...reward.querySelectorAll('li')].map(li => li.textContent)).toEqual(['듣기 +3'])
    expect(reward.textContent).toContain('기억한 낱말 열매 18개')
  })
  it('earns a different care item from each kind of play, counted only from real records', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} childId="kid-items" />))
    const items = [...host.querySelectorAll<HTMLButtonElement>('.play-tree-item')]
    expect(items.map(item => [item.dataset.item, item.textContent, item.disabled])).toEqual([['water', '물 3', false], ['sun', '햇빛 0', true], ['feed', '영양제 1', false]])
    await act(async () => items[2].click())
    expect(items[2].textContent).toBe('영양제 줬어요!')
    expect(localStorage.getItem('everyen-play-tree-feed:kid-items')).toBe('12')
    expect(host.querySelector('.play-tree-live')?.getAttribute('data-item')).toBe('feed')
  })
  it('checks today missions only from real plays today and puts the dragon in the scene', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} childId="kid-mission" />))
    const missions = [...host.querySelectorAll<HTMLLIElement>('.play-tree-missions li')]
    expect(missions.map(li => [li.dataset.item, li.dataset.done !== undefined])).toEqual([['water', true], ['sun', false], ['feed', true]])
    expect(host.querySelector('.play-tree-missions > b')?.textContent).toBe('오늘의 미션 2/3')
    expect(host.querySelector('.play-tree-stage-box .play-dragon-pet')).not.toBeNull()
  })
  it('lets the child pick a companion that grew from real plays and dress it with unlocked wearables only', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 25, met: 40, next: 30, previous: 10 } })} childId="kid-friends" />))
    const pet = () => host.querySelector<HTMLElement>('.play-tree-stage-box .play-companion-pet')
    expect(pet()?.dataset.companion).toBe('dragon')
    const lumi = host.querySelector<HTMLButtonElement>('.play-companion-list li[data-companion="lumi"] button')!
    expect(lumi.disabled).toBe(false)
    await act(async () => lumi.click())
    expect(pet()?.dataset.companion).toBe('lumi')
    expect(pet()?.dataset.stage).toBe('2')
    expect(localStorage.getItem('everyen-play-companion:kid-friends')).toBe('lumi')
    const decor = [...host.querySelectorAll<HTMLButtonElement>('.play-decor-list button')]
    const open = decor.filter(button => !button.disabled)
    expect(open).toHaveLength(1)
    expect(host.querySelector('.play-decor-list')?.textContent).not.toContain('별 등불')
    await act(async () => open[0].click())
    expect(host.querySelectorAll('.play-companion-decor i')).toHaveLength(0)
    expect(host.querySelector('.play-companion-wear')?.getAttribute('data-wear')).toBe('side')
    expect(host.querySelector('.play-companion-say')?.textContent).toBe('낱말 카드 넣고 출발!')
    expect(localStorage.getItem('everyen-play-decor:kid-friends')).toBe('["abc-bag"]')
  })
  it('plays the evolution scene once when a companion has grown since last seen, and can be skipped', async () => {
    localStorage.setItem('everyen-play-companion:kid-evo', 'lumi')
    localStorage.setItem('everyen-play-lumi:kid-evo', '1')
    await act(async () => root.render(<PlayGrowthTree growth={growth()} childId="kid-evo" />))
    const scene = host.querySelector('.play-evolve')
    expect(scene?.querySelector('.play-evolve-card b')?.textContent).toBe('아기 루미')
    expect(localStorage.getItem('everyen-play-lumi:kid-evo')).toBe('2')
    await act(async () => host.querySelector<HTMLButtonElement>('.play-evolve-skip')!.click())
    expect(host.querySelector('.play-evolve')).toBeNull()
  })
  it('hides the listening rate when it was not measured', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth({ listening: { week: null, lastWeek: null } })} />))
    expect(host.querySelector('.play-growth-listen')).toBeNull()
  })
  it('builds can-do lines only from real counts, never level labels', () => {
    expect(canDoLines(growth())).toEqual(['영어 낱말 18개를 기억하고 있어요', '이번 주에는 처음 듣고 바로 맞힌 게 지난주보다 많아요', '영어 그림책과 문장을 12번 읽었어요'])
    expect(canDoLines(growth({ words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: 40, lastWeek: 60 }, skills: { listen: { total: 0, today: 0, week: 0 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } } }))).toEqual([])
  })
})
