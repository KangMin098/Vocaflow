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
    const report: GuardianScopeReport = { reading: null, school: null, openSea: { open: false, reason: 'no-books' }, nextApp: { show: false, because: 'grade-unknown' } }
    await act(async () => root.render(<PlayGuardianScope load={async () => report} />))
    expect(text('scope-reading')).toBe('아직 재지 않음')
    expect(text('scope-school')).toBe('아직 재지 않음')
    expect(text('scope-sea')).toContain('곧 열려요')
    expect(text('scope-next')).toContain('아직 판정하지 않아요')
    expect(host.querySelector('a[href], button')).toBeNull()
    // P1 현실선 나이대: 일곱 구역(섬 1~6 + 열린 바다)
    expect(host.querySelectorAll('tbody tr')).toHaveLength(7)
    expect(host.textContent).toContain('보통 5~6세')
    expect(host.textContent).not.toMatch(/초6|공교육/)
  })
  it('with records shows stage names and the measured share only', async () => {
    const report: GuardianScopeReport = { reading: [{ stage: 'alone', storyLevel: null }, { stage: 'listen', storyLevel: null }], school: { known: 120, total: 789, share: 15.2 }, openSea: { open: true, books: 4 }, nextApp: { show: true, because: 'island6' } }
    await act(async () => root.render(<PlayGuardianScope load={async () => report} />))
    expect(text('scope-reading')).toBe('혼자 읽는 단계 · 듣는 단계')
    expect(text('scope-school')).toContain('789개 가운데 120개(15.2%)')
    expect(text('scope-sea')).toContain('4권')
    expect(text('scope-next')).toContain('권유')
  })
})
