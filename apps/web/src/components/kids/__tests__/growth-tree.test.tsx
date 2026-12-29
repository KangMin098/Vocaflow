// apps/web/src/components/kids/__tests__/growth-tree.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canDoLines, GrowthTabs, hubAlertCounts, nextPlaySkill, PlayGrowthTree, useCountTo } from '../PlayGrowthTree'
import { seoulDay, type PlayGrowth } from '@/lib/play-content/growth'
import { enqueue, finish, resetCelebrations } from '@/lib/play-content/celebrate-queue'
import { calendarDay, cleanSeasonStarts, cleanWeekLog, mondayOf, nextSeasonStarts, nextWeekLog, pendingSeasonRewards, SEASON_EVENTS, seasonView } from '@/lib/play-content/seasons'
import { EMPTY_GARDEN, plant } from '@/lib/play-content/garden'
import { dayNumber } from '@/lib/play-content/pet-care'

let host: HTMLDivElement, root: Root
/** 아이 눈에 보이는 글(화면 읽기 전용 .kids-sr 제외) · 화면 읽기가 듣는 글(aria-hidden 제외) */
const shown = (el: Element | null | undefined) => { const copy = el?.cloneNode(true) as Element | undefined; copy?.querySelectorAll('.kids-sr').forEach(node => node.remove()); return copy?.textContent ?? '' }
const spoken = (el: Element | null | undefined) => { const copy = el?.cloneNode(true) as Element | undefined; copy?.querySelectorAll('[aria-hidden="true"]').forEach(node => node.remove()); return copy?.textContent ?? '' }
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const growth = (over: Partial<PlayGrowth> = {}): PlayGrowth => ({
  skills: { listen: { total: 20, today: 3, week: 8 }, speak: { total: 5, today: 0, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } },
  words: { known: 18, met: 40, next: 30, previous: 10 }, listening: { week: 70, lastWeek: 55 }, daysThisWeek: 3, ...over,
})

