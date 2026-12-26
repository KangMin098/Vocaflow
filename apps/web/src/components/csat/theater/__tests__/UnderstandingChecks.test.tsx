// apps/web/src/components/csat/theater/__tests__/UnderstandingChecks.test.tsx
//
// 이해 확인 · 비교 쌍(M4) — 정답 번호를 다시 묻지 않는다 · 선택 참여 · 지난 결과 표시 · 비교 쌍이 없으면 칸이 없다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { CheckAttempt } from '@/lib/csat/dissect'
import type { UnderstandingCheck } from '@/lib/csat/understanding-check'
import { ComparePairs } from '../ComparePairs'
import { UnderstandingChecks } from '../UnderstandingChecks'

const checks: UnderstandingCheck[] = [
  { kind: 'evidence', sentenceCount: 5, correct: [3] },
  { kind: 'lure', choice: 2, options: ['반대 진술', '부분 사실', '무관', '범위 과대'], correct: '부분 사실' },
]
const noop = () => {}

describe('등록된 근거 위치 — 이해 확인이 끝난 뒤 명시적으로 보기', () => {
  const saved = (revealed = false): CheckAttempt[] => [
    { id: 'saved', item: '2026#22', kind: 'evidence', correct: !revealed, tries: revealed ? 2 : 1, revealed, at: 1, afterExplanation: true },
  ]

  it.each([false, true])('지난 결과(revealed=%s)는 새 선택 없이 등록된 근거만 제공하고 렌더만으로 이동·기록하지 않는다', (revealed) => {
    const onLocate = vi.fn(() => true)
    const onRecord = vi.fn()
    const html = renderToStaticMarkup(
      <UnderstandingChecks itemId="2026#22" checks={[checks[0]]} saved={saved(revealed)} onRecord={onRecord} onLocate={onLocate} locateBinding="current-map" />,
    )
    expect(html).toContain('aria-label="등록된 근거 문장 위치"')
    expect(html).toContain('등록된 근거 4번 문장 지도에서 보기')
    expect(html).not.toContain('data-testid="check-locate"')
    expect(html).not.toContain('선택한 4번 문장')
    expect(onLocate).not.toHaveBeenCalled()
    expect(onRecord).not.toHaveBeenCalled()
  })

  it('유효한 0 기반 정수만 중복 없이 입력 순서대로 1 기반 이름으로 제공한다', () => {
    const evidence: UnderstandingCheck = { kind: 'evidence', sentenceCount: 5, correct: [3, 1, 3, -1, 5, 1.5, Number.NaN, 0, 4] }
    const html = renderToStaticMarkup(
      <UnderstandingChecks itemId="2026#22" checks={[evidence]} saved={saved(true)} onRecord={noop} onLocate={() => true} locateBinding="current-map" />,
    )
    const labels = [...html.matchAll(/data-testid="check-reference-locate"[^>]*>([^<]*)</g)].map((match) => match[1])
    expect(labels).toEqual([
      '등록된 근거 4번 문장 지도에서 보기',
      '등록된 근거 2번 문장 지도에서 보기',
      '등록된 근거 1번 문장 지도에서 보기',
      '등록된 근거 5번 문장 지도에서 보기',
    ])
  })

  it('결과가 없거나 복습으로 지난 결과를 초기화하면 등록된 근거 이동을 열지 않는다', () => {
    for (const props of [{ saved: [], review: false }, { saved: saved(true), review: true }]) {
      const html = renderToStaticMarkup(
        <UnderstandingChecks itemId="2026#22" checks={[checks[0]]} {...props} onRecord={noop} onLocate={() => true} locateBinding="current-map" />,
      )
      expect(html).not.toContain('data-testid="check-reference-locate"')
    }
  })

  it('지도 callback 또는 현재 결속값이 없으면 지난 결과가 있어도 등록된 근거 이동을 열지 않는다', () => {
    for (const props of [
      { onLocate: undefined, locateBinding: 'current-map' },
      { onLocate: () => true, locateBinding: undefined },
      { onLocate: () => true, locateBinding: null },
    ]) {
      const html = renderToStaticMarkup(
        <UnderstandingChecks itemId="2026#22" checks={[checks[0]]} saved={saved(true)} onRecord={noop} {...props} />,
      )
      expect(html).not.toContain('data-testid="check-reference-locate"')
    }
  })

  it('유효한 등록 근거가 없거나 오답 성분 확인이면 이동 단추를 만들지 않는다', () => {
    const lureSaved: CheckAttempt[] = [{ ...saved()[0], kind: 'lure' }]
    for (const props of [
      { checks: [{ kind: 'evidence' as const, sentenceCount: 5, correct: [-1, 5, 0.5, Number.NaN] }], saved: saved() },
      { checks: [checks[1]], saved: lureSaved },
    ]) {
      const html = renderToStaticMarkup(
        <UnderstandingChecks itemId="2026#22" {...props} onRecord={noop} onLocate={() => true} locateBinding="current-map" />,
      )
      expect(html).not.toContain('data-testid="check-reference-locate"')
    }
  })
})

