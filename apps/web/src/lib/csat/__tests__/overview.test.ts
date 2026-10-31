// apps/web/src/lib/csat/__tests__/overview.test.ts
import { describe, expect, it } from 'vitest'
import { buildOverview, connectedNodes, overviewLectureNode, overviewRanges } from '../overview'
import { highlightParts } from '../reflow/text-highlights'
import type { InquiryRecord, V3PairView } from '../inquiry/labels'
import { mapReturnQuery, parseMapReturn } from '../map-return'
import { browseReturn } from '../browse-url'
import type { MeaningSupportView } from '../meaning-support/labels'

const inquiry: InquiryRecord = {
  analysis_version: 3, review: 'verified', distractors: [], principle: { statement: 'Compare the whole requirement.', when_applies: ['Same scope'], when_not: ['Different scope'] },
  v3: {
    sentence_count: 2, units_hash: 'fixture',
    requirement: { requested: 'Find the complete claim.', polarity: 'positive', conditions: ['Whole claim'] },
    meanings: [
      { id: 'm1', sentences: [1], expression: 'Birds can fly.', meaning_ko: '새의 이동', scope: { kind: 'none' } },
      { id: 'm2', sentences: [2], expression: 'Fish can swim.', meaning_ko: '물고기의 이동', scope: { kind: 'none' } },
    ],
    choices: [
      { n: 1, selected_as_answer: true, content_truth: 'true', requirement_fit: 'satisfies', decisive: 'Whole claim', sentences: [1], meaning_ids: ['m1'] },
      { n: 2, selected_as_answer: false, content_truth: 'true', requirement_fit: 'fails', decisive: 'Only an example', sentences: [2], meaning_ids: ['m2', 'does-not-exist'] },
    ],
    design: { claims: [{ basis: 'design_hypothesis', text: 'Compare scope.', sentences: [1] }], limitation: 'One example only' },
  },
}
const input = { disclosed: true, inquiry, support: null, blocks: [], pairs: [] }
const comparison: V3PairView = {
  pairId: 'pair A/B?x=1&y=2', kind: 'same_structure', focus: 'Compare scope.',
  otherSlug: 'M2706-38', otherLabel: 'Comparison B', mappings: [], shared: [], differences: [],
  principle: null, limitation: 'These two items only.',
}
const comparisonHref = (context: { currentSlug?: string; carry?: string } = {}) =>
  buildOverview({ ...input, pairs: [comparison], ...context }).nodes.find(n => n.kind === 'comparison')!.href!

describe('한눈에 분석의 자료·공개·원문 연결', () => {
  it('공개 전에는 자료·노드 수·연결 구조를 전혀 투영하지 않는다', () => {
    expect(buildOverview({ ...input, disclosed: false })).toEqual(buildOverview({ disclosed: false, inquiry: null, support: null, blocks: [], pairs: [] }))
    expect(JSON.stringify(buildOverview({ ...input, disclosed: false }))).not.toContain('Whole claim')
  })
  it('실제 참조만 연결하고 같은 문장이라는 이유로 의미 사이 관계를 만들지 않는다', () => {
    const graph = buildOverview(input)
    expect(graph.edges.filter(e => e.from.startsWith('meaning:'))).toHaveLength(2)
    expect(graph.edges.some(e => e.from.includes('does-not-exist'))).toBe(false)
    expect(graph.edges.some(e => e.kind === 'meaning')).toBe(false)
    expect(connectedNodes(graph, ['option:2']).has('meaning:m1')).toBe(false)
  })
  it('내용 일치와 요구 충족을 별도 설명으로 보존하고 설계 가설을 구별한다', () => {
    const graph = buildOverview(input)
    expect(graph.nodes.find(n => n.id === 'option:2')?.body.slice(0, 2)).toEqual(['내용은 원문과 맞음', '발문 요구를 충족하지 못함'])
    expect(graph.nodes.find(n => n.id === 'design')?.body[0]).toContain('설계 가설')
  })
  it('서로 다른 ID 공간은 명시적 bridge로만 연결하고 분할 불일치 시 관계를 버린다', () => {
    const support: MeaningSupportView = {
      itemId: 'fixture', defaultUnitId: 'u1', anchors: [], propositions: [], units: [], splitOk: true,
      whole: { genre: 'argument', summaryKo: '', propositionIds: [], relationIds: [], limitsKo: [] },
      bridges: [{ unitId: 'u1', meaningIds: ['m1'], choiceNumbers: [], designClaimIndices: [] }, { unitId: 'u2', meaningIds: ['m2'], choiceNumbers: [], designClaimIndices: [] }],
      relations: [{ id: 'r1', from: ['u1'], to: ['u2'], kind: 'contrast', beforeKo: '', afterKo: '', changeKo: '대조', propositionIds: [], anchorIds: [], basis: 'source_observation', warrantsKo: [], limitKo: '' }],
    }
    expect(buildOverview({ ...input, support }).edges.filter(e => e.kind === 'meaning')).toMatchObject([{ from: 'meaning:m1', to: 'meaning:m2' }])
    expect(buildOverview({ ...input, support: { ...support, splitOk: false } }).edges.some(e => e.kind === 'meaning')).toBe(false)
    expect(buildOverview({ ...input, support: { ...support, bridges: [] } }).edges.some(e => e.kind === 'meaning')).toBe(false)
  })
  it('구조화된 자료에도 실제 어휘 분석과 강의 타깃을 보존한다', () => {
    const graph = buildOverview({ ...input, blocks: [{ key: 'analysis:vocab', kind: 'vocab', title: '어휘', body: ['실제 어휘 설명'], chips: [], quote: null }] })
    expect(overviewLectureNode(graph, 'analysis:vocab')?.body).toEqual(['실제 어휘 설명'])
    expect(graph.edges.some(e => e.to === 'analysis:vocab')).toBe(false)
  })
  it('실제 강의 타깃을 우선하고 문장 focus로 해당 의미를 선택한다', () => {
    const graph = buildOverview(input)
    expect(overviewLectureNode(graph, 'analysis:answer', [1])?.id).toBe('option:1')
    expect(overviewLectureNode(graph, 'analysis:map', [1])?.id).toBe('meaning:m2')
    expect(overviewLectureNode(graph, 'analysis:head')?.id).toBe('task')
    expect(overviewLectureNode(graph, 'analysis:map')?.id).toBe('meaning:m1')
    expect(overviewLectureNode(graph, 'anchor:sentence:1')?.id).toBe('meaning:m2')
    expect(overviewLectureNode(buildOverview({ ...input, disclosed: false }), 'analysis:answer')).toBeNull()
    expect(overviewLectureNode(graph, 'unknown', [20])).toBeNull()
  })
  it('원문에서 직접 확인한 인용만 강조하고 미대응 문장을 추정하지 않는다', () => {
    expect(overviewRanges({ quote: 'Fish can swim.', sentences: [] }, 'Birds can fly. Fish can swim.', null)).toEqual([{ start: 15, end: 29 }])
    expect(overviewRanges({ sentences: [1] }, 'Changed.', [{ chars: 500, reveals: [] }])).toEqual([])
    expect(overviewRanges({ sentences: [1] }, null, [{ chars: 12, reveals: [] }])).toEqual([])
  })
  it('겹친 강조 범위에도 원문을 중복하거나 바꾸지 않고 잘못된 위치는 버린다', () => {
    const text = 'One two three.'
    const parts = highlightParts(text, 0, text.length, [{ start: 0, end: 7 }, { start: 4, end: 13 }, { start: -1, end: 20 }])
    expect(parts.map(p => p.text).join('')).toBe(text)
    expect(parts.filter(p => p.marked).map(p => p.text).join('')).toBe('One two three')
  })
})

