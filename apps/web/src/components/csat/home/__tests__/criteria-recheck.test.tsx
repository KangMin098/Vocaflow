// apps/web/src/components/csat/home/__tests__/criteria-recheck.test.tsx
// 기준 카드 · 내 기준 모아 보기 · 오늘 다시 볼 것 — 정적 렌더(react-dom/server)로 처음 값 · 링크 · 빈 상태 · 글자 표시를 잰다
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { CriterionCard } from '@/components/csat/theater/CriterionCard'
import type { Criterion } from '@/lib/csat/attempts/criterion'

import { CriteriaBody } from '../CriteriaScreen'
import { RecheckPanel } from '../RecheckPanel'

const c: Criterion = { source: 'item', label: '이 문항의 기준', statement: '주장은 반복된다', when: ['통하는 때'], whenNot: ['안 통하는 때'] }

describe('CriterionCard', () => {
  it('기준 · 조건 · 원문을 처음 값으로 둔 고쳐 쓰기 입력 · 담기 버튼', () => {
    const html = renderToStaticMarkup(<CriterionCard criterion={c} kept={false} onKeep={() => {}} />)
    expect(html).toContain('통하는 때')
    expect(html).toContain('안 통하는 때')
    expect(html).toMatch(/<textarea[^>]*data-testid="criterion-mine"[^>]*>주장은 반복된다<\/textarea>/)
    expect(html).toContain('<label')
    expect(html).toContain('내 기준에 담기')
  })
  it('담은 뒤 입력을 닫고 모아 보기 링크', () => {
    const html = renderToStaticMarkup(<CriterionCard criterion={c} kept onKeep={() => {}} />)
    expect(html).not.toContain('<textarea')
    expect(html).toContain('href="/csat/criteria"')
    expect(html).toContain('내 기준에 담았어요')
  })
})

describe('CriteriaBody', () => {
  it('빈 상태', () => {
    const html = renderToStaticMarkup(<CriteriaBody state={{ status: 'ok', formulas: [] }} typeNames={{}} />)
    expect(html).toContain('data-testid="criteria-empty"')
    expect(html).toContain('href="/csat#csat-today"')
    expect(html).toContain('한 바퀴의 기준 단계에서 담으면 여기 쌓여요')
  })
  it('유형 묶음 · 고쳐 쓴 글 · 출처 링크', () => {
    const html = renderToStaticMarkup(<CriteriaBody state={{ status: 'ok', formulas: [{ tag: 't', text: '원문', type: 'A', sources: ['2026#31'], from: 'theater', mine: '내 말' }] }} typeNames={{ A: '빈칸' }} />)
    expect(html).toContain('빈칸 · 1')
    expect(html).toContain('data-testid="criteria-dist"')
    expect(html).toContain('담은 기준 1개')
    expect(html).toContain('내 말')
    expect(html).toContain('원문: 원문')
    expect(html).toContain('href="/csat/item/2026-31"')
  })
  it('서버 사본을 못 읽은 빈 기기 기록을 기준 없음으로 확정하지 않는다', () => {
    const html = renderToStaticMarkup(<CriteriaBody state={{ status: 'ok', formulas: [], unavailable: true }} typeNames={{}} />)
    expect(html).not.toContain('data-testid="criteria-empty"')
    expect(html).toContain('이 기기의 기록만 보여요')
    expect(html).toContain('href="/csat/criteria"')
  })
})

describe('RecheckPanel', () => {
  it('N · phase=delayed 링크 · 점 줄을 글자로도', () => {
    const html = renderToStaticMarkup(
      <RecheckPanel
        due={[{ itemRef: '2026#31', typeId: 'A', dueAt: '2026-11-21T00:00:00Z', reason: 'wrong', href: '/csat/item/2025-31?phase=delayed&src=2026-31' }, { itemRef: '2026#40', typeId: 'A', dueAt: '2026-11-21T00:00:00Z', reason: 'wrong', href: null }]}
        trail={[{ itemRef: '2025#1', correct: true, at: 'x' }, { itemRef: '2025#2', correct: false, at: 'y' }]}
        typeNames={{ A: '빈칸' }}
      />,
    )
    expect(html.replace(/<!-- -->/g, '')).toContain('오늘 다시 볼 것 2')
    expect(html).toContain('href="/csat/item/2025-31?phase=delayed&amp;src=2026-31"')
    expect(html).toContain('같은 유형 문항이 아직 없어요')
    expect(html).toContain('맞음')
    expect(html).toContain('틀림')
    expect(html).toContain('처음에 틀린 문항')
  })
  it('아무것도 없으면 그리지 않는다', () => {
    expect(renderToStaticMarkup(<RecheckPanel due={[]} trail={[]} typeNames={{}} />)).toBe('')
  })
})