describe('나의 영어 나무', () => {
  it('first week: no branch measured → shows met words big, stair 1 as 씨앗 and 2+ unmeasured as 아직 재지 않음', async () => {
    const none = { stair: 1 as const, ready: false, measured: false, independentCount: 0, nextNeed: { count: 10, rate: null } }
    const stairs = { listen: none, read: { ...none, stair: 2 as const }, speak: { ...none, ready: true, nextNeed: null }, write: { ...none, ready: true, nextNeed: null } }
    await act(async () => root.render(<PlayGrowthTree growth={growth({ stairs, playDays: 1 })} />))
    expect(spoken(host.querySelector('.play-growth-firstday'))).toMatch(/^Words met today \d+$/)
    const branches = [...host.querySelectorAll('.play-growth-branch')]
    expect(branches[0].querySelector('.play-growth-stage')?.textContent).toContain('Step 1 · Seed')
    expect(branches[0].querySelector('.play-growth-stage')?.textContent).not.toContain('Not yet')
    expect(branches[2].querySelector('.play-growth-stage')?.textContent).toContain('Not yet')
  })
  it('shows 스스로 count, practice, stair or 준비, and 아직 재지 않음 when motto stairs exist', async () => {
    const stairs = {
      listen: { stair: 2 as const, ready: false, measured: true, independentCount: 12, nextNeed: { count: 4, rate: 80 } },
      speak: { stair: 1 as const, ready: true, measured: false, independentCount: 0, nextNeed: null },
      read: { stair: 1 as const, ready: false, measured: false, independentCount: 0, nextNeed: { count: 10, rate: null } },
      write: { stair: 3 as const, ready: false, measured: true, independentCount: 3, nextNeed: { count: 0, rate: 60 } },
    }
    await act(async () => root.render(<PlayGrowthTree growth={growth({ stairs })} />))
    const branches = [...host.querySelectorAll('.play-growth-branch')]
    expect(branches[0].querySelector('.play-growth-self')?.textContent).toBe('12')
    expect(branches[0].querySelector('.play-growth-practice')?.textContent).toBe('Practice 20')
    expect(branches[0].getAttribute('aria-label')).toBe('Listen: on my own 12, played 20')
    expect(branches[1].querySelector('.play-growth-stage')?.textContent).toBe('By myself · Ready')
    // §4.1 첫 일주일: 1계단은 「Step 1 · Seed」로만 보인다(한국어는 aria-label).
    expect(branches[2].querySelector('.play-growth-stage')?.textContent).toBe('Step 1 · Seed')
    expect(branches[2].getAttribute('aria-label')).not.toContain('아직 재지 않음')
    expect(branches[3].getAttribute('aria-label')).toBe('Write: on my own 3, played 2')
    // 아무 가지도 재지 않은 것은 아니므로 첫날 안내는 없다.
    expect(host.querySelector('.play-growth-firstday')).toBeNull()
    expect(host.textContent).not.toMatch(/등수|순위/)
  })
  it('shows the four skills with today growth only where the child practised today', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} />))
    const branches = [...host.querySelectorAll('.play-growth-branch')]
    expect(branches.map(b => b.getAttribute('data-skill'))).toEqual(['listen', 'speak', 'read', 'write'])
    expect(branches[0].getAttribute('aria-label')).toBe('Listen stage 2 Sprout: played 20, today 3')
    expect(branches[0].querySelector('.play-growth-stage')?.textContent).toBe('Stage 2 · Sprout')
    expect(branches[1].querySelector('.play-growth-today')).toBeNull()
    const bar = host.querySelector('.play-growth-bar[role=progressbar]')!
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax')]).toEqual(['18', '30'])
    expect(host.textContent).toContain('Heard right first try 70%')
    expect(host.querySelectorAll('.play-growth-days span[data-on]')).toHaveLength(3)
  })
  it('waters the tree only with today’s real practice', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} />))
    const water = host.querySelector<HTMLButtonElement>('.play-tree-water')!
    expect(water.disabled).toBe(false)
    await act(async () => water.click())
    expect(shown(water)).toContain('Watered!')
    expect(host.querySelector('.play-tree-live')?.getAttribute('data-watered')).toBe('true')
    const reward = host.querySelector('.play-tree-reward')!
    expect(reward.querySelector('b [lang="en"]')?.textContent).toBe('Water 3 · Grow, tree!')
    expect(reward.querySelector('b .kids-sr')).toBeNull() // 화면 읽기도 영어(검수 08)
    expect([...reward.querySelectorAll('li')].map(li => li.textContent)).toEqual(['Listen +3'])
    expect(reward.textContent).toContain('Word fruits 18')
  })
  it('earns a different care item from each kind of play, counted only from real records', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} childId="kid-items" />))
    const items = [...host.querySelectorAll<HTMLButtonElement>('.play-tree-item')]
    expect(items.map(item => [item.dataset.item, item.textContent, item.disabled])).toEqual([['water', 'Water 3', false], ['feed', 'Plant food 1', false]]) // 0개(햇빛)는 누를 수 없어 첫 화면에서 뺀다
    expect(host.querySelector('.play-tree-item[data-item="water"]')?.getAttribute('aria-label')).toBe('Water 3')
    await act(async () => items[1].click())
    expect(items[1].textContent).toBe('Fed!')
    expect(localStorage.getItem('everyen-play-tree-feed:kid-items')).toBe('12')
    expect(host.querySelector('.play-tree-live')?.getAttribute('data-item')).toBe('feed')
  })
  it('checks today missions only from real plays today and puts the dragon in the scene', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} childId="kid-mission" />))
    const missions = [...host.querySelectorAll<HTMLLIElement>('.play-today-missions li')]
    expect(missions.map(li => [li.dataset.item, li.dataset.done !== undefined])).toEqual([['water', true], ['sun', false], ['feed', true]])
    expect(host.querySelector('.play-tree-stage-box .play-dragon-pet')).not.toBeNull()
  })
  it('pins today’s goal above the tree as one big line from real records, with the week dots next to it', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} childId="kid-goal-line" />))
    const goal = host.querySelector<HTMLElement>('.play-tree-live > .play-today-goal')!
    expect(host.querySelector('.play-tree-live')?.firstElementChild).toBe(goal) // 레벨 줄보다 위
    expect(shown(goal.querySelector('.play-today-goal-line'))).toBe('Today 2/3·This week 3 days')
    expect(spoken(goal.querySelector('.play-today-goal-line'))).toBe('Today 2/3This week 3 days')
    expect(goal.getAttribute('aria-label')).toBe('Today 2 done · this week 3 days')
    expect(goal.querySelector('.play-today-goal-dots')?.getAttribute('aria-label')).toBe('This week 3 days')
    expect(goal.querySelectorAll('.play-today-goal-dots i[data-on]')).toHaveLength(3)
    expect(goal.dataset.complete).toBeUndefined()
    expect(host.querySelector('.play-hub-next .play-week-ring')).toBeNull() // 흩어져 있던 작은 고리는 한 줄로 모았다
    expect(host.querySelector('.play-tree-live')?.hasAttribute('data-goal-cheer')).toBe(false)
  })
  it('makes the tree react once on the day all of today’s missions are done', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T15:00:00+09:00'))
    try {
      localStorage.removeItem('everyen-play-today-goal:kid-goal-done')
      const all = growth({ skills: { listen: { total: 20, today: 3, week: 8 }, speak: { total: 5, today: 1, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } } })
      await act(async () => root.render(<PlayGrowthTree growth={all} childId="kid-goal-done" />))
      expect(host.querySelector<HTMLElement>('.play-today-goal')?.dataset.complete).toBe('true')
      expect(shown(host.querySelector('.play-today-goal-line'))).toBe('Today 3/3·This week 3 days')
      expect(host.querySelector('.play-tree-live')?.getAttribute('data-goal-cheer')).toBe('true')
      expect(host.querySelector('.play-tree-goal-glow')).not.toBeNull()
      expect(shown(host.querySelector('.play-today-goal-cheer'))).toBe('All done today! Your tree is happy')
      expect(localStorage.getItem('everyen-play-today-goal:kid-goal-done')).toBe(String(seoulDay(new Date('2026-12-10T15:00:00+09:00'))))
      await act(async () => root.unmount())
      root = createRoot(host)
      await act(async () => root.render(<PlayGrowthTree growth={all} childId="kid-goal-done" />))
      expect(host.querySelector('.play-tree-live')?.hasAttribute('data-goal-cheer')).toBe(false) // 같은 날 다시 열면 반응하지 않는다
    } finally { vi.useRealTimers() }
  })
  it('keeps today’s cheer when the tree redraws before its turn comes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T15:00:00+09:00'))
    try {
      localStorage.removeItem('everyen-play-today-goal:kid-redraw')
      resetCelebrations(); enqueue('blocker', 0) // 더 앞선 축하가 차례를 쥐고 있다
      const all = growth({ skills: { listen: { total: 20, today: 3, week: 8 }, speak: { total: 5, today: 1, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } } })
      await act(async () => root.render(<PlayGrowthTree growth={all} childId="kid-redraw" />))
      expect(host.querySelector('.play-today-goal-cheer')).toBeNull()
      expect(localStorage.getItem('everyen-play-today-goal:kid-redraw')).toBeNull() // 뜨기 전에는 「함」으로 남기지 않는다
      await act(async () => root.unmount()); root = createRoot(host)
      await act(async () => root.render(<PlayGrowthTree growth={all} childId="kid-redraw" />))
      await act(async () => finish('blocker'))
      expect(shown(host.querySelector('.play-today-goal-cheer'))).toBe('All done today! Your tree is happy')
      expect(localStorage.getItem('everyen-play-today-goal:kid-redraw')).toBe(String(seoulDay(new Date('2026-12-10T15:00:00+09:00'))))
    } finally { resetCelebrations(); vi.useRealTimers() }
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
  it('shows the next tree species progress only from real course completion', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} levelOrder={3} levelProgress={{ done: 3, total: 10, left: 7, percent: 30 }} />))
    expect(shown(host.querySelector('.play-tree-level-text'))).toBe('To Orange tree3/10')
    expect(spoken(host.querySelector('.play-tree-level-text'))).toBe('To Orange tree3/10')
    const bar = host.querySelector<HTMLElement>('.play-tree-level-bar[role=progressbar]')!
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax'), bar.getAttribute('aria-label')]).toEqual(['3', '10', 'Courses done: 3'])
    expect(bar.style.getPropertyValue('--level')).toBe('30%')
    await act(async () => root.render(<PlayGrowthTree growth={growth()} levelOrder={3} />))
    expect(host.querySelector('.play-tree-level')).toBeNull()
    await act(async () => root.render(<PlayGrowthTree growth={growth()} levelOrder={5} levelProgress={{ done: 1, total: 10, left: 9, percent: 10 }} />))
    expect(host.querySelector('.play-tree-level')).toBeNull() // 마지막 종은 다음 레벨이 없다
  })
  it('puts remembered words and this week’s plays next to the next-play button, only from real records', async () => {
    localStorage.removeItem('everyen-play-words-learned-week:kid-stats')
    const weeks = [{ start: 93, skills: { listen: 2, speak: 1, read: 1, write: 0 }, listening: null }, { start: 100, skills: { listen: 4, speak: 2, read: 2, write: 1 }, listening: null }]
    localStorage.setItem('everyen-play-words-learned-week:kid-stats', JSON.stringify({ day: 93, known: 10, base: null }))
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks })} childId="kid-stats" />))
    const chips = [...host.querySelectorAll<HTMLLIElement>('.play-hub-stats li')]
    expect(chips.map(li => [li.dataset.stat, spoken(li)])).toEqual([['words', 'Words I know 18+8 this week'], ['plays', 'Plays this week 9+5 vs last week']])
    expect(host.querySelector('.play-hub-hero > .play-tree-live + .play-hub-stats')).not.toBeNull() // 다음 놀이 1번(장면 덩어리) 바로 아래
    // 주간 성장 카드의 자기 비교 한 줄: 늘어난 가지와 기억 낱말만
    const self = host.querySelector('.play-hub-stats + .play-week-self')!
    expect([...self.querySelectorAll('b')].map(b => spoken(b))).toEqual(['Listen +2', 'Speak +1', 'Read +1', 'Write +1', 'Words +8'])
    expect(spoken(self).startsWith('Since last week')).toBe(true)
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 0, met: 0, next: 10, previous: 0 } })} />))
    expect(host.querySelector('.play-hub-stats')).toBeNull()
    expect(host.querySelector('.play-week-self')).toBeNull() // 주별 기록이 없으면 숨긴다
  })
  it('sums up remembered words, faded words and this week’s 4-skill gain in one line inside today’s goal card (pad landscape first screen)', async () => {
    const weeks = [{ start: 93, skills: { listen: 2, speak: 3, read: 1, write: 0 }, listening: null }, { start: 100, skills: { listen: 4, speak: 1, read: 2, write: 1 }, listening: null }]
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks, words: { known: 30, learned: 38, fading: 8, met: 50, next: 60, previous: 30 } })} />))
    const glance = host.querySelector<HTMLElement>('.play-tree-live > .play-today-goal > .play-hub-glance')!
    expect(glance).not.toBeNull()
    expect(glance.previousElementSibling?.className).toBe('play-today-missions') // 오늘 목표 칸 맨 아래 — 새 칸을 더하지 않는다
    const parts = [...glance.children] as HTMLElement[]
    expect(parts.map(part => [part.dataset.stat, part.querySelector('b')?.textContent])).toEqual([['words', '38'], ['fading', '8'], ['week', '+4']])
    // 같은 값이 아래 주간 칩과 자기 비교 줄에도 — 숫자가 서로 어긋나지 않는다(말하기는 줄었으니 늘어난 가지만 더한다: 듣기 2 + 읽기 1 + 쓰기 1)
    expect(host.querySelector('.play-hub-stats li[data-stat=words] b')?.textContent).toBe('38')
    expect(host.querySelector('.play-hub-stats li[data-stat=fading] b')?.textContent).toBe('8')
    expect([...host.querySelectorAll('.play-week-self b')].map(b => spoken(b))).toEqual(['Listen +2', 'Read +1', 'Write +1'])
    expect(glance.querySelector('[data-stat=week] .sr-only')?.textContent).toBe(' (듣기 +2번, 읽기 +1번, 쓰기 +1번)')
    expect(glance.querySelector('button')).toBeNull() // 누르는 칸은 아래 「다시 만날 낱말」 칩 하나
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 18, learned: 18, fading: 0, met: 40, next: 30, previous: 10 } })} />))
    expect([...host.querySelectorAll<HTMLElement>('.play-hub-glance > span')].map(part => part.dataset.stat)).toEqual(['words']) // 주별 기록·흐려진 낱말이 없으면 그 칸은 뺀다
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 0, met: 0, next: 10, previous: 0 } })} />))
    expect(host.querySelector('.play-hub-glance')).toBeNull()
  })
  it('cheers the weekly goal once through the shared celebration queue', async () => {
    localStorage.setItem('everyen-play-week-goal:kid-week', JSON.stringify({ week: 100, met: false }))
    const weeks = [{ start: 93, skills: { listen: 1, speak: 0, read: 0, write: 0 }, listening: null }, { start: 100, skills: { listen: 3, speak: 0, read: 1, write: 0 }, listening: null }]
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks, daysThisWeek: 3 })} childId="kid-week" />))
    expect(host.querySelector('.play-week-cheer')?.textContent).toContain('Week goal done!')
    expect(JSON.parse(localStorage.getItem('everyen-play-week-goal:kid-week')!)).toEqual({ week: 100, met: true })
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks, daysThisWeek: 4 })} childId="kid-week" />))
    expect(host.querySelector('.play-week-cheer')).toBeNull()
  })
  it('keeps the weekly cheer when the tree redraws before its turn comes', async () => {
    try {
      localStorage.setItem('everyen-play-week-goal:kid-week-redraw', JSON.stringify({ week: 100, met: false }))
      resetCelebrations(); enqueue('blocker', 0)
      const weeks = [{ start: 93, skills: { listen: 1, speak: 0, read: 0, write: 0 }, listening: null }, { start: 100, skills: { listen: 3, speak: 0, read: 1, write: 0 }, listening: null }]
      await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks, daysThisWeek: 3 })} childId="kid-week-redraw" />))
      expect(host.querySelector('.play-week-cheer')).toBeNull()
      expect(JSON.parse(localStorage.getItem('everyen-play-week-goal:kid-week-redraw')!)).toEqual({ week: 100, met: false })
      await act(async () => root.unmount()); root = createRoot(host)
      await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks, daysThisWeek: 3 })} childId="kid-week-redraw" />))
      await act(async () => finish('blocker'))
      expect(host.querySelector('.play-week-cheer')?.textContent).toContain('Week goal done!')
      expect(JSON.parse(localStorage.getItem('everyen-play-week-goal:kid-week-redraw')!)).toEqual({ week: 100, met: true })
    } finally { resetCelebrations() }
  })
  it('keeps the care buttons and the next-play button together right after the scene (one dock)', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} onNextPlay={() => undefined} />))
    const dock = host.querySelector<HTMLElement>('.play-tree-live > .play-hub-dock')!
    expect(dock).not.toBeNull()
    expect(host.querySelector('.play-tree-live')?.lastElementChild).toBe(dock)
    expect([...dock.children].map(child => child.className)).toEqual(['play-tree-items', 'play-hub-next'])
    expect(dock.querySelectorAll('.play-tree-item')).toHaveLength(2) // 0개 햇빛은 빠진다
    expect(dock.querySelector('.play-hub-next-play')?.textContent).toContain('Next play')
    expect(host.querySelector('.play-tree-care .play-tree-items')).toBeNull() // 게이지 칸에는 게이지만
    expect(host.querySelector('.play-tree-stage-box + .play-growth-stage-path + .play-tree-care + .play-hub-dock')).not.toBeNull()
  })
  it('draws the gauge as listening rate ÷ gate when the listening gate holds the tree', async () => {
    const skills = { listen: { total: 120, today: 0, week: 0 }, speak: { total: 120, today: 0, week: 0 }, read: { total: 120, today: 0, week: 0 }, write: { total: 120, today: 0, week: 0 } }
    await act(async () => root.render(<PlayGrowthTree growth={growth({ skills, listening: { week: 62, lastWeek: null } })} />))
    const gauge = host.querySelector<HTMLElement>('.play-tree-gauge[data-gate=listen]')!
    expect(gauge.getAttribute('aria-valuenow')).toBe('89')
    expect(gauge.querySelector<HTMLElement>('span')?.style.getPropertyValue('--gauge')).toBe('89%')
    expect(shown(gauge.querySelector('.play-tree-gate-now'))).toBe('Now 62% · Tap to listen')
    expect(spoken(gauge.querySelector('.play-tree-gate-now'))).toBe('Now 62% · Tap to listen') // 성장 허브는 게이지를 눌러 듣기 놀이로 간다(L10)
    expect(gauge.textContent).toContain('70%')
  })
  it('shows a 4-week play card from real weekly records only', async () => {
    const weeks = [{ start: 79, skills: { listen: 1, speak: 0, read: 0, write: 0 }, listening: null }, { start: 86, skills: { listen: 0, speak: 0, read: 0, write: 0 }, listening: null }, { start: 93, skills: { listen: 2, speak: 1, read: 1, write: 0 }, listening: null }, { start: 100, skills: { listen: 4, speak: 2, read: 2, write: 0 }, listening: null }]
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks })} />))
    const card = host.querySelector('.play-hub-hero .play-week-trend')!
    expect(card.querySelector('.play-week-trend-title')?.textContent).toContain('4 weeks of play')
    const items = [...card.querySelectorAll<HTMLLIElement>('li')]
    expect(items.map(li => li.getAttribute('aria-label'))).toEqual(['3 weeks ago: 1', '2 weeks ago: 0', 'Last week: 4', 'This week: 8'])
    expect(items.map(li => li.querySelector('b')?.textContent)).toEqual(['1', '0', '4', '8'])
    expect(items.map(li => li.querySelector<HTMLElement>('.play-week-trend-bar i')?.style.getPropertyValue('--bar'))).toEqual(['13%', '0%', '50%', '100%'])
    expect(items[3].dataset.now).toBe('true')
    await act(async () => root.render(<PlayGrowthTree growth={growth()} />))
    expect(host.querySelector('.play-week-trend')).toBeNull() // 주별 기록이 없으면 숨긴다
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks: weeks.map(week => ({ ...week, skills: { listen: 0, speak: 0, read: 0, write: 0 } })) })} />))
    expect(host.querySelector('.play-week-trend')).toBeNull() // 4주 모두 0이면 숨긴다
  })
  it('shows once-remembered words as the reward number and a gentle 「다시 만날 낱말」 chip when some have faded', async () => {
    const faded = growth({ words: { known: 10, learned: 35, fading: 25, met: 40, next: 60, previous: 30 } })
    await act(async () => root.render(<PlayGrowthTree growth={faded} />))
    expect(spoken(host.querySelector('.play-hub-stats li[data-stat=words]'))).toBe('Words I know 35')
    const chip = host.querySelector<HTMLButtonElement>('.play-hub-stats li[data-stat=fading] button')!
    expect(chip.textContent).toBe('Meet again 25They sparkle when you meet them')
    expect(chip.getAttribute('aria-label')).toContain('Tap to meet them')
    expect(host.textContent).not.toMatch(/잃|잊어버/)
    const bar = host.querySelector('.play-growth-bar[role=progressbar]')!
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemin'), bar.getAttribute('aria-valuemax')]).toEqual(['35', '30', '60'])
    expect(canDoLines(faded)[0]).toBe('영어 낱말 35개를 기억하고 있어요')
    await act(async () => host.querySelector<HTMLButtonElement>('.play-tree-water')!.click())
    expect(host.querySelector('.play-tree-reward')?.textContent).toContain('Word fruits 35')
    // 흐려진 낱말이 없으면 칩을 그리지 않는다
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 35, learned: 35, fading: 0, met: 40, next: 60, previous: 30 } })} />))
    expect(host.querySelector('.play-hub-stats li[data-stat=fading]')).toBeNull()
  })
  it('opens the existing review play from the 「다시 만날 낱말」 chip, or goes to the next play when nothing is due', async () => {
    const onNextPlay = vi.fn()
    const faded = growth({ words: { known: 10, learned: 14, fading: 4, met: 40, next: 30, previous: 10 } })
    const review = document.createElement('div')
    review.className = 'play-review'
    review.innerHTML = '<button type="button" class="play-review-word">cat</button><button type="button" class="play-review-word">dog</button>'
    const opened = vi.fn()
    review.querySelector('button')!.addEventListener('click', opened)
    document.body.append(review)
    try {
      await act(async () => root.render(<PlayGrowthTree growth={faded} onNextPlay={onNextPlay} />))
      await act(async () => host.querySelector<HTMLButtonElement>('.play-hub-fading')!.click())
      expect(opened).toHaveBeenCalledOnce()
      expect(onNextPlay).not.toHaveBeenCalled()
    } finally { review.remove() }
    await act(async () => host.querySelector<HTMLButtonElement>('.play-hub-fading')!.click())
    expect(onNextPlay).toHaveBeenCalledOnce()
  })
  it('shows first-try reading on the weekly card only when it was measured', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth({ reading: { week: 80, lastWeek: 60 } })} />))
    expect(spoken(host.querySelector('.play-hub-stats li[data-stat=reading]'))).toBe('Read right first try 80%Up from last week')
    expect(host.querySelector('.play-growth-read')?.textContent).toBe('Read right first try 80% · last week 60%')
    await act(async () => root.render(<PlayGrowthTree growth={growth({ reading: { week: 50, lastWeek: 60 } })} />))
    expect(spoken(host.querySelector('.play-hub-stats li[data-stat=reading]'))).toBe('Read right first try 50%') // 내려간 것은 말하지 않는다
    await act(async () => root.render(<PlayGrowthTree growth={growth({ reading: { week: null, lastWeek: 60 } })} />))
    expect(host.querySelector('.play-hub-stats li[data-stat=reading]')).toBeNull()
    await act(async () => root.render(<PlayGrowthTree growth={growth()} />))
    expect(host.querySelector('.play-hub-stats li[data-stat=reading]')).toBeNull() // 옛 저장값(읽기 기록 없음)
  })
  it('compares remembered words with yesterday on the once-remembered count, in a fresh storage slot', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T15:00:00+09:00'))
    try {
      const today = seoulDay(new Date('2026-12-10T15:00:00+09:00'))
      localStorage.setItem('everyen-play-words-seen:kid-gain', JSON.stringify({ day: today - 1, known: 5, base: null })) // 옛 칸(지금 기억 기준)은 읽지 않는다
      localStorage.setItem('everyen-play-words-learned-seen:kid-gain', JSON.stringify({ day: today - 1, known: 30, base: null }))
      await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 12, learned: 33, fading: 21, met: 40, next: 60, previous: 30 } })} childId="kid-gain" />))
      expect(spoken(host.querySelector('.play-words-gain'))).toBe('New words since yesterday +3')
      localStorage.setItem('everyen-play-words-learned-seen:kid-gain', JSON.stringify({ day: today - 1, known: 40, base: null }))
      await act(async () => root.unmount())
      root = createRoot(host)
      await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 12, learned: 33, fading: 21, met: 40, next: 60, previous: 30 } })} childId="kid-gain" />))
      expect(host.querySelector('.play-words-gain')).toBeNull() // 기준보다 적어도 「-N」을 보이지 않는다
    } finally { vi.useRealTimers() }
  })
  it('clears the tab highlight when the bottom sheet closes on a narrow screen, and keeps one selected tab on a wide screen', async () => {
    const original = window.matchMedia
    const panels = { buddy: <p>buddy</p>, home: <p>home</p>, garden: <p>garden</p>, market: <p>market</p>, trip: <p>trip</p>, museum: <p>museum</p>, event: <p>event</p> }
    const selected = () => [...host.querySelectorAll<HTMLButtonElement>('[role=tab]')].filter(tab => tab.getAttribute('aria-selected') === 'true').map(tab => tab.id)
    const tab = (id: string) => host.querySelector<HTMLButtonElement>(`#play-growth-tab-${id}`)!
    try {
      // 좁은 화면(패드 세로·휴대폰): 탭 = 시트를 여는 단추
      window.matchMedia = vi.fn(() => ({ matches: false, media: '', addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia
      localStorage.removeItem('everyen-play-growth-tab:kid-sheet')
      await act(async () => root.render(<GrowthTabs childId="kid-sheet" panels={panels} />))
      expect(host.querySelector('.play-hub-main')?.getAttribute('data-layout')).toBe('scene')
      expect(selected()).toEqual([]) // 시트가 닫혀 있으면 어느 탭도 강조하지 않는다
      expect(tab('buddy').tabIndex).toBe(0) // 키보드 차례는 남긴다
      expect(tab('buddy').hasAttribute('aria-controls')).toBe(false)
      await act(async () => tab('home').click())
      expect(host.querySelector('[role=dialog]')?.getAttribute('aria-label')).toBe('Home')
      expect(selected()).toEqual(['play-growth-tab-home'])
      expect(tab('home').getAttribute('aria-controls')).toBe('play-growth-panel-home')
      // 닫기 단추로 닫으면 강조가 풀리고, 기억한 탭(집)으로 초점·키보드 차례가 돌아간다
      await act(async () => host.querySelector<HTMLButtonElement>('.play-hub-sheet-close')!.click())
      await act(async () => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
      expect(host.querySelector('[role=dialog]')).toBeNull()
      expect(selected()).toEqual([])
      expect(tab('home').getAttribute('aria-selected')).toBe('false')
      expect(tab('home').tabIndex).toBe(0)
      expect(document.activeElement).toBe(tab('home'))
      // Esc 로 닫아도 같다
      await act(async () => tab('garden').click())
      expect(selected()).toEqual(['play-growth-tab-garden'])
      await act(async () => host.querySelector('[role=dialog]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
      expect(host.querySelector('[role=dialog]')).toBeNull()
      expect(selected()).toEqual([])
      expect(localStorage.getItem('everyen-play-growth-tab:kid-sheet')).toBe('garden')
      // 넓은 화면(패드 가로): 패널이 늘 보이므로 마지막 탭 하나가 선택된 채다
      await act(async () => root.unmount())
      root = createRoot(host)
      window.matchMedia = vi.fn(() => ({ matches: true, media: '', addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia
      await act(async () => root.render(<GrowthTabs childId="kid-sheet" panels={panels} />))
      expect(host.querySelector('.play-hub-main')?.getAttribute('data-layout')).toBe('wide')
      expect(selected()).toEqual(['play-growth-tab-garden'])
      expect(host.querySelector('[role=tabpanel]')?.textContent).toBe('garden')
    } finally { window.matchMedia = original }
  })
  it('builds can-do lines only from real counts, never level labels', () => {
    expect(canDoLines(growth())).toEqual(['영어 낱말 18개를 기억하고 있어요', '이번 주에는 처음 듣고 바로 맞힌 게 지난주보다 많아요', '영어 그림책과 문장을 12번 읽었어요'])
    expect(canDoLines(growth({ words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: 40, lastWeek: 60 }, skills: { listen: { total: 0, today: 0, week: 0 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } } }))).toEqual([])
  })
})

describe('성장 허브 묶음 B — 배지판 · 막힌 단계 바로 연습 · 한 지갑 · 탭 알림 점', () => {
  const wideScreen = (reduce = false) => vi.fn((query: string) => ({ matches: query.includes('min-width: 1024px') || (reduce && query.includes('reduce')), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia
  const panels = { buddy: <p>buddy</p>, home: <p>home</p>, garden: <p>garden</p>, market: <p>market</p>, trip: <p>trip</p>, museum: <button type="button" className="panel-press">museum</button>, event: <button type="button" className="panel-press">event</button> }
  const TABS = ['buddy', 'home', 'garden', 'market', 'trip', 'museum', 'event']
  const tab = (id: string) => host.querySelector<HTMLButtonElement>(`#play-growth-tab-${id}`)!
  let original: typeof window.matchMedia
  beforeEach(() => { original = window.matchMedia; window.matchMedia = wideScreen() })
  afterEach(() => { window.matchMedia = original; vi.unstubAllGlobals() })

  it('L8: shows earned badges and the next badge name (no count left) from real records in a folded board, and keeps them when records drop', async () => {
    const rich = growth({ words: { known: 33, learned: 33, met: 50, next: 60, previous: 30 }, playDays: 8, listening: { week: null, lastWeek: null } })
    await act(async () => root.render(<PlayGrowthTree growth={rich} childId="kid-badges" />))
    const board = host.querySelector<HTMLDetailsElement>('.play-hub-hero > details.play-badges')!
    expect(board).not.toBeNull()
    expect(board.open).toBe(false) // 접혀 있어 첫 화면 높이를 늘리지 않는다
    expect(board.previousElementSibling?.className).not.toBe('play-tree-live') // 다음 놀이 1번(장면 덩어리) 뒤
    // 받은 배지: 낱말 10·30 · 논 날 7 — 그 밖은 아직(자물쇠 + 이름표 「아직」)
    const earned = () => [...board.querySelectorAll<HTMLLIElement>('li[data-badge][data-earned]')].map(li => li.dataset.badge)
    expect(earned()).toEqual(['words-10', 'words-30', 'days-7'])
    expect(board.querySelector('li[data-badge=words-60]')?.getAttribute('aria-label')).toBe('60 words')
    expect(board.querySelector('li[data-badge=words-30]')?.getAttribute('aria-label')).toBe('30 words, got it')
    expect(spoken(board.querySelector('.play-badges-count'))).toBe('Badges 3') // 받은 수만 — 전체 수(남은 수로 읽히는 3/23)는 보이지 않는다(3차 독립 검토)
    // 다음 배지까지: 논 날 14일까지 6일(6/14) · 낱말 60개까지 27개(27/60) · 듣기 꽃까지 놀이 80번(80/100) · 듣기 70% 주 1주(1/1) → 남은 비율이 가장 작은 것
    expect(spoken(board.querySelector('.play-badges-next'))).toBe('Next badge') // 화면 읽기도 영어 · 남은 수 없음(검수 07 · 08)
    expect(shown(board.querySelector('.play-badges-next'))).toBe('Next badge')
    expect([...board.querySelectorAll('.play-badges-families > li')].map(li => [li.getAttribute('data-family'), spoken(li.querySelector('.play-badges-left'))])).toEqual([
      ['words', 'Next badge'], ['days', 'Next badge'], ['skills', 'Next badge'], ['listen', 'Next badge'],
    ])
    expect(JSON.parse(localStorage.getItem('everyen-local-play-badges:kid-badges')!)).toMatchObject({ v: 1, words: 33, days: 8 })
    // 서버 값이 잠시 작아져도(낱말 33 → 12, 논 날 8 → 2) 받은 배지는 그대로
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 12, learned: 12, met: 50, next: 30, previous: 10 }, playDays: 2, listening: { week: null, lastWeek: null } })} childId="kid-badges" />))
    expect(earned()).toEqual(['words-10', 'words-30', 'days-7'])
    // 떠올리기 정답 기록이 오면 그 묶음을 그린다
    await act(async () => root.render(<PlayGrowthTree growth={rich} childId="kid-badges" recallCorrect={11} />))
    expect(earned()).toContain('recall-10')
    expect(spoken(board.querySelector('.play-badges-count'))).toBe('Badges 4')
  })

  it('L8: cheers a badge once through the celebration queue at the moment it is earned (not on the first visit)', async () => {
    localStorage.removeItem('everyen-local-play-badges:kid-badge-cheer')
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 28, learned: 28, met: 50, next: 30, previous: 10 } })} childId="kid-badge-cheer" />))
    expect(host.querySelector('.play-badges-cheer')).toBeNull() // 처음 보는 기기: 기준만
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 31, learned: 31, met: 50, next: 60, previous: 30 } })} childId="kid-badge-cheer" />))
    await act(async () => new Promise<void>(resolve => setTimeout(resolve, 0)))
    const cheers = [...host.querySelectorAll('.play-badges-cheer')]
    // 성장 축하(0순위 — 낱말 이정표)가 먼저 차례를 쥐면 배지 축하는 그 뒤에 온다 — 차례표가 비면 한 번 뜬다
    if (!cheers.length) {
      await act(async () => host.querySelector<HTMLButtonElement>('.play-growth-party .kids-button')?.click())
      await act(async () => new Promise<void>(resolve => setTimeout(resolve, 0)))
    }
    const cheer = host.querySelector('.play-badges-cheer')!
    expect(cheer.getAttribute('role')).toBe('status')
    expect(cheer.textContent).toBe('New badge!30 words')
  })

  it('L10: the listening-gate gauge is a button that goes straight to the existing next-play entry (listening practice)', async () => {
    const onNextPlay = vi.fn()
    const skills = { listen: { total: 120, today: 0, week: 0 }, speak: { total: 120, today: 0, week: 0 }, read: { total: 120, today: 0, week: 0 }, write: { total: 120, today: 0, week: 0 } }
    const held = growth({ skills, listening: { week: 62, lastWeek: null } })
    await act(async () => root.render(<PlayGrowthTree growth={held} onNextPlay={onNextPlay} />))
    const care = host.querySelector<HTMLElement>('.play-tree-care')!
    const go = care.querySelector<HTMLButtonElement>('.play-tree-gauge-go')!
    expect(go.parentElement).toBe(care)
    expect(care.dataset.go).toBe('listen')
    expect(go.dataset.skill).toBe('listen')
    expect(go.getAttribute('aria-label')).toBe('Go listen')
    expect(care.querySelector('.play-tree-gauge[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('89') // 막대는 그대로(새 줄을 더하지 않는다)
    await act(async () => go.click())
    expect(onNextPlay).toHaveBeenCalledOnce()
    // 그 입구가 듣기를 추천하도록 넘길 값
    expect(nextPlaySkill(held)).toBe('listen')
    expect(nextPlaySkill(growth())).toBe('write')
    // 문턱에 막히지 않았으면 게이지는 막대일 뿐
    await act(async () => root.render(<PlayGrowthTree growth={growth()} onNextPlay={onNextPlay} />))
    expect(host.querySelector('.play-tree-gauge-go')).toBeNull()
    expect(host.querySelector<HTMLElement>('.play-tree-care')?.dataset.go).toBeUndefined()
  })

  it('E8: keeps one and the same wallet node on all seven tab heads (outside the panel)', async () => {
    await act(async () => root.render(<GrowthTabs childId="kid-wallet" growth={growth()} panels={panels} />))
    const wallet = host.querySelector<HTMLElement>('.play-hub-wallet')!
    expect(wallet.parentElement?.className).toBe('play-hub-main')
    expect(wallet.previousElementSibling?.getAttribute('role')).toBe('tablist')
    const coins = Number(wallet.querySelector('b')?.textContent)
    expect(coins).toBeGreaterThan(0)
    expect(wallet.querySelector('.sr-only')?.textContent).toBe(`${coins} coins`)
    for (const id of TABS) {
      await act(async () => tab(id).click())
      expect(host.querySelector('[role=tabpanel]')?.getAttribute('data-tab')).toBe(id)
      expect(host.querySelectorAll('.play-hub-wallet')).toHaveLength(1)
      expect(host.querySelector('.play-hub-wallet')).toBe(wallet)
      expect(wallet.closest('.play-hub-panel')).toBeNull()
    }
    // 좁은 화면: 시트 머리의 같은 자리
    await act(async () => root.unmount())
    root = createRoot(host)
    window.matchMedia = vi.fn(() => ({ matches: false, media: '', addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia
    await act(async () => root.render(<GrowthTabs childId="kid-wallet" growth={growth()} panels={panels} />))
    expect(host.querySelector('.play-hub-wallet')).toBeNull() // 시트가 닫혀 있으면 머리도 없다
    await act(async () => tab('trip').click())
    expect(host.querySelector('.play-hub-sheet-head > .play-hub-wallet b')?.textContent).toBe(String(coins))
    // 성장 값이 없으면(옛 호출) 지갑을 그리지 않는다
    await act(async () => root.render(<GrowthTabs childId="kid-wallet" panels={panels} />))
    expect(host.querySelector('.play-hub-wallet')).toBeNull()
  })

  it('E8: counts the wallet number up as coins grow (a few frames), and the counter also runs down; reduced motion jumps', async () => {
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length })
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const flush = async (t: number) => { await act(async () => { for (const cb of frames.splice(0)) cb(t) }) }
    await act(async () => root.render(<GrowthTabs childId="kid-count" growth={growth()} panels={panels} />))
    const wallet = host.querySelector<HTMLElement>('.play-hub-wallet')!
    const before = Number(wallet.querySelector('b')?.textContent)
    const more = growth({ skills: { listen: { total: 40, today: 3, week: 8 }, speak: { total: 5, today: 0, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } } })
    await act(async () => root.render(<GrowthTabs childId="kid-count" growth={more} panels={panels} />))
    const after = Number(wallet.querySelector('.sr-only')?.textContent?.replace(/\D/g, ''))
    expect(after).toBeGreaterThan(before)
    expect(wallet.dataset.dir).toBe('up')
    expect(Number(wallet.querySelector('b')?.textContent)).toBe(before) // 아직 세기 전
    await flush(1000)
    await flush(1400)
    const middle = Number(wallet.querySelector('b')?.textContent)
    expect(middle).toBeGreaterThan(before)
    expect(middle).toBeLessThan(after)
    await flush(1800)
    expect(Number(wallet.querySelector('b')?.textContent)).toBe(after)
    expect(wallet.dataset.dir).toBeUndefined()

    // 내려가는 쪽(꾸미기를 사서 줄면)과 움직임 줄이기: 같은 세기 훅
    function Count({ value }: { value: number }) { const { shown, dir } = useCountTo(value); return <output data-dir={dir ?? undefined}>{shown}</output> }
    await act(async () => root.render(<Count value={50} />))
    await act(async () => root.render(<Count value={20} />))
    const out = host.querySelector<HTMLOutputElement>('output')!
    expect([out.textContent, out.dataset.dir]).toEqual(['50', 'down'])
    await flush(0)
    await flush(400)
    expect(Number(out.textContent)).toBeLessThan(50)
    expect(Number(out.textContent)).toBeGreaterThan(20)
    await flush(800)
    expect([out.textContent, out.dataset.dir]).toEqual(['20', undefined])
    window.matchMedia = wideScreen(true)
    await act(async () => root.render(<Count value={90} />))
    expect([out.textContent, out.dataset.dir]).toEqual(['90', undefined]) // 동작 줄이기는 즉시
    expect(frames).toHaveLength(0)
  })

  it('V10: puts a numbered dot and 「받을 보상 N」 on the event tab from the season rewards waiting, and recounts after a claim', async () => {
    const NOW = new Date('2027-01-13T10:00:00') // 겨울 7주째
    const THIS = mondayOf(calendarDay(NOW))
    const week = (start: number, listen: number) => ({ start, skills: { listen, speak: 0, read: 0, write: 0 }, listening: null })
    const g = growth({ skills: { listen: { total: 2, today: 0, week: 2 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } }, daysThisWeek: 1, weeks: [week(THIS - 7, 5), week(THIS, 2)], words: { known: 0, met: 0, next: 10, previous: 0 } })
    const kid = 'kid-alert'
    const stored = { [String(THIS - 7)]: { plays: 5, speak: 0, read: 0, days: 4 } }
    localStorage.setItem(`everyen-play-event-weeks:${kid}`, JSON.stringify(stored))
    const log = nextWeekLog(cleanWeekLog(stored), g, NOW)
    const starts = nextSeasonStarts(cleanSeasonStarts(stored), g, log, NOW)
    const waiting = pendingSeasonRewards(g, [], [], log, NOW, [], { starts, stageLog: [] })
    expect(waiting).toBeGreaterThan(1)
    await act(async () => root.render(<GrowthTabs childId={kid} growth={g} now={NOW} panels={panels} />))
    expect(tab('event').getAttribute('aria-label')).toBe(`Events, ${waiting} gifts`)
    expect(tab('event').querySelector('.play-hub-tab-dot')?.textContent).toBe(String(waiting))
    expect(tab('event').querySelector('.play-hub-tab-dot')?.getAttribute('aria-hidden')).toBe('true') // 수는 이름표가 읽는다
    expect(tab('home').hasAttribute('aria-label')).toBe(false) // 알림 없는 탭은 그대로
    expect(tab('home').querySelector('.play-hub-tab-dot')).toBeNull()
    // 이벤트 탭에서 한 단을 받으면(보상 길 기록) 패널을 누른 뒤 다시 센다
    const view = seasonView(SEASON_EVENTS.find(event => event.id === 'winter')!, g, [], [], log, NOW, [], { starts, stageLog: [] })!
    const tier = view.weeks.flatMap(item => item.tiers).find(item => item.reached && !item.claimed && item.reward.kind !== 'sticker')!
    await act(async () => tab('event').click())
    localStorage.setItem(`everyen-play-events:${kid}`, JSON.stringify([tier.key]))
    await act(async () => host.querySelector<HTMLButtonElement>('.panel-press')!.click())
    await act(async () => new Promise<void>(resolve => setTimeout(resolve, 0)))
    expect(tab('event').getAttribute('aria-label')).toBe(`Events, ${waiting - 1} gifts`)
  })

  it('V10: counts the museum’s new donations on the tab and clears it after the ritual is seen', async () => {
    const kid = 'kid-museum-dot'
    const g = growth({ knownWords: ['cat', 'dog'], learnedWords: ['cat', 'dog'], words: { known: 2, learned: 2, met: 2, next: 10, previous: 0 } })
    await act(async () => root.render(<GrowthTabs childId={kid} growth={g} now={new Date('2026-12-13T10:00:00')} panels={panels} />))
    expect(tab('museum').getAttribute('aria-label')).toBe('Museum, 2 new cards')
    localStorage.setItem(`everyen-play-museum-donated:${kid}`, JSON.stringify(['cat', 'dog']))
    await act(async () => tab('museum').click())
    expect(tab('museum').hasAttribute('aria-label')).toBe(false)
    expect(tab('museum').querySelector('.play-hub-tab-dot')).toBeNull()
  })

  it('V10: without an injected now, the tab alerts follow the clock — a postcard arrives after midnight while the hub stays open (minute tick · coming back)', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    try {
      vi.setSystemTime(new Date('2026-12-13T23:59:30'))
      const kid = 'kid-clock'
      const trip = (startDay: number) => JSON.stringify({ trip: { place: 'word-forest', companionId: 'lumi', stage: 1, startDays: 10, startPlays: 30, startDay }, album: [] })
      localStorage.setItem(`everyen-play-trip:${kid}`, trip(dayNumber(new Date('2026-12-13T12:00:00'))))
      await act(async () => root.render(<GrowthTabs childId={kid} growth={growth({ playDays: 10 })} panels={panels} />))
      expect(tab('trip').hasAttribute('aria-label')).toBe(false) // 떠난 날 밤: 아직 엽서 없음
      // 같은 날 안의 1분 틱은 바꾸지 않는다 · 자정을 넘긴 틱에서 다시 센다
      vi.setSystemTime(new Date('2026-12-14T00:00:30'))
      await act(async () => { vi.advanceTimersByTime(60_000) })
      expect(tab('trip').getAttribute('aria-label')).toBe('Trip, 1 postcards')
      // 다른 날 떠난 여행으로 바꾸고 하루를 건너 화면으로 돌아오면(틱 전) 바로 다시 센다
      localStorage.setItem(`everyen-play-trip:${kid}`, trip(dayNumber(new Date('2026-12-15T09:00:00'))))
      await act(async () => tab('home').click())
      expect(tab('trip').hasAttribute('aria-label')).toBe(false)
      vi.setSystemTime(new Date('2026-12-16T08:00:00'))
      await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
      expect(tab('trip').getAttribute('aria-label')).toBe('Trip, 1 postcards')
    } finally { vi.useRealTimers() }
  })

  it('V10: hubAlertCounts reads garden (fully bloomed), expedition (arrived postcard) and museum with the genre functions only', () => {
    const now = new Date('2026-12-13T10:00:00')
    const today = dayNumber(now)
    const g = growth({ playDays: 10 })
    const garden = plant(EMPTY_GARDEN, 0, 'daisy', 0, 99) // 데이지: 하루 한 단계 → 논 날 10이면 다 핀 꽃
    const growing = plant(garden, 1, 'starbell', 9, 99)
    const store = new Map<string, string>([[`everyen-play-trip:kid-x`, JSON.stringify({ trip: { place: 'word-forest', companionId: 'lumi', stage: 1, startDays: 10, startPlays: 30, startDay: today - 1 }, album: [] })]])
    const read = (key: string) => store.get(key) ?? null
    // 놀이 39번(30에서 +9 ≥ 5) · 출발 다음 날 → 돌아와 엽서를 받을 차례
    // (이벤트 수는 그날 열린 시즌에 따라 붙는다 — 여기서는 정원·탐험·박물관만 본다)
    const genre = (alerts: ReturnType<typeof hubAlertCounts>) => ({ garden: alerts.garden, trip: alerts.trip, museum: alerts.museum })
    expect(genre(hubAlertCounts(g, 'kid-x', now, { track: [], owned: [], garden: growing }, read))).toEqual({ garden: 1, trip: 1, museum: undefined })
    // 아직 하룻밤이 안 지났으면 엽서는 없다 · 정원이 비면 없다
    store.set('everyen-play-trip:kid-x', JSON.stringify({ trip: { place: 'word-forest', companionId: 'lumi', stage: 1, startDays: 10, startPlays: 30, startDay: today }, album: [] }))
    expect(genre(hubAlertCounts(g, 'kid-x', now, { track: [], owned: [], garden: EMPTY_GARDEN }, read))).toEqual({ garden: undefined, trip: undefined, museum: undefined })
    // 저장값이 깨져도 다른 장르 수는 낸다
    store.set('everyen-play-trip:kid-x', '{not json')
    expect(genre(hubAlertCounts(g, 'kid-x', now, { track: [], owned: [], garden }, read))).toEqual({ garden: 1, trip: undefined, museum: undefined })
    // 박물관: 기증 의식을 아직 보지 않은 새 기억 낱말 수
    const words = growth({ knownWords: ['cat', 'dog'], learnedWords: ['cat', 'dog'], words: { known: 2, learned: 2, met: 2, next: 10, previous: 0 } })
    expect(hubAlertCounts(words, 'kid-x', now, { track: [], owned: [], garden: EMPTY_GARDEN }, read).museum).toBe(2)
    store.set('everyen-play-museum-donated:kid-x', JSON.stringify(['cat']))
    expect(hubAlertCounts(words, 'kid-x', now, { track: [], owned: [], garden: EMPTY_GARDEN }, read).museum).toBe(1)
  })
})

