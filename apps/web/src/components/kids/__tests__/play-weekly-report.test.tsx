// apps/web/src/components/kids/__tests__/play-weekly-report.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const track = vi.hoisted(() => vi.fn())
vi.mock('@/lib/analytics/client', () => ({ track }))
import { coachingTip, GrowthStages, PlayWeeklyReport, weeklyReportRows } from '../PlayWeeklyReport'
import type { KidsGuardianReport } from '@/app/kids/_data/rewards'

const period = (extra = {}) => ({ from: '2026-11-30', to: '2026-12-06', activeSeconds: 1260, completedCourses: 4, finishedBooks: 2, unitPasses: 1, exposedWords: ['sun', 'moon', 'star'], independentCorrectWords: ['sun'], ...extra })
const report = { today: period(), lastWeek: period(), currentWords: [], nextWords: ['red', 'blue'], exposureOnly: true } as KidsGuardianReport
let root: Root, host: HTMLDivElement
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); track.mockClear() })
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('weekly report', () => {
  it('shows the four-skill stages: done so far and the next stage name + one line, never a remaining count (14차)', () => {
    const growth = { skills: { listen: { total: 150, today: 0, week: 0 }, speak: { total: 12, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 250, today: 0, week: 0 } }, words: { known: 14, met: 20, next: 30, previous: 10 }, listening: { week: 50, lastWeek: null }, daysThisWeek: 2 }
    act(() => root.render(<GrowthStages growth={growth} />))
    const rows = [...host.querySelectorAll('tbody tr')].map(row => row.textContent)
    expect(rows).toEqual([
      '듣기3단계 · 줄기해 본 활동 모두\u00a0150번꽃처음 듣고 바로 알아듣는 일이 잦은 모습',
      '말하기2단계 · 새싹해 본 활동 모두\u00a012번줄기활동이 제법 쌓인 모습',
      '읽기1단계 · 씨앗해 본 활동 모두\u00a00번새싹활동이 하나둘 쌓인 모습',
      '쓰기5단계 · 열매해 본 활동 모두\u00a0250번마지막 단계예요',
    ])
    expect([...host.querySelectorAll('thead th')].map(th => th.textContent)).toEqual(['기능', '지금 단계', '지금까지 한 것', '다음 단계'])
    act(() => root.render(<GrowthStages growth={{ ...growth, selfMonthDays: { listen: 4, speak: 0, read: 2, write: 1 } }} />))
    const done = [...host.querySelectorAll('tbody tr td:nth-of-type(2)')].map(cell => [...cell.querySelectorAll('.play-weekly-stage-fact')].map(fact => fact.textContent))
    expect(done.map(cell => cell.map(fact => fact?.replace(/\u00a0/g, ' ')))).toEqual([['이번 달 스스로 들은 날 4일', '해 본 활동 모두 150번'], ['이번 달 스스로 말한 날 0일', '해 본 활동 모두 12번'], ['이번 달 스스로 읽은 날 2일', '해 본 활동 모두 0번'], ['이번 달 스스로 쓴 날 1일', '해 본 활동 모두 250번']])
    expect(host.textContent).not.toMatch(/번 더|더 하면|남은|남았|목표|까지 \d|%/)
  })
  it('reports once-remembered words with the words to meet again, and first-try reading only when measured', () => {
    const base = { skills: { listen: { total: 5, today: 0, week: 0 }, speak: { total: 5, today: 0, week: 0 }, read: { total: 5, today: 0, week: 0 }, write: { total: 5, today: 0, week: 0 } }, listening: { week: null, lastWeek: null }, daysThisWeek: 1 }
    act(() => root.render(<GrowthStages growth={{ ...base, words: { known: 10, learned: 35, fading: 25, met: 40, next: 60, previous: 30 }, reading: { week: 72, lastWeek: null } }} />))
    expect(host.querySelector('.play-weekly-note')?.textContent).toContain('기억한 낱말 35개(지금 바로 떠올리는 낱말 10개 · 다시 만날 낱말 25개).')
    expect(host.textContent).not.toContain('목표')
    expect(host.querySelector('.play-weekly-reading')?.textContent).toBe('읽기 한 번에 맞힘(도움 없이 첫 응답): 이번 주 72%')
    act(() => root.render(<GrowthStages growth={{ ...base, words: { known: 14, met: 20, next: 30, previous: 10 } }} />))
    expect(host.querySelector('.play-weekly-note')?.textContent).toContain('기억한 낱말 14개.') // 옛 저장값 = 지금 기억 수
    expect(host.querySelector('.play-weekly-reading')).toBeNull()
  })
  it('picks one coaching action from last week numbers', () => {
    const rows = weeklyReportRows(report, [])
    expect(coachingTip(rows, 0, 0)).toContain('하루 10분')
    expect(coachingTip(rows, 0, 0)).not.toContain('매일')
    expect(coachingTip(rows, 600, 2)).toContain('끝까지 들어 준')
    expect(coachingTip(rows, 600, 0)).toContain('이건 영어로 뭐였지')
    expect(coachingTip({ ...rows, exposed: [] }, 600, 0)).toContain('물건 찾기')
  })
  it('uses receipt numbers only and keeps exposure apart from independent answers', () => {
    const rows = weeklyReportRows(report, [{ word: 'moon', ko: '달', correct: true, at: 'x' }, { word: 'star', ko: '별', correct: false, at: 'y' }])
    expect(rows.stats.map(s => s.value)).toEqual(['21분', '4개', '2권', '1개'])
    expect(rows.independent).toEqual(['sun'])
    expect(rows.exposed).toEqual(['moon', 'star'])
    expect([rows.reviewed, rows.reviewedCorrect]).toEqual([2, 1])
    expect(weeklyReportRows({ ...report, lastWeek: period({ activeSeconds: 0 }) }, []).stats[0].value).toBe('기록 없음')
  })
  it('prints only the report and records the guardian action', () => {
    const print = vi.fn(); window.print = print
    act(() => root.render(<PlayWeeklyReport name="하늘" report={report} />))
    expect(host.textContent).toContain('하늘의 지난주 리포트')
    act(() => host.querySelector<HTMLButtonElement>('.play-weekly-print')!.click())
    expect(print).toHaveBeenCalledOnce()
    expect(document.documentElement.dataset.playPrint).toBe('weekly')
    expect(document.querySelector('#play-print-root .play-weekly-report')).not.toBeNull()
    act(() => { window.dispatchEvent(new Event('afterprint')) })
    expect(document.documentElement.dataset.playPrint).toBeUndefined()
    expect(document.querySelector('#play-print-root')).toBeNull()
    expect(track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'guardian_report', activity: 'none' } })
  })
  it('adds a coaching line for the skill that grew least this week', () => {
    const growth = { skills: { listen: { total: 30, today: 0, week: 6 }, speak: { total: 5, today: 0, week: 1 }, read: { total: 30, today: 0, week: 6 }, write: { total: 30, today: 0, week: 6 } }, words: { known: 4, met: 10, next: 10, previous: 0 }, listening: { week: 80, lastWeek: null }, daysThisWeek: 3 } as never
    act(() => root.render(<PlayWeeklyReport name="하늘" report={report} growth={growth} />))
    const line = host.querySelector('.play-weekly-coach[data-skill]')
    expect(line?.getAttribute('data-skill')).toBe('speak')
    expect(line?.textContent).toContain('말하기도 함께 해 볼 수 있어요')
    expect(line?.textContent).not.toMatch(/가장|적었|보다/)
  })
})
