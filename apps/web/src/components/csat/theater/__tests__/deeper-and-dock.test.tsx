// apps/web/src/components/csat/theater/__tests__/deeper-and-dock.test.tsx
//
// A6 — 자료가 없는 장면은 보이지 않고(도크 · 더 깊이), 「더 깊이」 는 처음에 접혀 있다. 학습 정리는 「가려 둠」 과 「없음」 을 가른다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }))

import { buildLearningSummary } from '@/lib/csat/system-learning'

import { DeeperMenu } from '../ContrastPanel'
import { InquiryDock } from '../InquiryDock'

const noop = () => {}
const scenesIn = (html: string) => [...html.matchAll(/data-scene="([a-z]+)"/g)].map((m) => m[1])

describe('InquiryDock — 자료 있는 장면만', () => {
  it('available 을 주지 않으면 일곱 장면 전부(예전 동작)', () => {
    expect(scenesIn(renderToStaticMarkup(<InquiryDock current="task" last={{}} onSelect={noop} />))).toEqual(['task', 'meaning', 'judgment', 'design', 'compare', 'principle', 'explain'])
  })
  it('자료 없는 장면과, 장면이 하나도 없는 요소를 그리지 않는다', () => {
    const html = renderToStaticMarkup(<InquiryDock current="task" last={{}} available={['task', 'judgment', 'explain']} onSelect={noop} />)
    expect(scenesIn(html)).toEqual(['task', 'judgment', 'explain'])
    expect(html).not.toContain('data-group="transfer"')
    expect(html.match(/data-testid="dock-group"/g)).toHaveLength(3)
  })
  it('지금 보는 장면은 자료가 없어도 남긴다(주소로 들어온 경우 길을 잃지 않게)', () => {
    expect(scenesIn(renderToStaticMarkup(<InquiryDock current="compare" last={{}} available={['judgment']} onSelect={noop} />))).toEqual(['judgment', 'compare'])
  })
})

describe('DeeperMenu', () => {
  const scenes = [{ id: 'judgment', label: '문항 성립' }, { id: 'explain', label: '학습 정리' }]
  it('처음에는 접혀 있다 — 장면 단추가 없다', () => {
    const html = renderToStaticMarkup(<DeeperMenu open={false} onOpen={noop} scenes={scenes} onScene={noop} onOverview={noop} onLecture={noop} />)
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('data-testid="deeper-scene"')
  })
  it('펴면 자료 있는 장면 · 한눈에 분석 · 강의', () => {
    const html = renderToStaticMarkup(<DeeperMenu open onOpen={noop} scenes={scenes} onScene={noop} onOverview={noop} onLecture={noop} />)
    expect(scenesIn(html)).toEqual(['judgment', 'explain'])
    expect(html).toContain('data-testid="deeper-overview"')
    expect(html).toContain('data-testid="deeper-lecture"')
  })
  it('강의가 없는 문항에는 강의 단추가 없다 · 갈 곳이 하나도 없으면 그리지 않는다', () => {
    expect(renderToStaticMarkup(<DeeperMenu open onOpen={noop} scenes={scenes} onScene={noop} onOverview={noop} onLecture={null} />)).not.toContain('deeper-lecture')
    expect(renderToStaticMarkup(<DeeperMenu open onOpen={noop} scenes={[]} onScene={noop} onOverview={noop} onLecture={null} />)).toBe('')
  })
})

describe('학습 정리 — 가려 둠과 없음', () => {
  const base = { goal: null, principle: null, rejects: [], checks: [], checkScene: () => 'judgment' as const, hasCompare: false, hasLecture: false }
  it('정답을 받기 전에는 확인 과제가 「가려 둠」 이다', () => {
    const s = buildLearningSummary({ ...base, disclosed: false })
    expect(s.disclosed).toBe(false)
    expect(s.checks.readiness).toBe('withheld')
  })
  it('정답을 받았는데도 없으면 「준비 중」 — disclosed 를 안 주면 예전과 같다', () => {
    expect(buildLearningSummary({ ...base, disclosed: true }).checks.readiness).toBe('preparing')
    expect(buildLearningSummary(base).checks.readiness).toBe('preparing')
    expect(buildLearningSummary(base).disclosed).toBe(true)
  })
  it('과제가 있으면 공개 여부와 무관하게 준비됨', () => {
    expect(buildLearningSummary({ ...base, checks: [{ kind: 'evidence' }], disclosed: false }).checks.readiness).toBe('prepared')
  })
})