describe('아이 화면에 남은 수 문구가 없다(방법 정렬 2차 §2)', () => {
  // 「다음 계단까지 n개」·「n more」·「놀이 n번 더」·「다음까지 n」 — 지나온 것만 보이고 남은 수는 보이지도 읽히지도 않는다
  const REMAINING = /다음 계단까지|다음 배지까지|다음까지 \d|\d+\s*(개|번|일|주)\s*더|\d+\s+more\b|\bto go\b|\d+\s+left\b/i
  const everything = () => [host.textContent ?? '', ...[...host.querySelectorAll('[aria-label]')].map(el => el.getAttribute('aria-label') ?? '')].join('\n')
    .replace(/금화 \d+개 더 모으면/g, '') // 상점의 구매 조건(지갑 사실)은 이 검사 밖
  it('stairs, legacy branches, tree gauge, listen gate and badge board say no count left', async () => {
    const stairs = {
      listen: { stair: 2 as const, ready: false, measured: true, independentCount: 12, nextNeed: { count: 4, rate: 80 } },
      speak: { stair: 1 as const, ready: true, measured: false, independentCount: 0, nextNeed: null },
      read: { stair: 1 as const, ready: false, measured: false, independentCount: 0, nextNeed: { count: 10, rate: null } },
      write: { stair: 3 as const, ready: false, measured: true, independentCount: 3, nextNeed: { count: 0, rate: 60 } },
    }
    await act(async () => root.render(<PlayGrowthTree growth={growth({ stairs, playDays: 8, words: { known: 33, learned: 33, met: 50, next: 60, previous: 30 } })} childId="kid-left-a" />))
    expect(host.querySelector('.play-badges-next')).not.toBeNull()
    expect(everything()).not.toMatch(REMAINING)
    // 옛 가지(계단 기록 없음) + 듣기 문턱에 막힌 나무
    const gated = growth({ skills: { listen: { total: 60, today: 0, week: 0 }, speak: { total: 60, today: 0, week: 0 }, read: { total: 60, today: 0, week: 0 }, write: { total: 10, today: 0, week: 0 } }, listening: { week: 40, lastWeek: null } })
    await act(async () => root.render(<PlayGrowthTree growth={gated} childId="kid-left-b" />))
    expect(host.querySelectorAll('.play-growth-branch')).toHaveLength(4)
    expect(everything()).not.toMatch(REMAINING)
  })
})
