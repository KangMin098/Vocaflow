// apps/web/src/components/spellforge/__tests__/visible-input-focus.test.tsx
// T-0349 — 목표보다 길게 친 글자도 전부 보이고(정오 신호 없음), 숨은 「정답 확인」은 Tab 정지점 · 낭독 대상이 아니다.
// 실제 키보드 · 초점 측정은 output/claude-team/spellforge-visible-input/ 의 HTTP 하네스(기준선 fee32907d · 수정 후)가 본다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { InputSlots } from '../InputSlots'
import { ConfirmButton } from '../ConfirmButton'

const slots = (input: string, mode: 'realtime' | 'delayed' = 'delayed', isHintActive = false) =>
  renderToStaticMarkup(<InputSlots target="cat" input={input} mode={mode} isHintActive={isHintActive} isSuccess={false} />)

describe('S1 넘친 입력도 보인다', () => {
  it.each(['delayed', 'realtime'] as const)('%s: "catxy" 의 x · y 가 넘친 칸으로 보이고 정오 색이 없다', (mode) => {
    const html = slots('catxy', mode)
    expect(html.match(/data-testid="sf-slot-overflow"/g)).toHaveLength(2)
    expect(html).toContain('aria-label="넘친 글자 1, 입력: x"')
    expect(html).toContain('aria-label="넘친 글자 2, 입력: y"')
    const over = html.slice(html.indexOf('sf-slot-overflow'))
    expect(over).not.toMatch(/slot-(correct|error)/)
  })
  it('목표 길이 이하면 넘친 칸이 없다 · 입력을 고치지 않는다(대문자 · 공백 그대로)', () => {
    expect(slots('ca')).not.toContain('sf-slot-overflow')
    expect(slots('cat')).not.toContain('sf-slot-overflow')
    expect(slots('catX ')).toContain('aria-label="넘친 글자 1, 입력: X"')
    expect(slots('catX ')).toContain('aria-label="넘친 글자 2, 입력:  "')
  })
  it('힌트 중에도 넘친 글자는 그대로', () => {
    expect(slots('catx', 'delayed', true)).toContain('aria-label="넘친 글자 1, 입력: x"')
  })
})

describe('S2 숨은 정답 확인 단추', () => {
  it('visible=false: disabled · tabIndex -1 · aria-hidden, 40% 로 되살아나지 않는다', () => {
    const html = renderToStaticMarkup(<ConfirmButton visible={false} disabled={false} onClick={() => {}} />)
    expect(html).toContain('disabled=""')
    expect(html).toContain('tabindex="-1"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('opacity-0')
    expect(html).not.toContain('!opacity-40')
  })
  it('visible=true: 초점 가능 · 보이는 focus-visible outline · 44px', () => {
    const html = renderToStaticMarkup(<ConfirmButton visible disabled={false} onClick={() => {}} />)
    expect(html).not.toContain('disabled=""')
    expect(html).not.toContain('tabindex')
    expect(html).not.toContain('aria-hidden')
    expect(html).toContain('focus-visible:outline-2')
    expect(html).toContain('min-h-[44px]')
  })
  it('visible=true · 빈 입력이면 기존처럼 disabled + 40%', () => {
    const html = renderToStaticMarkup(<ConfirmButton visible disabled onClick={() => {}} />)
    expect(html).toContain('disabled=""')
    expect(html).toContain('!opacity-40')
  })
})
