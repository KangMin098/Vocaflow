// apps/web/src/components/kids/__tests__/growth-tree.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canDoLines, GrowthTabs, PlayGrowthTree } from '../PlayGrowthTree'
import { seoulDay, type PlayGrowth } from '@/lib/play-content/growth'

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
    const missions = [...host.querySelectorAll<HTMLLIElement>('.play-today-missions li')]
    expect(missions.map(li => [li.dataset.item, li.dataset.done !== undefined])).toEqual([['water', true], ['sun', false], ['feed', true]])
    expect(host.querySelector('.play-tree-stage-box .play-dragon-pet')).not.toBeNull()
  })
  it('pins today’s goal above the tree as one big line from real records, with the week dots next to it', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} childId="kid-goal-line" />))
    const goal = host.querySelector<HTMLElement>('.play-tree-live > .play-today-goal')!
    expect(host.querySelector('.play-tree-live')?.firstElementChild).toBe(goal) // 레벨 줄보다 위
    expect(goal.querySelector('.play-today-goal-line')?.textContent).toBe('오늘 2/3·이번 주 3일')
    expect(goal.getAttribute('aria-label')).toBe('오늘의 미션 3개 중 2개 완료 · 이번 주 3일')
    expect(goal.querySelector('.play-today-goal-dots')?.getAttribute('aria-label')).toBe('이번 주 3일 놀았어요')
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
      expect(host.querySelector('.play-today-goal-line')?.textContent).toBe('오늘 3/3·이번 주 3일')
      expect(host.querySelector('.play-tree-live')?.getAttribute('data-goal-cheer')).toBe('true')
      expect(host.querySelector('.play-tree-goal-glow')).not.toBeNull()
      expect(host.querySelector('.play-today-goal-cheer')?.textContent).toBe('오늘 미션을 다 했어요! 나무가 기뻐해요')
      expect(localStorage.getItem('everyen-play-today-goal:kid-goal-done')).toBe(String(seoulDay(new Date('2026-12-10T15:00:00+09:00'))))
      await act(async () => root.unmount())
      root = createRoot(host)
      await act(async () => root.render(<PlayGrowthTree growth={all} childId="kid-goal-done" />))
      expect(host.querySelector('.play-tree-live')?.hasAttribute('data-goal-cheer')).toBe(false) // 같은 날 다시 열면 반응하지 않는다
    } finally { vi.useRealTimers() }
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
    expect(host.querySelector('.play-tree-level-text')?.textContent).toBe('귤나무까지 코스 7개3/10')
    const bar = host.querySelector<HTMLElement>('.play-tree-level-bar[role=progressbar]')!
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax'), bar.getAttribute('aria-label')]).toEqual(['3', '10', '다음 레벨 귤나무까지 코스'])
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
    expect(chips.map(li => [li.dataset.stat, li.textContent])).toEqual([['words', '기억한 낱말 18지난주보다 +8'], ['plays', '이번 주 놀이 9번지난주보다 +5']])
    expect(host.querySelector('.play-hub-hero > .play-tree-live + .play-hub-stats')).not.toBeNull() // 다음 놀이 1번(장면 덩어리) 바로 아래
    // 주간 성장 카드의 자기 비교 한 줄: 늘어난 가지와 기억 낱말만
    const self = host.querySelector('.play-hub-stats + .play-week-self')!
    expect([...self.querySelectorAll('b')].map(b => b.textContent)).toEqual(['듣기 +2번', '말하기 +1번', '읽기 +1번', '쓰기 +1번', '낱말 +8'])
    expect(self.textContent?.startsWith('지난주보다')).toBe(true)
    await act(async () => root.render(<PlayGrowthTree growth={growth({ words: { known: 0, met: 0, next: 10, previous: 0 } })} />))
    expect(host.querySelector('.play-hub-stats')).toBeNull()
    expect(host.querySelector('.play-week-self')).toBeNull() // 주별 기록이 없으면 숨긴다
  })
  it('cheers the weekly goal once through the shared celebration queue', async () => {
    localStorage.setItem('everyen-play-week-goal:kid-week', JSON.stringify({ week: 100, met: false }))
    const weeks = [{ start: 93, skills: { listen: 1, speak: 0, read: 0, write: 0 }, listening: null }, { start: 100, skills: { listen: 3, speak: 0, read: 1, write: 0 }, listening: null }]
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks, daysThisWeek: 3 })} childId="kid-week" />))
    expect(host.querySelector('.play-week-cheer')?.textContent).toContain('이번 주 목표 3일 달성!')
    expect(JSON.parse(localStorage.getItem('everyen-play-week-goal:kid-week')!)).toEqual({ week: 100, met: true })
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks, daysThisWeek: 4 })} childId="kid-week" />))
    expect(host.querySelector('.play-week-cheer')).toBeNull()
  })
  it('keeps the care buttons and the next-play button together right after the scene (one dock)', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={growth()} onNextPlay={() => undefined} />))
    const dock = host.querySelector<HTMLElement>('.play-tree-live > .play-hub-dock')!
    expect(dock).not.toBeNull()
    expect(host.querySelector('.play-tree-live')?.lastElementChild).toBe(dock)
    expect([...dock.children].map(child => child.className)).toEqual(['play-tree-items', 'play-hub-next'])
    expect(dock.querySelectorAll('.play-tree-item')).toHaveLength(3)
    expect(dock.querySelector('.play-hub-next-play')?.textContent).toContain('다음 놀이 1번')
    expect(host.querySelector('.play-tree-care .play-tree-items')).toBeNull() // 게이지 칸에는 게이지만
    expect(host.querySelector('.play-tree-stage-box + .play-growth-stage-path + .play-tree-care + .play-hub-dock')).not.toBeNull()
  })
  it('draws the gauge as listening rate ÷ gate when the listening gate holds the tree', async () => {
    const skills = { listen: { total: 120, today: 0, week: 0 }, speak: { total: 120, today: 0, week: 0 }, read: { total: 120, today: 0, week: 0 }, write: { total: 120, today: 0, week: 0 } }
    await act(async () => root.render(<PlayGrowthTree growth={growth({ skills, listening: { week: 62, lastWeek: null } })} />))
    const gauge = host.querySelector<HTMLElement>('.play-tree-gauge[data-gate=listen]')!
    expect(gauge.getAttribute('aria-valuenow')).toBe('89')
    expect(gauge.querySelector<HTMLElement>('span')?.style.getPropertyValue('--gauge')).toBe('89%')
    expect(gauge.querySelector('.play-tree-gate-now')?.textContent).toBe('지금 62%')
    expect(gauge.textContent).toContain('70%')
  })
  it('shows a 4-week play card from real weekly records only', async () => {
    const weeks = [{ start: 79, skills: { listen: 1, speak: 0, read: 0, write: 0 }, listening: null }, { start: 86, skills: { listen: 0, speak: 0, read: 0, write: 0 }, listening: null }, { start: 93, skills: { listen: 2, speak: 1, read: 1, write: 0 }, listening: null }, { start: 100, skills: { listen: 4, speak: 2, read: 2, write: 0 }, listening: null }]
    await act(async () => root.render(<PlayGrowthTree growth={growth({ weeks })} />))
    const card = host.querySelector('.play-hub-hero .play-week-trend')!
    expect(card.querySelector('.play-week-trend-title')?.textContent).toContain('4주 동안 놀이')
    const items = [...card.querySelectorAll<HTMLLIElement>('li')]
    expect(items.map(li => li.getAttribute('aria-label'))).toEqual(['3주 전 1번', '2주 전 0번', '지난주 4번', '이번 주 8번'])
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
    expect(host.querySelector('.play-hub-stats li[data-stat=words]')?.textContent).toBe('기억한 낱말 35')
    const chip = host.querySelector<HTMLButtonElement>('.play-hub-stats li[data-stat=fading] button')!
    expect(chip.textContent).toBe('다시 만날 낱말 25다시 만나면 반짝여요')
    expect(chip.getAttribute('aria-label')).toContain('흐려진 낱말을 다시 만나면 반짝여요')
    expect(host.textContent).not.toMatch(/잃|잊어버/)
    const bar = host.querySelector('.play-growth-bar[role=progressbar]')!
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemin'), bar.getAttribute('aria-valuemax')]).toEqual(['35', '30', '60'])
    expect(canDoLines(faded)[0]).toBe('영어 낱말 35개를 기억하고 있어요')
    await act(async () => host.querySelector<HTMLButtonElement>('.play-tree-water')!.click())
    expect(host.querySelector('.play-tree-reward')?.textContent).toContain('기억한 낱말 열매 35개')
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
    expect(host.querySelector('.play-hub-stats li[data-stat=reading]')?.textContent).toBe('읽기 한 번에 맞힘 80%지난주보다 올랐어요')
    expect(host.querySelector('.play-growth-read')?.textContent).toBe('읽고 한 번에 맞힘: 이번 주 80% · 지난주 60%')
    await act(async () => root.render(<PlayGrowthTree growth={growth({ reading: { week: 50, lastWeek: 60 } })} />))
    expect(host.querySelector('.play-hub-stats li[data-stat=reading]')?.textContent).toBe('읽기 한 번에 맞힘 50%') // 내려간 것은 말하지 않는다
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
      expect(host.querySelector('.play-words-gain')?.textContent).toBe('어제보다 기억한 낱말 +3')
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
      expect(host.querySelector('[role=dialog]')?.getAttribute('aria-label')).toBe('집')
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
