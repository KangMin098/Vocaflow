// apps/web/src/components/csat/theater/__tests__/apply-criterion.test.tsx
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { CriterionView } from '@/lib/csat/criteria/my-criteria'

import { ApplyCriterionCard, ApplyOutcomeNote, applyOutcomeLine } from '../ApplyCriterion'

const c: CriterionView = { tag: 't', text: '빈칸은 앞뒤 재진술에서 찾는다', original: null, conditions: '', limit: '', sources: [] }

describe('적용 단계 — 기준 카드 · 결과 한 줄', () => {
  it('판단 전 카드는 「방금 담은 기준」 과 기준 한 줄 · 출발 문항을 보인다(단추 없음)', () => {
    const html = renderToStaticMarkup(<ApplyCriterionCard criterion={c} srcLabel="2026수능 31번" />)
    expect(html).toContain('data-testid="apply-criterion"')
    expect(html).toContain('방금 담은 기준을 여기서 써 보세요')
    expect(html).toContain(c.text)
    expect(html).toContain('2026수능 31번에서 담은 기준')
    expect(html).toContain('break-keep')
    expect(html).not.toContain('<button')
  })

  it('맞히면 통했어요, 틀리면 어디서 갈렸는지 말한다', () => {
    expect(applyOutcomeLine({ isCorrect: true, evidenceMatch: true }).head).toBe('기준이 통했어요')
    const miss = applyOutcomeLine({ isCorrect: false, evidenceMatch: false })
    expect(miss.worked).toBe(false)
    expect(miss.head).toBe('이번엔 안 통했어요')
    expect(miss.where).toContain('어디서 갈렸나')
    expect(miss.where).toContain('근거')
    expect(applyOutcomeLine({ isCorrect: false, evidenceMatch: true }).where).toContain('선지')
    expect(applyOutcomeLine({ isCorrect: false, evidenceMatch: null }).where).toContain('어디서 갈렸나')
  })

  it('결과 줄은 상태 알림이고 정답 번호를 싣지 않는다', () => {
    const html = renderToStaticMarkup(<ApplyOutcomeNote outcome={{ isCorrect: false, evidenceMatch: null }} criterion={c} />)
    expect(html).toContain('role="status"')
    expect(html).toContain('data-worked="false"')
    expect(html).toContain('이번엔 안 통했어요')
    expect(html).not.toMatch(/정답 [①②③④⑤]/)
  })

  it('극장은 transfer 단계에서만 기준을 읽고, 결과 줄은 제출 응답(judged) 뒤에만 그린다', () => {
    const src = readFileSync(join(__dirname, '..', 'AnalysisTheater.tsx'), 'utf8')
    expect(src).toMatch(/judge\?\.phase === 'transfer'\) setApplyCriterion\(criteriaForItem\(record\.formulas/)
    expect(src).toMatch(/\{judging && applyCriterion \? <ApplyCriterionCard/)
    expect(src).toMatch(/\{judged && v2 && judge\?\.phase === 'transfer' && applyCriterion \? <ApplyOutcomeNote/)
  })
})
