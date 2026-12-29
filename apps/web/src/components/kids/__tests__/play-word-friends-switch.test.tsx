// apps/web/src/components/kids/__tests__/play-word-friends-switch.test.tsx
// @vitest-environment happy-dom
// 61차 PLAY_FRIENDS — 꺼져 있으면 지금과 같고, 켜져도 승급 평가(문항 · 채점 · 통과 · 도움)는 그대로 앞뒤에 등대지기 장면만 붙는다.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const seen: Record<string, unknown>[] = []
vi.mock('@/lib/play-port/nav', () => ({ usePlayNav: () => ({ push: () => {} }) }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: async () => {}, stop: () => {}, failed: false, retry: () => {} }) }))
vi.mock('../AudioRecovery', () => ({ AudioRecovery: () => null }))
vi.mock('../KidsUnitQuiz', () => ({ KidsQuizSupport: () => <div data-support /> }))
vi.mock('../PlayExpansionHub', () => ({ PlayAssessmentView: (props: Record<string, unknown>) => { seen.push(props); return <div data-view /> } }))

import { PlayAssessmentRoute } from '../PlayAssessmentRoute'
import { playFriendsEnabled } from '@/app/kids/_data/friends-server'
import { scenePicks, setHeroFriends } from '../PlayHeroes'
import { cleanHeroes } from '@/lib/play-device/hero-picks'

vi.mock('server-only', () => ({}))
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { seen.length = 0; host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); setHeroFriends(false) })

const quiz = { id: 'q', questions: [] } as never
const promotion = { id: 'a1', kind: 'promotion' as const, levelId: 'sound-level-1', quiz }
const state = { marker: 'same-state' } as never

describe('switch', () => {
  it("PLAY_FRIENDS is on only when exactly '1'", () => {
    expect(playFriendsEnabled({})).toBe(false)
    expect(playFriendsEnabled({ PLAY_FRIENDS: 'true' })).toBe(false)
    expect(playFriendsEnabled({ PLAY_FRIENDS: '1' })).toBe(true)
  })
  it('switch off: hero picks per group are passed exactly as stored', () => {
    const store = cleanHeroes({ picks: { 1: 'fen', 2: 'jot' } })
    setHeroFriends(false); expect(scenePicks(store)).toBe(store.picks)
    setHeroFriends(true); expect(scenePicks(store)).toEqual({ 1: 'fen', 2: 'kol', 3: 'ren' })
  })
  it('switch off: assessment route renders the view directly with the same onSubmit, no keeper', async () => {
    const onSubmit = vi.fn(async () => state)
    await act(async () => root.render(<PlayAssessmentRoute childId="c" assessment={promotion} onSubmit={onSubmit} />))
    expect(host.querySelector('[data-keeper]')).toBeNull()
    expect(seen.at(-1)!.onSubmit).toBe(onSubmit)
    expect(seen.at(-1)!.assessment).toBe(promotion)
  })
})

describe('promotion unchanged with keeper scene', () => {
  it('keeper before → same assessment, same answers and result → keeper after', async () => {
    const onSubmit = vi.fn(async () => state)
    await act(async () => root.render(<PlayAssessmentRoute childId="c" assessment={promotion} onSubmit={onSubmit} friends />))
    expect(host.querySelector('[data-keeper="before"]')).not.toBeNull()
    expect(host.querySelector('[data-view]')).toBeNull()
    await act(async () => (host.querySelector('[data-keeper="before"] button') as HTMLButtonElement).click())
    const props = seen.at(-1)!
    expect(props.assessment).toBe(promotion)
    expect(props.childId).toBe('c')
    expect(props.refreshAfterSubmit).toBe(false)
    const answers = [{ questionId: 'x', choiceWord: 'cat' }]
    let result: unknown
    await act(async () => { result = await (props.onSubmit as (id: string, a: unknown) => Promise<unknown>)('a1', answers) })
    expect(onSubmit).toHaveBeenCalledWith('a1', answers)
    expect(result).toBe(state)
    expect(host.querySelector('[data-keeper="after"]')).not.toBeNull()
    expect(host.querySelector('[data-view]')).not.toBeNull()
  })
  it('placement and the support screen get no keeper', async () => {
    await act(async () => root.render(<PlayAssessmentRoute childId="c" assessment={{ ...promotion, kind: 'placement' }} onSubmit={async () => state} friends />))
    expect(host.querySelector('[data-keeper]')).toBeNull()
    await act(async () => root.render(<PlayAssessmentRoute childId="c" assessment={{ ...promotion, support: { attemptId: 't', index: 0 } }} onSubmit={async () => state} onSupport={async () => ({ correct: true, state: null })} friends />))
    expect(host.querySelector('[data-support]')).not.toBeNull()
    expect(host.querySelector('[data-keeper]')).toBeNull()
  })
})
