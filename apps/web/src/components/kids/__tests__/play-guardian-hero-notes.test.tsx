// apps/web/src/components/kids/__tests__/play-guardian-hero-notes.test.tsx
// @vitest-environment happy-dom
// 보호자 화면 주인공 두 칸(콘텐츠 36차 PLAY_GUARDIAN_COPY_R36) · AI 생성 표시.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { guardianIslandsDone, heroGrowNote, islandNow, josa, storySummary, whyGrows, heroNoteDue, madeLineOf, PlayGuardianHeroNotes } from '../PlayGuardianHeroNotes'
import type { WordFriendsView } from '@/lib/play-world/friends/friends'
import { PlayAiMadeNote } from '../PlayAiMadeNote'

const NOW = new Date('2026-12-28T03:00:00.000Z')
const firstOfIsland = (n: number) => CURRICULUM_UNITS.find(u => u.island === n)!.id
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
async function render(props: Partial<React.ComponentProps<typeof PlayGuardianHeroNotes>> = {}) {
  await act(async () => root.render(<PlayGuardianHeroNotes childId="child-a" completedUnitIds={[]} currentUnitId={null} now={NOW} {...props} />))
}
const note = () => host.querySelector('.play-hero-note')
const ok = () => [...host.querySelectorAll('button')].find(b => b.textContent === '알겠어요')!

describe('「이번 주에 한 것」', () => {
  it('보호자에게 지금 주인공과 이번 주에 지은 말 한 줄을 보인다', async () => {
    localStorage.setItem('everyen-play-heroes:child-a', JSON.stringify({ picks: {}, met: [1], say: 'I want to paint a yellow bird.', at: '2026-12-27T10:00:00.000Z' }))
    await render()
    const week = host.querySelector('.play-hero-week')!
    expect(week.textContent).toContain('이번 주에 한 것')
    expect(week.textContent).toContain('지금 주인공')
    expect(week.textContent).toContain('Pip')
    expect(week.textContent).toContain('이번 주에 지은 말')
    expect(week.textContent).toContain('“I want to paint a yellow bird.”')
    expect(week.textContent).toContain('아이에게 이 말을 영어로 한 번 다시 들려 달라고 해 보세요.')
    expect(week.textContent).not.toMatch(/권|점|개|%/)
  })
  it('지은 말(say)이 없으면 그 줄을 통째로 숨긴다(「0개」 · 「아직 없어요」 없음)', async () => {
    localStorage.setItem('everyen-play-heroes:child-a', JSON.stringify({ picks: {}, met: [1], at: '2026-12-27T10:00:00.000Z' }))
    await render()
    expect(host.querySelector('[data-made-line]')).toBeNull()
    expect(host.textContent).not.toContain('이번 주에 지은 말')
    expect(host.textContent).not.toContain('아직 없어요')
    expect(host.textContent).toContain('지금 주인공')
  })
  it('지은 말이 지난주보다 오래됐으면 숨기고, 120자를 넘으면 자른다', () => {
    expect(madeLineOf({ picks: {}, met: [], say: 'Hi.', at: '2026-12-01T00:00:00.000Z' }, NOW)).toBeNull()
    const long = madeLineOf({ picks: {}, met: [], say: 'a'.repeat(200), at: '2026-12-27T00:00:00.000Z' }, NOW)!
    expect(long.endsWith('…')).toBe(true)
    expect(long.length).toBe(121)
  })
  it('서버 칸(hero_picks)이 더 늦게 고친 값이면 그쪽 주인공을 보인다', async () => {
    localStorage.setItem('everyen-play-heroes:child-a', JSON.stringify({ picks: {}, met: [1], at: '2026-12-20T00:00:00.000Z' }))
    await render({ currentUnitId: firstOfIsland(4), heroServer: { picks: { 2: 'rok' }, met: [1, 2], say: 'I can run.', at: '2026-12-27T00:00:00.000Z' } })
    expect(host.querySelector('.play-hero-week')!.textContent).toContain('Rok')
    expect(host.textContent).toContain('“I can run.”')
  })
})

