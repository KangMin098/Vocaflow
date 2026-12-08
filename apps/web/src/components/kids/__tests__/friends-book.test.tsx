// apps/web/src/components/kids/__tests__/friends-book.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { PlayFriendsBook } from '../PlayFriendsBook'
import { earnedFriendIds, ISLAND_FRIENDS } from '@/app/kids/_data/island-friends'
import type { PlayAssessmentReceipt } from '@/app/kids/_data/expansion'

const receipt = (kind: 'placement' | 'promotion', levelId: string, score: number): PlayAssessmentReceipt => ({ id: `${kind}-${levelId}-${score}`, kind, levelId, quizRevision: '1', score, answers: [], submittedAt: '2026-12-09T00:00:00Z' })

describe('earnedFriendIds', () => {
  it('meets a friend only after passing that level promotion (4/5 or more)', () => {
    expect([...earnedFriendIds([receipt('promotion', 'sound-level-1', 4)])]).toEqual(['friend-sound-1'])
    expect(earnedFriendIds([receipt('promotion', 'sound-level-1', 3)]).size).toBe(0)
  })
  it('does not award friends for levels skipped by placement', () => {
    expect(earnedFriendIds([receipt('placement', 'sound-level-3', 5)]).size).toBe(0)
  })
  it('has one friend per published sound-island level', () => {
    expect(ISLAND_FRIENDS.map(f => f.levelId)).toEqual(['sound-level-1', 'sound-level-2', 'sound-level-3', 'sound-level-4', 'sound-level-5'])
  })
})

let root: Root | null = null
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = '' })
function render(assessments: PlayAssessmentReceipt[]) {
  const host = document.createElement('div'); document.body.append(host)
  root = createRoot(host)
  act(() => root!.render(<PlayFriendsBook assessments={assessments} />))
  return host
}

describe('PlayFriendsBook', () => {
  it('shows met friends with names and keeps others locked', () => {
    const host = render([receipt('promotion', 'sound-level-1', 5)])
    const met = host.querySelector<HTMLButtonElement>('[aria-label="소라 거북 토토 만나기"]')!
    expect(met.disabled).toBe(false)
    expect(host.querySelectorAll('.play-friend[data-met="false"]')).toHaveLength(4)
    expect(host.querySelectorAll('.play-friend-egg')).toHaveLength(25)
    expect(host.querySelector('.play-friends-count b')?.textContent).toBe('1')
    act(() => met.click())
    expect(host.querySelector('[role="status"]')?.textContent).toContain('소라 거북 토토')
  })
  it('falls back to a drawn card when the illustration is missing', () => {
    const host = render([receipt('promotion', 'sound-level-1', 5)])
    const img = host.querySelector('[aria-label="소라 거북 토토 만나기"] img')!
    act(() => { img.dispatchEvent(new Event('error')) })
    expect(host.querySelector('[aria-label="소라 거북 토토 만나기"] img')).toBeNull()
    expect(host.querySelector('[aria-label="소라 거북 토토 만나기"] svg')).not.toBeNull()
  })
})
