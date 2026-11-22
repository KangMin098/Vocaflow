// apps/web/src/components/csat/theater/__tests__/CauseProbe.test.tsx
//
// 놓친 곳 따라가 보기 — 첫 화면에는 미니 문항의 물음 · 보기만 있고 정답 · 단서 글 · 점수가 없다. 건너뛰기는 늘 열려 있다.
// 확신도 칸은 분석 화면 안의 처음 판단에만 서고, 시험 기록에서 온 판단 · 적용 · 재확인에는 서지 않는다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { ProbeView } from '@/lib/csat/cause-probe/availability'

import { CauseProbe } from '../CauseProbe'
import { JudgeFirst } from '../JudgeFirst'

const noop = () => {}
const probe: ProbeView = {
  minis: [
    { probeId: 'X#31|stem|-', kind: 'stem', stem: '이 문항이 고르라고 하는 것은?', options: ['맞지 않는 것 하나', '맞는 것 하나', '주제'], sentence: null },
    { probeId: 'X#31|sentence|-', kind: 'sentence', stem: '3번 문장의 뜻과 같은 것은?', options: ['가', '나', '다', '라'], sentence: 3 },
  ],
  hintSteps: 4,
}
const html = (p: Partial<Parameters<typeof CauseProbe>[0]> = {}) =>
  renderToStaticMarkup(<CauseProbe probe={probe} wrongChoice={2} send={async () => ({ ok: true })} onFinish={noop} finishing={false} finishError={null} {...p} />)
const tag = (h: string, testid: string) => h.match(new RegExp(`<button[^>]*data-testid="${testid}"[^>]*>`))?.[0] ?? ''

describe('CauseProbe', () => {
  it('삽입 · 배열 미니는 내가 고른 자리의 앞뒤 문장을 이음 띠로 보인다', () => {
    const seamProbe: ProbeView = { minis: [{ probeId: 'X#38|contrast|2', kind: 'contrast', stem: '고른 자리의 앞 문장과 뒤 문장은 이어지나요?', options: ['이어진다', '끊긴다'], sentence: null, seam: { before: 4, after: 5 } }], hintSteps: 0 }
    const h = html({ probe: seamProbe })
    expect(h).toContain('data-testid="probe-seam"')
    expect(h).toContain('앞뒤 문장 이음')
    expect(h).toContain('앞 문장 4번')
    expect(h).toContain('뒤 문장 5번')
    expect(html()).not.toContain('probe-seam')
  })

  it('첫 미니 문항의 물음과 보기만 선다 — 확인은 고르기 전에 잠기고 건너뛰기는 열려 있다', () => {
    const h = html()
    expect(h).toContain('data-stage="mini"')
    expect(h).toContain('이 문항이 고르라고 하는 것은?')
    expect(h.match(/data-testid="probe-option-/g)).toHaveLength(3)
    expect(h).not.toContain('3번 문장의 뜻과 같은 것은?') // 다음 미니 문항은 아직 없다
    expect(tag(h, 'probe-submit')).toContain('disabled')
    expect(tag(h, 'probe-skip')).not.toContain('disabled')
    expect(h).toContain('건너뛰고 대조 보기')
  })

  it('정답 표시 · 단서 · 점수 · 학습자를 판정하는 말이 없다', () => {
    const h = html()
    expect(h).not.toMatch(/data-state=|probe-hints|probe-mini-result/)
    expect(h).not.toMatch(/점수|정답률|맞은 개수|취약|약점|부족|수준|실력|\d+\s*\/\s*\d+\s*(문항|개)\s*정답/)
  })

  it('머리말은 그 문항에서 있었던 일만 말한다 — 응답지에서 온 오답은 「시험에서 고른」', () => {
    expect(html()).toContain('방금 고른 ② 은 정답이 아니에요')
    expect(html({ fromExam: true })).toContain('시험에서 고른 ② 은 정답이 아니에요')
  })

  it('미니 문항이 없고 단서만 있으면 다시 고르기부터 선다(선지 번호 다섯 · 단서 없음)', () => {
    const h = html({ probe: { minis: [], hintSteps: 4 } })
    expect(h).toContain('data-stage="retry"')
    expect(h.match(/data-testid="probe-retry-\d"/g)).toHaveLength(5)
    expect(h).not.toContain('probe-hints')
  })
})

describe('JudgeFirst — 확신도 칸', () => {
  const judge = (p: Partial<Parameters<typeof JudgeFirst>[0]> = {}) => renderToStaticMarkup(<JudgeFirst sentences={[40, 80]} pending={false} error={null} onSubmit={noop} onSkip={noop} {...p} />)
  it('처음 판단에는 세 낱말이 서고(고르지 않아도 확정할 수 있다), 응답지에서 온 판단 · 적용 · 재확인에는 서지 않는다', () => {
    const h = judge()
    for (const v of ['sure', 'unsure', 'guess']) expect(h).toContain(`data-testid="judge-confidence-${v}"`)
    expect(h).toContain('고르지 않아도 돼요')
    expect(judge({ examChoice: 3 })).not.toContain('judge-confidence-')
    expect(judge({ phase: 'transfer' })).not.toContain('judge-confidence-')
    expect(judge({ phase: 'delayed' })).not.toContain('judge-confidence-')
  })
})