describe('한눈에 분석의 검증된 비교 복귀 문맥', () => {
  it('문맥을 공급하지 않는 기존 호출은 원래 비교 링크를 유지한다', () => {
    expect(comparisonHref()).toBe(`/csat/item/M2706-38?view=overview&scene=compare&pair=${encodeURIComponent(comparison.pairId)}`)
  })
  it('일반 진입은 현재 문항으로 돌아갈 back과 정확한 pair만 보존한다', () => {
    const url = new URL(comparisonHref({ currentSlug: '2026-38' }), 'http://fixture')
    expect(url.pathname).toBe('/csat/item/M2706-38')
    expect(Object.fromEntries(url.searchParams)).toEqual({ view: 'overview', scene: 'compare', pair: comparison.pairId, back: '2026-38' })
  })
  it('기존 지도 파서가 검증한 전체 문맥을 상대 문항까지 유지한다', () => {
    const ctx = parseMapReturn({ task: 'B6-FIND-1', ws: 'ws.central-meaning', step: 'evidence', map_task: 'r.central_meaning', map_ws: '11111111-1111-4111-8111-111111111111', map_plan: '3', map_goal: '7', map_av: '4' })
    const carry = `&from=map${mapReturnQuery(ctx)}`
    const url = new URL(comparisonHref({ currentSlug: '2026-38', carry }), 'http://fixture')
    expect(url.searchParams.get('back')).toBe('2026-38')
    for (const [key, value] of new URLSearchParams(carry.slice(1))) expect(url.searchParams.get(key)).toBe(value)
    expect(url.searchParams.get('pair')).toBe(comparison.pairId)
  })
  it('기존 서가 복귀 검증을 통과한 검색 조건은 지도 진입으로 바꾸지 않는다', () => {
    const ret = browseReturn('/csat/browse?q=scope&type=blank')!
    expect(ret).toBeTruthy()
    const url = new URL(comparisonHref({ currentSlug: '2026-38', carry: `&ret=${encodeURIComponent(ret)}` }), 'http://fixture')
    expect(url.searchParams.get('ret')).toBe(ret)
    expect(url.searchParams.has('from')).toBe(false)
    expect(url.searchParams.get('back')).toBe('2026-38')
  })
  it('페이지의 기존 파서가 버린 외부·무효 문맥을 새 링크가 지어내지 않는다', () => {
    const ret = browseReturn('https://foreign.example/csat/browse')
    const map = mapReturnQuery(parseMapReturn({ map_task: 'https://foreign.example', map_ws: 'bad', map_plan: '-1', map_goal: '0', map_av: 'NaN', ws: 'ws.bad/../path', step: 'admin' }))
    expect(ret).toBeNull()
    expect(map).toBe('')
    const url = new URL(comparisonHref({ currentSlug: '2026-38', carry: `${ret ? `&ret=${encodeURIComponent(ret)}` : ''}${map}` }), 'http://fixture')
    expect([...url.searchParams.keys()]).toEqual(['view', 'scene', 'pair', 'back'])
  })
  it('문맥이 있어도 비공개 그래프와 비교 노드는 그대로 비운다', () => {
    expect(buildOverview({ ...input, disclosed: false, pairs: [comparison], currentSlug: '2026-38', carry: '&from=map&map_goal=7' })).toEqual({ disclosed: false, nodes: [], edges: [] })
  })
})
