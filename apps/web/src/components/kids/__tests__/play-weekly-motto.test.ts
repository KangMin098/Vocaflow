// apps/web/src/components/kids/__tests__/play-weekly-motto.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import { mottoCells } from '../PlayWeeklyReport'
import { mottoCounts } from '@/app/kids/_data/rewards'

const base = { from: '2026-12-07', to: '2026-12-13', activeSeconds: 0, completedCourses: 0, finishedBooks: 0, unitPasses: 0, exposedWords: [], independentCorrectWords: [] }

describe('guardian four cells', () => {
  it('says 아직 재지 않아요 when unmeasured', () => {
    expect(mottoCells(base).map(c => c.value)).toEqual(Array(4).fill('아직 재지 않아요'))
    expect(mottoCells(base).map(c => c.label)).toEqual(['처음 듣고 이해한 것', '혼자 읽은 책', '스스로 말한 문장', '스스로 쓴 문장'])
  })
  it('shows counts, including 0, when measured', () => {
    const cells = mottoCells({ ...base, motto: { listen: 3, read: 1, speak: 0, write: null } })
    expect(cells.map(c => c.value)).toEqual(['3개', '1권', '0개', '아직 재지 않아요'])
  })
  it('mottoCounts aggregates events within the period, null without a source', () => {
    const inRange = (at: string) => at >= '2026-12-07' && at < '2026-12-14'
    expect(mottoCounts(undefined, inRange)).toEqual({ listen: null, read: null, speak: null, write: null })
    expect(mottoCounts([{ skill: 'read', at: '2026-12-08' }, { skill: 'read', at: '2026-12-20' }, { skill: 'speak', at: '2026-12-09' }], inRange)).toEqual({ listen: 0, read: 1, speak: 1, write: 0 })
  })
})