describe('이해 확인 카드', () => {
  it('근거 문장 번호와 바뀐 성분을 묻는다 — 정답 선지 번호를 다시 고르게 하지 않는다', () => {
    const html = renderToStaticMarkup(<UnderstandingChecks itemId="2026#22" checks={checks} saved={[]} onRecord={noop} />)
    expect(html).toContain('근거 문장은 몇 번')
    expect(html).toContain('② 선지는 지문에서 무엇을 바꿨나요')
    expect(html).toContain('부분 사실')
    expect(html).not.toMatch(/정답은 몇 번/)
    expect(html).toContain('선택')
  })

  it('과제가 없으면 아무것도 그리지 않는다', () => {
    expect(renderToStaticMarkup(<UnderstandingChecks itemId="x" checks={[]} saved={[]} onRecord={noop} />)).toBe('')
  })

  it('지난 시도가 있으면 결과를 보인다(답을 열었으면 「답:」)', () => {
    const saved: CheckAttempt[] = [{ id: 'a', item: '2026#22', kind: 'evidence', correct: false, tries: 2, revealed: true, at: 1, afterExplanation: true }]
    const html = renderToStaticMarkup(<UnderstandingChecks itemId="2026#22" checks={checks} saved={saved} onRecord={noop} />)
    expect(html).toContain('답: 4번 문장')
  })

  it('복습으로 열면 지난 결과를 덮지 않고 다시 풀게 한다', () => {
    const saved: CheckAttempt[] = [{ id: 'a', item: '2026#22', kind: 'evidence', correct: true, tries: 1, revealed: false, at: 1, afterExplanation: true }]
    const html = renderToStaticMarkup(<UnderstandingChecks itemId="2026#22" checks={checks} saved={saved} review onRecord={noop} />)
    expect(html).toContain('복습 — 관계 다시 짚기')
    expect(html).not.toContain('맞아요')
  })
})

describe('같은 원리 비교 쌍', () => {
  it('검수된 쌍이 없으면 칸을 그리지 않는다(다른 문항이 있다고 꾸미지 않는다)', () => {
    expect(renderToStaticMarkup(<ComparePairs pairs={[]} compared={new Set()} onCompared={noop} />)).toBe('')
  })
  it('쌍마다 상대 문항 링크 · 같은 함정 · 검수 한 줄 · 비교 완료 버튼', () => {
    const html = renderToStaticMarkup(
      <ComparePairs
        pairs={[{ other: '2025#22', otherSlug: '2025-22', otherLabel: '2025학년도 수능 22번', choice: 2, otherChoice: 4, trap: '부분 사실', note: '진단 문장을 옮기고 결론 항을 빠뜨린다' }]}
        compared={new Set()}
        onCompared={noop}
      />,
    )
    expect(html).toContain('2025학년도 수능 22번')
    // 보이는 이름은 강의가 부르는 말(lure-say.json) — 갈래 원이름 「부분을 전체로 올리기」는 화면에 나가지 않는다
    expect(html).toContain('부분을 전체로')
    expect(html).not.toContain('부분을 전체로 올리기')
    expect(html).toContain('결론 항을 빠뜨린다')
    expect(html).toContain('두 오답을 비교했어요')
  })
})

describe('비슷해 보이지만 조건이 다른 쌍', () => {
  it('대조 쌍은 따로 묶어 보이고 같은 원리 묶음과 섞지 않는다', () => {
    const base = { otherSlug: 'x', otherLabel: '2025학년도 수능 22번', choice: 2, otherChoice: 4, trap: '어휘 함정' }
    const html = renderToStaticMarkup(
      <ComparePairs
        pairs={[
          { ...base, other: 'A', kind: 'same', note: '같은 방식으로 바뀐 쌍' },
          { ...base, other: 'B', kind: 'contrast', note: '둘 다 낱말이 겹치지만 한쪽은 뜻이 바뀌어 갈린다' },
        ]}
        compared={new Set()}
        onCompared={noop}
      />,
    )
    expect(html).toContain('같은 원리, 다른 글')
    expect(html).toContain('비슷해 보이지만 조건이 다른 글')
    expect(html).toContain('data-testid="contrast-pairs"')
    expect(html.indexOf('같은 방식으로 바뀐 쌍')).toBeLessThan(html.indexOf('비슷해 보이지만'))
  })
})
