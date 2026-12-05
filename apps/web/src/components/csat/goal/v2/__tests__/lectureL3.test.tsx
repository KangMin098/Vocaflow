// apps/web/src/components/csat/goal/v2/__tests__/lectureL3.test.tsx
// 길 강의 L3 — 값은 길 그림과 같은 자료에서 · 길 그림이 강의 대상(길 · 1번 자리 · 까닭)을 실제로 그린다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import { evidenceFixture } from '../../../../../../../../scripts/design/fixtures/goal-evidence'
import { lectureL3 } from '@/lib/csat/lecture/guide-scripts'
import { validateGuideLecture } from '@/lib/csat/lecture/validate'
import { guideSceneDataOf } from '../../scene/scene-data'
import { GuideSceneV2, l3Of } from '../GuideSceneV2'

describe('L3 값과 대상', () => {
  it('실제 길 자료: 채운/남은 수가 길 그림의 수 · 1번 자리 · 강의가 검사를 통과', () => {
    const f = evidenceFixture()
    const data = guideSceneDataOf(f.view, f.goal, f.bank, f.sheets)
    const r = l3Of(f.view, f.goal, f.bank, f.sheets, data.missing[0]?.id ?? null)
    expect(r).not.toBeNull()
    expect(r!.values.missing).toBe(data.missing.length)
    expect(r!.values.stable).toBe(f.model.stable.length)
    expect(r!.values.cellId).toBe(data.missing[0].id)
    expect(validateGuideLecture(lectureL3(r!.values), r!.present).issues).toEqual([])
  })
  it('오늘 걸음의 자리가 길의 1번과 다르면 강의를 내지 않는다', () => {
    const f = evidenceFixture()
    expect(l3Of(f.view, f.goal, f.bank, f.sheets, 'not-this-cell')).toBeNull()
  })
  it('길 그림이 길 · 1번 자리에 강의 표식을 단다', () => {
    const f = evidenceFixture()
    const data = guideSceneDataOf(f.view, f.goal, f.bank, f.sheets)
    const html = renderToStaticMarkup(<GuideSceneV2 view={f.view} goal={f.goal} bank={f.bank} sheets={f.sheets} onBook={() => {}} />)
    expect(html).toContain('data-lecture-target="goal:path goal:rows"')
    expect(html).toContain(`data-lecture-target="goal:cell:${data.missing[0].id}"`)
  })
})