describe('「캐릭터가 왜 바뀌나요?」 — 섬 3 · 섬 5 뒤 한 번', () => {
  it('마친 섬 수와 본 표시로 띄울 무리를 정한다', () => {
    expect(guardianIslandsDone([], firstOfIsland(4))).toBe(3)
    expect(heroNoteDue(2, [])).toBeNull()
    expect(heroNoteDue(3, [])).toBe(2)
    expect(heroNoteDue(4, [2])).toBeNull()
    expect(heroNoteDue(5, [2])).toBe(3)
    expect(heroNoteDue(6, [2, 3])).toBeNull()
  })
  it('섬 2 까지는 안내를 띄우지 않고 도움말로만 읽힌다', async () => {
    await render({ currentUnitId: firstOfIsland(3) })
    expect(note()).toBeNull()
    const help = host.querySelector('details.play-hero-help')!
    expect(help.querySelector('summary')!.textContent).toBe('캐릭터가 왜 바뀌나요?')
    expect(help.textContent).toContain('Bix')
  })
  it('섬 3 을 마치면 한 번 뜨고, 닫으면 다시 뜨지 않는다', async () => {
    await render({ currentUnitId: firstOfIsland(4) })
    expect(note()!.textContent).toContain('캐릭터가 왜 바뀌나요?')
    expect(note()!.textContent).toContain('이야기를 이끄는 친구가 Bix(으)로 바뀝니다.')
    expect(note()!.textContent).toContain('지금까지 읽은 이야기는 그대로 남아 있어')
    await act(async () => ok().click())
    expect(note()).toBeNull()
    await act(async () => root.unmount()); root = createRoot(host)
    await render({ currentUnitId: firstOfIsland(4) })
    expect(note()).toBeNull()
  })
  it('섬 5 를 마치면 다음 친구(Ren)로 한 번 더 뜬다 — 섬 3 안내는 다시 안 뜬다', async () => {
    localStorage.setItem('everyen-play-guardian-hero-note:child-a', JSON.stringify([2]))
    await render({ currentUnitId: firstOfIsland(6) })
    expect(note()!.textContent).toContain('Ren')
    await act(async () => ok().click())
    expect(JSON.parse(localStorage.getItem('everyen-play-guardian-hero-note:child-a')!)).toEqual([2, 3])
    await act(async () => root.unmount()); root = createRoot(host)
    await render({ currentUnitId: firstOfIsland(6) })
    expect(note()).toBeNull()
  })
  it('알겠어요 단추는 보이는 이름의 진짜 단추다', async () => {
    await render({ currentUnitId: firstOfIsland(4) })
    expect(ok().getAttribute('type')).toBe('button')
    expect(ok().className).toBe('play-hero-note-ok')
  })
})

