// apps/web/src/components/kids/__tests__/play-guardian-scope.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PlayGuardianScope } from '../PlayGuardianScope'
import type { GuardianScopeReport } from '@/app/kids/_data/scope-actions'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
const text = (id: string) => host.querySelector(`[data-testid="${id}"]`)?.textContent ?? ''

describe('PlayGuardianScope (P1·P2·P3·P5)', () => {
  it('without enough evidence shows 「아직 재지 않음」, a closed open sea, and no next-app verdict', async () => {
    const report: GuardianScopeReport = { reading: null, school: null, openSea: { open: false, reason: 'no-books' }, nextApp: { show: false, because: 'grade-unknown' }, rereads: 0, schoolGrade: null }
    await act(async () => root.render(<PlayGuardianScope load={async () => report} />))
    expect(text('scope-reading')).toBe('아직 재지 않음')
    expect(text('scope-school')).toBe('아직 재지 않음')
    expect(text('scope-rereads')).toBe('아직 없어요')
    expect(text('scope-sea')).toContain('곧 열려요')
    expect(text('scope-next')).toContain('아직 판정하지 않아요')
    expect(host.querySelector('a[href], button')).toBeNull()
    expect((host.querySelector('#kids-scope-grade') as HTMLSelectElement).disabled).toBe(true) // saveGrade 없으면 고를 수 없음 // exportCarry 없으면 버튼 없음
    // P1 현실선 나이대: 일곱 구역(섬 1~6 + 열린 바다)
    expect(host.querySelectorAll('tbody tr[data-zone]')).toHaveLength(7)
    // 네 구간(PLAY_METHOD_ALIGNMENT §3.1) · 끝 지점은 근거 원천이 없어 「아직 재지 않음」
    expect([...host.querySelectorAll('[data-testid="scope-stages"] tbody tr')].map(row => row.getAttribute('data-stage'))).toEqual(['가', '나', '다', '라'])
    expect(host.querySelector('[aria-current]')).toBeNull()
    expect(text('scope-end-point')).toBe('아직 재지 않음')
    expect(host.textContent).toContain('5세~초4')
    expect(host.textContent).toContain('보통 5~6세')
    expect(host.textContent).not.toMatch(/더 빨리|일찍 시작한 아이/) // 14차: 다른 아이와 견주지 않는다
    expect(host.textContent).not.toMatch(/초6|공교육/)
  })
  it('with records shows stage names and the measured share only', async () => {
    const report: GuardianScopeReport = { reading: [{ stage: 'alone', storyLevel: 2 }, { stage: 'listen', storyLevel: null }], school: { known: 120, total: 789, share: 15.2 }, openSea: { open: true, books: 4 }, nextApp: { show: true, because: 'island6' }, rereads: 2, schoolGrade: 3 }
    await act(async () => root.render(<PlayGuardianScope load={async () => report} />))
    expect(text('scope-reading')).toBe('혼자 읽는 단계(책 2단계까지) · 듣는 단계')
    expect(text('scope-rereads')).toContain('2번')
    expect(text('scope-school')).toContain('789개 가운데 120개(15.2%)')
    expect(text('scope-sea')).toContain('4권')
    expect(text('scope-next')).toContain('권유')
  })
  it('marks the current stage and the end-point reading when measured', async () => {
    const report: GuardianScopeReport = { reading: null, school: null, openSea: { open: false, reason: 'no-books' }, nextApp: { show: false, because: 'not-yet' }, rereads: 0, schoolGrade: 2, stage: '다', endPoint: { reached: false, days: 3, passedDays: 1 } }
    await act(async () => root.render(<PlayGuardianScope load={async () => report} />))
    expect(host.querySelector('[aria-current="step"]')?.getAttribute('data-stage')).toBe('다')
    expect(host.querySelector('[aria-current="step"]')?.textContent).toContain('읽기 시작')
    expect(text('scope-end-point')).toBe('최근 3날 가운데 1날 넘었어요')
  })
})

describe('PlayGuardianScope 들고 갈 것 저장', () => {
  it('누르면 내보내기를 한 번 부르고 실패하면 알린다', async () => {
    const report: GuardianScopeReport = { reading: null, school: null, openSea: { open: false, reason: 'no-books' }, nextApp: { show: false, because: 'grade-unknown' }, rereads: 0, schoolGrade: null }
    let calls = 0
    await act(async () => root.render(<PlayGuardianScope load={async () => report} exportCarry={async () => { calls++; throw new Error('x') }} />))
    const button = [...host.querySelectorAll('button')].find(b => b.textContent === '배운 기록 파일로 저장')!
    await act(async () => { button.click() })
    expect(calls).toBe(1)
    expect(host.textContent).toContain('저장하지 못했어요')
  })
})

describe('PlayGuardianScope 학년 고르기', () => {
  it('고르면 저장을 부르고, 빈 값은 null 로 지운다', async () => {
    const report: GuardianScopeReport = { reading: null, school: null, openSea: { open: false, reason: 'no-books' }, nextApp: { show: false, because: 'grade-unknown' }, rereads: 0, schoolGrade: null }
    const saved: (number | null)[] = []
    await act(async () => root.render(<PlayGuardianScope load={async () => report} saveGrade={async g => { saved.push(g) }} />))
    const select = host.querySelector('#kids-scope-grade') as HTMLSelectElement
    await act(async () => { select.value = '2'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    await act(async () => { select.value = ''; select.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(saved).toEqual([2, null])
    expect(host.textContent).toContain('저장했어요')
  })
})
