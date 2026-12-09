// apps/web/src/components/kids/__tests__/play-weekly-report.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const track = vi.hoisted(() => vi.fn())
vi.mock('@/lib/analytics/client', () => ({ track }))
import { PlayWeeklyReport, weeklyReportRows } from '../PlayWeeklyReport'
import type { KidsGuardianReport } from '@/app/kids/_data/rewards'

const period = (extra = {}) => ({ from: '2026-11-30', to: '2026-12-06', activeSeconds: 1260, completedCourses: 4, finishedBooks: 2, unitPasses: 1, exposedWords: ['sun', 'moon', 'star'], independentCorrectWords: ['sun'], ...extra })
const report = { today: period(), lastWeek: period(), currentWords: [], nextWords: ['red', 'blue'], exposureOnly: true } as KidsGuardianReport
let root: Root, host: HTMLDivElement
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); track.mockClear() })
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('weekly report', () => {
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
})
