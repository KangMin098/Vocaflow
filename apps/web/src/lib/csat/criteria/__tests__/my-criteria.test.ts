// apps/web/src/lib/csat/criteria/__tests__/my-criteria.test.ts
import { describe, expect, it } from 'vitest'

import type { Criterion } from '../../attempts/criterion'
import type { Formula } from '../../dissect'
import { cleanMine, criteriaForItem, groupCriteria, keepCriterion, withKeptCriterion } from '../my-criteria'

const c: Criterion = { source: 'item', label: '이 문항의 기준', statement: '빈칸은 앞 문장의 주장을 받는다', when: ['주장 뒤 빈칸'], whenNot: ['예시 문장'] }
const f = (tag: string, type: string, sources: string[], extra: Partial<Formula> = {}): Formula => ({ tag, text: `기준 ${tag}`, type, sources, from: 'theater', ...extra })

describe('keepCriterion', () => {
  it('원문 그대로면 mine 칸이 없다', () => {
    const r = keepCriterion(c, { tag: 't', typeId: 'T1', itemId: '2026#31', prev: null, mine: ` ${c.statement} ` })
    expect(r.mine).toBeUndefined()
    expect(r.sources).toEqual(['2026#31'])
  })
  it('고쳐 쓴 글을 담고 출처는 늘린다', () => {
    const r = keepCriterion(c, { tag: 't', typeId: 'T1', itemId: '2026#32', prev: f('t', 'T1', ['2026#31']), mine: '빈칸  = 앞 주장' })
    expect(r.mine).toBe('빈칸 = 앞 주장')
    expect(r.sources).toEqual(['2026#31', '2026#32'])
    expect(r.conditions).toBe('주장 뒤 빈칸')
  })
  it('새 글이 없으면 이전에 고쳐 쓴 글을 지킨다', () => {
    const r = keepCriterion(c, { tag: 't', typeId: 'T1', itemId: '2026#32', prev: f('t', 'T1', ['2026#31'], { mine: '내 말' }) })
    expect(r.mine).toBe('내 말')
  })
  it('같은 태그 줄을 바꿔 끼운다', () => {
    const out = withKeptCriterion([f('a', 'T1', []), f('t', 'T1', [])], f('t', 'T1', ['x#1']))
    expect(out.map((x) => x.tag)).toEqual(['a', 't'])
    expect(out[1].sources).toEqual(['x#1'])
  })
  it('cleanMine 은 길이를 자른다', () => expect(cleanMine('가'.repeat(300))).toHaveLength(200))
})

describe('groupCriteria', () => {
  it('유형별 · 이름 순 · 기타는 끝 · 해설 극장 줄만', () => {
    const gs = groupCriteria([f('1', 'B', ['2026#31'], { mine: '내 말' }), f('2', 'A', ['2025#20']), f('3', 'Z', []), { tag: '4', text: '옛 공식', type: 'A', sources: [] }], { A: '가 유형', B: '나 유형' })
    expect(gs.map((g) => g.typeName)).toEqual(['가 유형', '나 유형', '기타'])
    expect(gs[1].criteria[0]).toMatchObject({ text: '내 말', original: '기준 1' })
    expect(gs[1].criteria[0].sources[0]).toEqual({ itemId: '2026#31', slug: '2026-31', href: '/csat/item/2026-31' })
    expect(gs[0].criteria).toHaveLength(1)
  })
})

describe('criteriaForItem', () => {
  const xs = [f('1', 'A', ['2026#31']), f('2', 'A', ['2025#20']), f('3', 'B', ['2024#40'])]
  it('출발 문항에서 담은 기준이 먼저', () => {
    expect(criteriaForItem(xs, { itemId: '2027#1', typeId: 'A', srcItemId: '2026#31' }).map((v) => v.tag)).toEqual(['1'])
  })
  it('없으면 같은 유형 최근 순', () => {
    expect(criteriaForItem(xs, { itemId: '2027#1', typeId: 'A' }).map((v) => v.tag)).toEqual(['2', '1'])
  })
  it('유형도 모르면 빈 배열', () => expect(criteriaForItem(xs, { itemId: '2027#1' })).toEqual([]))
})
