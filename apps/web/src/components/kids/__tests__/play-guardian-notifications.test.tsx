// apps/web/src/components/kids/__tests__/play-guardian-notifications.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GuardianNotificationFeed } from '@/app/kids/_data/guardian-notifications'
import { unavailableKidsRewards } from '@/app/kids/_data/rewards'
import { PlayGuardianNotifications } from '../PlayGuardianNotifications'
import { KidsGuardian } from '../KidsGuardian'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
const now = new Date('2026-12-08T01:00:00Z')
function feed(): GuardianNotificationFeed { return { available: true, generatedAt: now.toISOString(), truncated: false, entries: [
  { id: 'complete:a:r1', kind: 'course_completed', at: '2026-12-08T00:30:00Z', courseId: 'a', revision: 'r1', courseTitle: '달의 정원' },
  { id: 'start:a:r1', kind: 'course_started', at: '2026-12-08T00:00:00Z', courseId: 'a', revision: 'r1', courseTitle: '달의 정원' },
  { id: 'week', kind: 'weekly_report', at: '2026-12-07T00:00:00Z', from: '2026-11-30', to: '2026-12-06', completedCourses: 2, finishedBooks: 1, independentCorrectWordCount: 3 },
] } }
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.clearAllMocks() })
async function render(node: React.ReactNode) { await act(async () => root.render(node)) }
async function click() { await act(async () => host.querySelector<HTMLButtonElement>('.play-notifications-body button')!.click()) }
function deferred() { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done }); return { promise, resolve } }

describe('guardian in-app notifications', () => {
  it('starts closed, uses real counts, renders all event kinds and Korean times', async () => {
    await render(<PlayGuardianNotifications feed={feed()} />)
    expect(host.querySelector('details')!.open).toBe(false)
    expect(host.querySelector('summary')!.textContent).toContain('3개')
    expect(host.querySelectorAll('li')).toHaveLength(3)
    expect(host.textContent).toContain('코스를 시작했어요')
    expect(host.textContent).toContain('코스를 마쳤어요')
    expect(host.textContent).toContain('지난주 리포트가 준비됐어요')
    expect(host.textContent).toContain('2026.12.08 09:30')
    expect(host.textContent).toContain('첫 응답에서 스스로 고른 정답 낱말 3개')
    expect(host.textContent).toContain('숙달 판정으로 합산하지 않아요')
  })
  it('distinguishes known empty from unavailable without a fabricated zero', async () => {
    await render(<PlayGuardianNotifications />)
    expect(host.textContent).toContain('불러오지 못했어요')
    expect(host.querySelector('summary')!.textContent).not.toContain('0개')
    expect(host.textContent).not.toContain('아직 표시할')
    await render(<PlayGuardianNotifications feed={{ ...feed(), entries: [] }} />)
    expect(host.textContent).toContain('아직 표시할 학습 알림이 없어요')
    expect(host.querySelector('summary')!.textContent).toContain('0개')
  })
  it('retains the last good list and timestamp after a refresh failure, then permits retry', async () => {
    const reload = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValueOnce(undefined)
    await render(<PlayGuardianNotifications feed={feed()} onReload={reload} />)
    await click()
    expect(host.textContent).toContain('이전에 불러온 기록')
    expect(host.querySelectorAll('li')).toHaveLength(3)
    expect(host.textContent).toContain('2026.12.08 10:00 기준')
    await click(); expect(reload).toHaveBeenCalledTimes(2)
    expect(host.textContent).not.toContain('이전에 불러온 기록')
  })
  it('retains a valid feed when a later notification projection is unavailable', async () => {
    await render(<PlayGuardianNotifications feed={feed()} />)
    await render(<PlayGuardianNotifications feed={{ ...feed(), available: false, entries: [] }} />)
    expect(host.textContent).toContain('이전에 불러온 기록')
    expect(host.querySelectorAll('li')).toHaveLength(3)
  })
  it('guards duplicate refreshes and disables controls during an external update', async () => {
    const task = deferred(), reload = vi.fn(() => task.promise)
    await render(<PlayGuardianNotifications feed={feed()} onReload={reload} />)
    await act(async () => { host.querySelector<HTMLButtonElement>('button')!.click(); host.querySelector<HTMLButtonElement>('button')!.click() })
    expect(reload).toHaveBeenCalledOnce()
    expect(host.querySelector('button')!.disabled).toBe(true)
    await act(async () => task.resolve())
    await render(<PlayGuardianNotifications feed={feed()} onReload={reload} refreshing />)
    expect(host.querySelector('button')!.disabled).toBe(true)
  })
  it('does not carry a previous child feed across the guardian profile key', async () => {
    const state = { ...unavailableKidsRewards(now), available: true, notifications: feed() }
    await render(<KidsGuardian profileId="a" profileName="나무" state={state} onSetLimit={vi.fn()} />)
    expect(host.querySelectorAll('.play-notifications-body li')).toHaveLength(3)
    await render(<KidsGuardian profileId="b" profileName="구름" state={{ ...state, notifications: undefined }} onSetLimit={vi.fn()} />)
    expect(host.querySelectorAll('.play-notifications-body li')).toHaveLength(0)
    expect(host.textContent).not.toContain('달의 정원')
  })
  it('keeps an unsaved daily limit during notification reload', async () => {
    const state = { ...unavailableKidsRewards(now), available: true, notifications: feed() }
    const reload = vi.fn().mockResolvedValue(state), save = vi.fn().mockResolvedValue(state)
    await render(<KidsGuardian profileId="a" profileName="나무" state={state} onSetLimit={save} onReload={reload} />)
    await act(async () => host.querySelector<HTMLInputElement>('input[value="45"]')!.click())
    await click()
    expect(reload).toHaveBeenCalledOnce()
    expect(host.querySelector<HTMLInputElement>('input[value="45"]')!.checked).toBe(true)
    const submit = host.querySelector<HTMLButtonElement>('button[type="submit"]')!
    expect(submit.disabled).toBe(false)
    await act(async () => submit.click())
    expect(save).toHaveBeenCalledWith(45)
  })
  it('marks truncation explicitly without inventing additional counts', async () => {
    await render(<PlayGuardianNotifications feed={{ ...feed(), truncated: true }} />)
    expect(host.textContent).toContain('최근 3개 알림을 표시해요')
  })
})
