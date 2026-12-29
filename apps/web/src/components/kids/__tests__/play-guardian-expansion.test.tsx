// apps/web/src/components/kids/__tests__/play-guardian-expansion.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayGuardianExpansion } from '../PlayGuardianExpansion'
import type { PlayExpansionBindings } from '../PlayExpansionHub'
import type { PlayLearningScheduleState } from '@/app/kids/_data/learning-schedule'
import { KIDS_COURSES, KIDS_UNITS } from '@/app/kids/_data/catalog'
import { projectCurriculum } from '@/app/kids/_data/curriculum'
import { projectKidsRewards } from '@/app/kids/_data/rewards'
const mocks = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => mocks }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('../PlayLocalRecordings', () => ({ PlayLocalRecordingPanel: () => <section aria-label="기기에만 있는 녹음" />, usePlayLocalRecordings: () => null }))
vi.mock('@/app/kids/_data/monthly-collection-actions', () => ({ readMonthlyCollection: async () => ({ monthStart: '2026-11-30T15:00:00.000Z', books: [], sentences: [], sayActivityIds: [] }) }))
const state = { available: true, favorites: [], praise: [], assessments: [], adjustments: [] }
function bindings(): PlayExpansionBindings { return { childId: 'child-a', state, islands: [{ id: 'sound-island', title: '소리 섬', vLevel: 0, levels: [{ id: 'level-one', title: '첫 소리', order: 1, vLevel: 0, unitIds: ['sky-things'] }, { id: 'level-two', title: '다음 소리', order: 2, vLevel: 0, unitIds: ['colors'] }] }], words: [{ word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio: '/kids/media/curriculum/sun.wav' }], currentUnitId: 'sky-things', completedUnitIds: [], onFavorite: vi.fn().mockResolvedValue(state), onPraise: vi.fn().mockResolvedValue(state), onOpenPraise: vi.fn().mockResolvedValue(state), onLoadAssessment: vi.fn().mockResolvedValue(null), onSubmitAssessment: vi.fn().mockResolvedValue(state), onLevel: vi.fn().mockResolvedValue(state) } }
const now = new Date('2026-12-08T03:00:00Z')
function rewards() {
  const progress = [{ course_id: KIDS_COURSES[0].id, revision: '1', ordinal: 0, activity_index: 5, completed_at: '2026-12-07T15:01:00Z' }]
  return projectKidsRewards({ courses: KIDS_COURSES, progress, quizzes: [], books: [], purchases: [], usage: [], starts: [], settings: null, curriculum: projectCurriculum(KIDS_UNITS, progress, [], now), quizKeys: [] }, now)
}
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
async function render(b = bindings(), data = rewards()) { await act(async () => root.render(<PlayGuardianExpansion bindings={b} rewards={data} />)) }
function button(label: string) { const b = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === label || b.textContent === label); if (!b) throw new Error(`Missing ${label}`); return b }
async function click(label: string) { await act(async () => button(label).click()) }
describe('guardian expansion reports and writes', () => {
  it('asks before moving to the first island level (처음부터 시작하기) and cancels without saving', async () => {
    const b = bindings(); await render(b)
    await click('처음부터 시작하기')
    expect(b.onLevel).not.toHaveBeenCalled()
    await click('그대로 둘게요')
    expect(b.onLevel).not.toHaveBeenCalled()
    await click('처음부터 시작하기'); await click('네, 처음부터')
    expect(b.onLevel).toHaveBeenCalledWith('level-one', expect.anything())
  })
  it('retains save feedback and the open draft across same-child server refreshes', async () => {
    const b = bindings()
    b.learningSchedule = { available: true, reason: 'ready', schedule: { days: [1, 2, 3, 4, 5, 6, 7], startMinute: null, endMinute: null } }
    b.onSaveSchedule = vi.fn(async (schedule): Promise<PlayLearningScheduleState> => ({ available: true, reason: 'ready', schedule }))
    await render(b)
    await act(async () => host.querySelectorAll<HTMLInputElement>('.play-plan-days input')[6].click())
    await act(async () => { host.querySelector('.play-learning-plan form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    const saved: PlayLearningScheduleState = { ...b.learningSchedule, schedule: { ...b.learningSchedule.schedule!, days: [1, 2, 3, 4, 5, 6] } }
    await render({ ...b, learningSchedule: saved })
    expect(host.querySelector('.play-learning-plan [role=status]')?.textContent).toContain('학습 계획을 저장했어요.')
    await act(async () => host.querySelectorAll<HTMLInputElement>('.play-plan-days input')[0].click())
    await render({ ...b, learningSchedule: b.learningSchedule })
    expect([...host.querySelectorAll<HTMLInputElement>('.play-plan-days input')].filter(item => item.checked)).toHaveLength(5)
  })
  it('renders month and KST calendar from actual projected receipts without treating exposure as known words', async () => {
    const data = rewards(); await render(bindings(), data)
    expect(data.report.month?.completedCourses).toBe(1); expect(data.report.month?.independentCorrectWords).toHaveLength(0)
    expect(host.textContent).toContain('2026-12-01 – 2026-12-08 · 한국 시간')
    expect(host.textContent).toContain('스스로 고른 낱말 0개 · 코스 1개')
    expect(host.querySelectorAll('.play-month-calendar li')).toHaveLength(8)
    const last = host.querySelector('.play-month-calendar li:last-child')
    expect(last?.querySelector('time')?.getAttribute('dateTime')).toBe('2026-12-08')
    expect(last?.textContent).toContain('코스 1')
    expect(host.textContent).toContain('그림과 소리로 만나는 낱말')
    expect(host.textContent).not.toContain('철자도 맞춤')
  })
  it('shows unavailable monthly data honestly rather than a fabricated zero report', async () => {
    const data = rewards(); delete data.report.month; data.report.calendar = []
    await render(bindings(), data)
    expect(host.textContent).toContain('월간 기록을 아직 확인하지 못했습니다.')
    expect(host.textContent).toContain('확인된 날짜 기록이 없습니다.')
  })
  it('keeps praise retry idempotent and prevents a batched duplicate write', async () => {
    let resolve!: (value: typeof state) => void
    const b = bindings(), praise = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(() => new Promise(done => { resolve = done })); b.onPraise = praise
    await render(b); await click('사랑해')
    const firstId = praise.mock.calls[0][1]
    expect(typeof firstId).toBe('string'); expect(host.textContent).toContain('저장하지 못했어요.')
    await act(async () => { button('사랑해').click(); button('사랑해').click() })
    expect(praise).toHaveBeenCalledTimes(2); expect(praise.mock.calls[1]).toEqual(['heart', firstId])
    expect(button('햇살 응원').disabled).toBe(true)
    await act(async () => resolve(state)); expect(mocks.refresh).toHaveBeenCalledOnce()
    expect(host.textContent).toContain('저장했어요.')
  })
  it('uses a fresh request identity for a new successful praise action', async () => {
    const b = bindings(), praise = vi.fn().mockResolvedValue(state); b.onPraise = praise
    await render(b); await click('햇살 응원'); await click('햇살 응원')
    expect(praise.mock.calls[0][1]).not.toBe(praise.mock.calls[1][1])
  })
  it('keeps level selection explicit and reuses a failed level request token', async () => {
    const b = bindings(), level = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(state); b.onLevel = level
    await render(b); expect(button('이 위치에서 이어가기').disabled).toBe(true)
    const select = host.querySelector('select')!
    await act(async () => { select.value = 'level-two'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    await click('이 위치에서 이어가기'); await click('이 위치에서 이어가기')
    expect(level.mock.calls[0][0]).toBe('level-two'); expect(level.mock.calls[1]).toEqual(level.mock.calls[0])
    expect(host.textContent).toContain('학습 난이도는 V-Level을 따릅니다.')
    expect(mocks.refresh).toHaveBeenCalledOnce()
  })
  it('opens the canonical placement route without inventing an assessment result', async () => {
    const b = bindings(); await render(b); await click('배치 소리 찾기 다시 하기')
    expect(mocks.push).toHaveBeenCalledWith('/everyen/play/assessment?kind=placement')
    expect(b.onSubmitAssessment).not.toHaveBeenCalled(); expect(b.onLevel).not.toHaveBeenCalled()
  })
  it('uses independent first-response evidence only for the words actually present in report receipts', async () => {
    const data = rewards(); data.report.month!.independentCorrectWords = ['sun']; data.report.lastWeek.independentCorrectWords = ['moon']
    const b = bindings(); b.words.push({ word: 'rain', ko: '비', kind: 'shape', value: 'rain', audio: '/kids/media/curriculum/rain.wav' })
    await render(b, data)
    const rows = [...host.querySelectorAll('section')].find(s => s.textContent?.startsWith('그림 낱말과 첫 응답'))!.querySelectorAll('li')
    expect(rows[0].textContent).toContain('이달·지난주 첫 퀴즈에서 스스로 고름')
    expect(rows[1].textContent).toContain('그림과 소리로 만나는 낱말')
  })
  it('shows the child home photos redrawn from on-device layout records — no image upload, no comparison (H9)', async () => {
    localStorage.clear()
    await render()
    const empty = host.querySelector('section[aria-labelledby="play-home-guardian-album-title"]')!
    expect(empty.querySelector('figure')).toBeNull()
    expect(empty.textContent).toContain('아직 찍은 집 사진이 없어요')
    await act(async () => root.unmount()); root = createRoot(host)
    const shot = { id: '12:room:abc', day: 12, played: 9, room: 'room', items: [[1, 'moon-window', '', 0], [10, 'cloud-bed', 'blue', 0]] }
    localStorage.setItem('everyen-play-home:child-a', JSON.stringify({ layout: 2, owned: [], placed: {}, album: [shot] }))
    await render()
    const album = host.querySelector('section[aria-labelledby="play-home-guardian-album-title"]')!
    const figure = album.querySelector('figure')!
    expect(figure.getAttribute('aria-label')).toBe('My room photo: window, bed')
    expect(figure.querySelector('figcaption')?.textContent).toBe('My room · Day 9')
    expect([...figure.querySelectorAll('img')].map(img => img.getAttribute('src'))).toEqual(['/kids/home-moon-window.webp', '/kids/home-cloud-bed.webp'])
    expect(album.textContent).toContain('다른 아이와 견주거나 바깥으로 공유하지 않아요')
    expect(album.querySelector('a, button')).toBeNull()
    localStorage.clear()
  })
})
