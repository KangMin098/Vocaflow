// apps/web/src/components/csat/goal/v2/__tests__/firstScreen.test.ts
// 길 탭 첫 화면(검수 첫화면 가치) — 미리보기 세 상태를 실제 계산으로 만들고, 첫 줄 · 가까운 목적지 · 자료 얇음 · 닫힌 줄을 확인한다.
import { describe, expect, it } from 'vitest'
import { previewKindOf, previewView } from '@/lib/csat/map/v5/preview'
import { marginCells } from '@/lib/csat/map/v5/definition'
import { statusOf } from '@/lib/csat/map/v5/cells'
import { roadOf } from '@/lib/csat/map/v5/goal-evidence'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import type { CellOffer } from '@/lib/csat/map/v5/bank'
import type { GoalView } from '@/lib/csat/map/v5/load'
import { nearGoalOf, nowOf, thinEvidenceOf, todayPickOf } from '../firstScreen'
import { openOnEntry } from '../GuideSceneV2'
import { bigNumberOf, countText } from '../../scene/layout'

const AS_OF = '2026-12-06T00:00:00.000Z'
const goalOf = (kind: 'low' | 'mid' | 'one'): GoalView => { const g = previewView(kind, AS_OF).input.goal!; return { versionId: 0, targetGrade: g.targetGrade, targetScore: null, targetDate: g.targetDate, weeklyMinutes: g.weeklyMinutes } }
const offer = (id: string): CellOffer => ({ id, title: `교재 ${id}`, basis: 'kice3', mapTask: 'R3', itemTypes: ['blank'], units: 2, lessonsPerUnit: 4, itemsPerLesson: 4, lessonMinutes: 15, passageBand: 'in', passageVlAvg: null, edition: 1, fit: 'exact', share: 1, tier: 'exact' } as unknown as CellOffer)

describe('미리보기 상태 — 실제 계산', () => {
  it('운영에서는 언제나 꺼짐 · 모르는 값도 꺼짐', () => {
    expect(previewKindOf('low', 'production')).toBeNull()
    expect(previewKindOf('nope', 'development')).toBeNull()
    expect(previewKindOf('mid', 'development')).toBe('mid')
  })
  it('low: 9등급 · 목표 1등급 · 응답지 2회 · 채운 자리 0 · 계획 제안만', () => {
    const { view } = previewView('low', AS_OF)
    expect(view.current.grade).toBe(9)
    expect(view.stage).toBe('ready')
    expect(view.planFrozen).toBe(false)
    expect(view.map.window.records).toBe(2)
    expect(roadOf(view, goalOf('low')).stable).toHaveLength(0)
  })
  it('mid: 5등급 · 목표 2등급 · 채운 자리 몇 개', () => {
    const { view } = previewView('mid', AS_OF)
    expect(view.current.grade).toBe(5)
    expect(roadOf(view, goalOf('mid')).stable.length).toBeGreaterThan(0)
  })
  it('one: 응답지 1회', () => {
    expect(previewView('one', AS_OF).view.map.window.records).toBe(1)
  })
})

describe('가까운 목적지 — marginCells(지금 등급 − 1) 중 못 채운 자리', () => {
  it('low: 8등급부터 내려가며 못 채운 자리가 있는 첫 등급 — 수는 그 등급 표의 안정 전 자리 수', () => {
    const { view } = previewView('low', AS_OF)
    const near = nearGoalOf(view, goalOf('low'))!
    const open = (g: number) => marginCells(g as 8).filter((c) => statusOf(view.map, c).state !== 'stable')
    const expected = [8, 7, 6, 5, 4, 3, 2].find((g) => open(g).length > 0)!
    expect(near.grade).toBe(expected)
    expect(near.cells).toEqual(open(expected))
    // 표가 빈 등급(채울 자리 0)은 건너뛴다 — 지금 표에서는 8 · 7등급 표가 비어 있다
    for (let g = 8; g > expected; g--) expect(marginCells(g as 8)).toHaveLength(0)
  })
  it('지금 등급이 목표 바로 아래면 null(길 전체)', () => {
    const { view } = previewView('low', AS_OF)
    expect(nearGoalOf({ ...view, current: { ...view.current, grade: 2 } }, goalOf('low'))).toBeNull()
  })
  it('바로 윗 등급을 다 채웠으면 그다음 등급', () => {
    const { view } = previewView('mid', AS_OF)
    const g4 = marginCells(4)
    const filled = { ...view.map, cells: { ...view.map.cells, ...Object.fromEntries(g4.map((c) => [c, { ...statusOf(view.map, c), n: 6, correct: 6, rate: 1, state: 'stable' as const }])) } }
    const near = nearGoalOf({ ...view, map: filled }, goalOf('mid'))
    expect(near?.grade).toBe(3)
  })
})

describe('오늘 할 꼭지 하나', () => {
  it('제안 계획 · 교재가 있으면 길 순서의 첫 자리 · 분은 교재 꼭지 시간', () => {
    const { view } = previewView('low', AS_OF)
    const road = roadOf(view, goalOf('low'))
    const first = road.firstCell!
    const bank: BankView = { offers: { [first]: [offer('p-first')] }, week: null, lessons: {} }
    const pick = todayPickOf(view, goalOf('low'), bank)!
    expect(pick.cell).toBe(first)
    expect(pick.minutes).toBe(15)
    expect(pick.name).toBe(road.missing.find((c) => c.id === first)!.name)
  })
  it('교재가 하나도 없으면 null(지금 문장으로 떨어진다) · 굳은 계획이면 null', () => {
    const { view } = previewView('low', AS_OF)
    expect(todayPickOf(view, goalOf('low'), { offers: {}, week: null, lessons: {} })).toBeNull()
    expect(todayPickOf({ ...view, planFrozen: true }, goalOf('low'), { offers: { x: [offer('a')] }, week: null, lessons: {} })).toBeNull()
  })
})

describe('자료 얇음 · 닫힌 줄', () => {
  it('5문항 미만이면 얇음(low 는 칸마다 4문항)', () => {
    const { view } = previewView('low', AS_OF)
    expect(thinEvidenceOf(view, roadOf(view, goalOf('low')).firstCell)).toBe(true)
  })
  it('닫힌 줄은 「지금 1/8」 — 최근 회차 하나, 큰 숫자도 최근 값 하나', () => {
    const c = { correct: 4, n: 16, sheets: [{ marks: [true, true, true, false, false, false, false, false] }, { marks: [true, false, false, false, false, false, false, false] }] }
    expect(nowOf(c)).toBe('1/8')
    expect(countText({ id: 'x', name: 'x', correct: 4, n: 16, sheets: [], book: null, now: '1/8' })).toBe('지금 1/8')
    expect(bigNumberOf({ id: 'x', name: 'x', correct: 4, n: 16, sheets: c.sheets.map((s, i) => ({ label: `${i + 1}차`, date: '', marks: s.marks })), book: null })).toBe('1/8')
  })
  it('카드는 강의 · 「이 자리 보기」 표식에서만 열린다(#plan-h 는 아님)', () => {
    const mem = new Map<string, string>()
    const store = { getItem: (k: string) => mem.get(k) ?? null, removeItem: (k: string) => { mem.delete(k) } }
    expect(openOnEntry('', store)).toBe(false)
    expect(openOnEntry('?tab=plan', store)).toBe(false)
    expect(openOnEntry('?lecture=L3', store)).toBe(true)
    mem.set('vf:goal-open-seat', '1')
    expect(openOnEntry('', store)).toBe(true)
    expect(openOnEntry('', store)).toBe(false)
  })
})