describe('62차 PLAY_FRIENDS 켜짐 — 한 주인공 · 모습 · 다음 자람 · 만난 말벗', () => {
  const two: WordFriendsView = { friends: [{ level: 1, id: 'word-friend-01', name: 'Pip', image: '/a.webp', look: 1 }, { level: 2, id: 'word-friend-02', name: 'Tug', image: '/b.webp', look: 2 }] }
  it('고른 주인공을 이름(Kit · Jun · Ari · Mo)으로, 무리별 고르기는 보이지 않는다', async () => {
    localStorage.setItem('everyen-play-heroes:child-a', JSON.stringify({ picks: { 1: 'zig', 2: 'rok' }, met: [1], at: '2026-12-27T10:00:00.000Z' }))
    await render({ currentUnitId: firstOfIsland(4), friends: two })
    const week = host.querySelector('.play-hero-week[data-friends]')!
    expect(week.textContent).toContain('우리 아이의 주인공')
    expect(week.textContent).toContain('Ari')
    expect(week.querySelector('dl')!.textContent).not.toMatch(/Rok|Zig|Bix/)
    expect(week.querySelector('[data-hero-look]')!.textContent).toContain('씩씩한 모습')
    expect(week.querySelector('[data-hero-next]')!.textContent).toContain('섬 5를 마치면 멋진 모습으로 자라요')
    expect(week.querySelector('[data-friends-met]')!.textContent).toContain('2명 · Pip, Tug')
    expect(note()!.textContent).toContain('주인공이 왜 자라나요?')
    expect(note()!.textContent).toContain('Ari가 씩씩한 모습으로 자랐습니다.')
    expect(host.textContent).not.toContain('캐릭터가 왜 바뀌나요?')
    expect(host.textContent).not.toContain('바뀝니다')
    const sums = [...host.querySelectorAll('details.play-hero-help summary')].map(x => x.textContent)
    expect(sums).toEqual(['이야기 소개 — 말이 사라진 바다', '친구는 어떻게 만나나요?', '주인공이 왜 자라나요?'])
    expect(host.querySelector('[data-story]')!.textContent).toContain('말이 사라진 바다에서 Ari는')
    expect(host.querySelector('[data-island-line]')!.textContent).toContain('이름을 잊은 섬')
    expect(host.querySelector('[data-friends-help]')!.textContent).toContain('서른 친구')
    expect(host.textContent).not.toMatch(/7일|점수|권/)
  })
  it('아직 고르지 않고 말벗도 없으면 Kit · 귀여운 모습 · 첫 말벗 안내', async () => {
    await render({ friends: { friends: [] } })
    const week = host.querySelector('.play-hero-week[data-friends]')!
    expect(week.textContent).toContain('Kit')
    expect(week.textContent).toContain('귀여운 모습')
    expect(week.textContent).toContain('섬 3을 마치면 씩씩한 모습으로 자라요')
    expect(week.textContent).toContain('첫 레벨을 마치면 첫 말벗을 만나요')
  })
  it('섬 3 뒤 「주인공이 왜 자라나요?」는 한 번 — 닫으면 다시 안 뜨고, 섬 5 뒤 멋진 모습으로 한 번 더', async () => {
    await render({ currentUnitId: firstOfIsland(4), friends: { friends: [] } })
    expect(note()!.textContent).toContain('Kit이 씩씩한 모습으로 자랐습니다.')
    await act(async () => ok().click())
    expect(note()).toBeNull()
    await act(async () => root.unmount()); root = createRoot(host)
    await render({ currentUnitId: firstOfIsland(4), friends: { friends: [] } })
    expect(note()).toBeNull()
    await act(async () => root.unmount()); root = createRoot(host)
    await render({ currentUnitId: firstOfIsland(6), friends: { friends: [] } })
    expect(note()!.textContent).toContain('Kit이 멋진 모습으로 자랐습니다.')
  })
  it('섬 2 까지는 자람 안내가 뜨지 않는다', async () => {
    await render({ currentUnitId: firstOfIsland(3), friends: { friends: [] } })
    expect(note()).toBeNull()
    expect(host.querySelector('[data-island-line]')!.textContent).toContain('소리 없는 섬')
  })
  it('조사 · 지금 섬 · 글감 문장', () => {
    expect(josa('Kit', '이', '가')).toBe('Kit이'); expect(josa('Mo', '이', '가')).toBe('Mo가')
    expect(josa('Jun', '은', '는')).toBe('Jun은'); expect(josa('Ari', '은', '는')).toBe('Ari는')
    expect([islandNow(0), islandNow(5), islandNow(6)]).toEqual([1, 6, 6])
    expect(storySummary('Mo')).toHaveLength(4)
    expect(whyGrows('Jun', 3)[0]).toBe('Jun이 멋진 모습으로 자랐습니다. 섬 3 과 섬 5 를 마칠 때 한 번씩, 이야기 속에서 자랍니다.')
    expect([...storySummary('Kit'), ...whyGrows('Kit', 2)].join(' ')).not.toMatch(/그녀|남자아이|여자아이|악당|물리치/)
  })
  it('모습과 다음 자람은 마친 섬 수에서 셈한다', () => {
    expect(heroGrowNote(0)).toEqual({ look: '귀여운 모습', next: '섬 3을 마치면 씩씩한 모습으로 자라요' })
    expect(heroGrowNote(3).look).toBe('씩씩한 모습')
    expect(heroGrowNote(5)).toEqual({ look: '멋진 모습', next: '세 모습을 모두 지나 왔어요' })
  })
  it('꺼져 있으면(friends 없음) 지금 그대로 — 무리 주인공과 왜 바뀌나요 안내', async () => {
    localStorage.setItem('everyen-play-heroes:child-a', JSON.stringify({ picks: { 1: 'zig', 2: 'rok' }, met: [1], at: '2026-12-27T10:00:00.000Z' }))
    await render({ currentUnitId: firstOfIsland(4), friends: null })
    expect(host.querySelector('[data-friends]')).toBeNull()
    expect(host.querySelector('.play-hero-week')!.textContent).toContain('Rok')
    expect(note()!.textContent).toContain('캐릭터가 왜 바뀌나요?')
  })
})

describe('AI 생성 표시', () => {
  it('보호자 화면용 한 줄을 그린다', async () => {
    await act(async () => root.render(<PlayAiMadeNote />))
    const line = host.querySelector('[data-ai-made="app"]')!
    expect(line.textContent).toContain('AI 생성')
    expect(line.textContent).toContain('이 앱의 그림·소리 일부는 AI로 만들었어요.')
    expect(line.className).toContain('break-keep')
    expect(line.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })
  it('그림 곁에 둘 칸 · 영어 한 줄로도 쓸 수 있다', async () => {
    await act(async () => root.render(<><PlayAiMadeNote kind="picture" /><PlayAiMadeNote kind="sound" lang="en" text="Made with AI." /></>))
    expect(host.querySelector('[data-ai-made="picture"]')!.textContent).toContain('이 그림은 AI로 만들었어요.')
    const en = host.querySelector('[data-ai-made="sound"]')!
    expect(en.getAttribute('lang')).toBe('en')
    expect(en.textContent).toBe('AI-made Made with AI.')
  })
})
