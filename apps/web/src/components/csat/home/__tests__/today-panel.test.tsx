// apps/web/src/components/csat/home/__tests__/today-panel.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import type { CsatToday } from '@/lib/csat/map/today-load'

import { TodayPanel } from '../TodayPanel'

const ok = (over: Partial<Extract<CsatToday, { status: 'ok' }>> = {}): CsatToday => ({ status: 'ok', starter: null, rows: [], counts: { review: 0, contrast: 0, apply: 0, step: 0 }, waiting: { review: 0, apply: 0 }, nextReviewAt: null, goalGap: null, reassess: null, ...over })
const html = (t: CsatToday) => renderToStaticMarkup(<TodayPanel today={t} />)

describe('오늘 할 일 패널', () => {
  it('순서대로 한 줄씩 — 첫 줄이 지금 할 것, 종류는 글로 적는다', () => {
    const h = html(ok({ rows: [
      { kind: 'review', href: '/csat/item/2023-31?phase=delayed&src=2024-31', title: '2023학년도 수능 31번', sub: '빈칸 추론' },
      { kind: 'contrast', href: '/csat/item/2024-32', title: '2024학년도 수능 32번', sub: '빈칸 추론' },
      { kind: 'step', href: '/csat/diagnosis?tab=map', title: '중심 의미', sub: '바로잡기' },
    ] }))
    expect(h).toContain('data-state="list"')
    expect(h).toContain('오늘 할 일 3')
    expect(h.indexOf('다시 확인하기')).toBeLessThan(h.indexOf('틀린 문항 대조하기'))
    expect(h.indexOf('틀린 문항 대조하기')).toBeLessThan(h.indexOf('학습 항목 이어 가기'))
    expect(h).toContain('href="/csat/item/2023-31?phase=delayed&amp;src=2024-31"')
    expect((h.match(/data-first="true"/g) ?? []).length).toBe(1)
  })
  it('처음이면 시작 묶음 — 문항 수는 실제 수', () => {
    const h = html(ok({ starter: { short: false, items: [{ href: '/csat/item/2024-20', title: '2024학년도 수능 20번', sub: '필자 주장' }, { href: '/csat/item/2023-31', title: '2023학년도 수능 31번', sub: '빈칸 추론' }] } }))
    expect(h).toContain('data-state="starter"')
    expect(h).toContain('혼자 풀어 볼 2문항')
    expect(h).toContain('id="csat-today"')
    expect(h).not.toContain('처음이라면')
    expect(h).toContain('시험 답안 넣기')
  })
  it('묶음을 못 채웠으면 그렇다고 말한다', () => {
    expect(html(ok({ starter: { short: true, items: [] } }))).toContain('아직 다 채우지 못했어요')
  })
  it('할 일이 없으면 다음 다시 확인 날짜, 열 문항이 없는 일은 자료 준비 중으로', () => {
    const h = html(ok({ nextReviewAt: '2026-11-17T01:00:00.000Z', waiting: { review: 1, apply: 2 } }))
    expect(h).toContain('data-state="empty"')
    expect(h).toContain('11월 17일')
    expect(h).toContain('3개는 같은 유형의 안 본 문항이 없어 자료 준비 중')
  })
  it('못 읽었으면 「없음」이 아니라 못 읽었다고 말한다 · 보류 기록 학습자에게는 싣지 않는다', () => {
    const h = html({ status: 'error' })
    expect(h).toContain('불러오지 못했어요')
    expect(h).not.toContain('할 차례인 문항이 없어요')
    expect(html({ status: 'held' })).toBe('')
  })
  it('목표와 남은 점수 — 사실만(목표 · 최근 원점수 · 차이)', () => {
    const latest = { label: '2026학년도 9월 모의평가', takenAt: '2025-09-03', raw: 83 }
    expect(html(ok({ goalGap: { goalSet: true, goal: 90, latest, remaining: 7 } }))).toContain('남은 점수 <b>7점</b>')
    expect(html(ok({ goalGap: { goalSet: true, goal: 80, latest, remaining: 0 } }))).toContain('목표 점수에 닿았어요')
    expect(html(ok({ goalGap: { goalSet: true, goal: 90, latest: null, remaining: null } }))).toContain('남은 점수는 아직 몰라요')
    expect(html(ok({ goalGap: { goalSet: false, goal: 90, latest, remaining: null } }))).toContain('목표 정하기')
  })
  it('내부 용어 · 정답률 숫자가 없다', () => {
    const h = html(ok({ rows: [{ kind: 'apply', href: '/csat/item/2023-33?phase=transfer&src=2024-33', title: '2023학년도 수능 33번', sub: '빈칸 추론' }] }))
    for (const word of ['TASK', 'Workspace', 'PLAN', 'E2', 'R5', '%']) expect(h).not.toContain(word)
  })
  it('어휘 부담이 큰 지문은 줄 끝에 글로 알린다(없으면 아무것도 붙이지 않는다)', () => {
    const row = { kind: 'apply' as const, href: '/csat/item/M2609-31?phase=transfer&src=2024-33', title: '2026학년도 9월 모의평가 31번', sub: '빈칸' }
    expect(html(ok({ rows: [{ ...row, vocabFirst: true }] }))).toContain('이 지문은 어휘부터')
    expect(html(ok({ rows: [row] }))).not.toContain('어휘부터')
  })
})
