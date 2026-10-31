// apps/web/src/components/csat/diagnosis/map/__tests__/r5-inspector-states.test.tsx
// R5 r.central_meaning TaskInspector 8 상태 — ISOLATED FIXTURE(합성 기록 · 고정 시각 · DB 0). 개발 DB · 실제 학습자 증거가 아니다.
// R5_STATES_OUT=<경로> 를 주면 상태별 관찰 DOM 문구 표를 그 파일에 쓴다(docs/research/r5-screen-states-20261018/STATES.md).

import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {} }) }))
vi.mock('@/lib/analytics/client', () => ({ track: () => {} }))
// 기존 단계 시트(learnerPath)는 MapModel 전체가 필요하다 — 이 시험의 대상(R5 끝단 경로)과 무관해 빈 경로로 둔다
vi.mock('@/lib/csat/map/learner-path', () => ({ learnerPath: () => ({ read: [], listen: [] }) }))

import { ledgerKey } from '@/lib/csat/map/v62/supply-ledger'

import { act, att, OTHER_TRANSFER_REF, pick, render, TASK, TRANSFER_REF, type Fixture } from './r5-inspector-fixture'

const eligible = (task: string, ref = TRANSFER_REF) => ({ ref, task, role: 'transfer', qualificationId: `q-${task}-${ref}` })

// 확인 문항 2개 독립 오답(직접 확인 · 보완 필요) → 같은 문항 바로잡기 성공 → 단계 = 다른 글에 적용
const verified = [att('2026#20', false, 10), att('2026#22', false, 11)]
const repaired = [act('2026#20', false, 10), act('2026#22', false, 11), act('2026#20', true, 13), act('2026#22', true, 13)]
const base = { goalSet: true, asOfDay: 14, saved: true } as const

const STATES: { id: string; name: string; f: Fixture }[] = [
  { id: '1', name: '목표 없음 · 기록 없음', f: { goalSet: false, attempts: [], activity: [], asOfDay: 12, saved: false, fq: { status: 'not_installed' } } },
  { id: '2', name: '목표 있음 · 자료 없음', f: { goalSet: true, attempts: [], activity: [], asOfDay: 12, saved: true, fq: { status: 'installed', eligible: [] } } },
  { id: '3', name: '적격 자료 있음', f: { ...base, attempts: verified, activity: repaired, fq: { status: 'installed', eligible: [eligible(TASK)] } } },
  {
    id: '4', name: '자료 납품됨(유효 납품 확인)',
    f: { ...base, attempts: verified, activity: repaired, fq: { status: 'installed', eligible: [] }, ledger: (d) => ({ status: 'installed', lines: { [ledgerKey(TASK, 'transfer', d)]: { order: { state: 'delivered', seq: 1 }, delivered: 1, requested: 1, validDelivered: 1 } } }) },
  },
  { id: '4b', name: '납품 행 있음 · 유효 수량 미확인(대조)', f: { ...base, attempts: verified, activity: repaired, fq: { status: 'installed', eligible: [] }, ledger: (d) => ({ status: 'installed', lines: { [ledgerKey(TASK, 'transfer', d)]: { order: { state: 'delivered', seq: 1 }, delivered: 1, requested: null, validDelivered: null } } }) } },
  // 해설을 먼저 본 풀이 = 수행 기록일 뿐 독립 근거 아님
  { id: '5', name: '학습 수행 기록 있음(독립 아님)', f: { goalSet: true, attempts: [att('2026#20', false, 10, 'viewed_first'), att('2026#22', true, 11, 'viewed_first')], activity: [act('2026#20', false, 10), act('2026#22', true, 11)], asOfDay: 12, saved: true, fq: { status: 'installed', eligible: [] } } },
  { id: '6', name: '복습 · 전이 대기(전이 단계 · 정식 자격 0)', f: { ...base, attempts: verified, activity: repaired, fq: { status: 'installed', eligible: [] } } },
  { id: '7a', name: 'PLAN 그대로 · 복귀', f: { ...base, attempts: verified, activity: repaired, fq: { status: 'installed', eligible: [] }, returned: [] } },
  { id: '7b', name: 'PLAN 갱신 뒤 복귀(v3→v4 · 목표 바뀜)', f: { ...base, planVersion: 4, attempts: verified, activity: repaired, fq: { status: 'installed', eligible: [] }, returned: [{ kind: 'plan_changed', from: 3, to: 4 }, { kind: 'goal_changed' }] } },
  // 적격이 철회돼 다른 TASK 적격만 남음 + 원장 납품이 모두 무효(validDelivered 0)
  {
    id: '8', name: '철회 · 대체됨(적격 제거 · 납품 무효)',
    f: { ...base, attempts: verified, activity: repaired, fq: { status: 'installed', eligible: [eligible('r.title_fit', TRANSFER_REF), eligible('r.title_fit', OTHER_TRANSFER_REF)] }, ledger: (d) => ({ status: 'installed', lines: { [ledgerKey(TASK, 'transfer', d)]: { order: { state: 'partial', seq: 2 }, delivered: 1, requested: 1, validDelivered: 0 } } }) },
  },
]

const R = Object.fromEntries(STATES.map((s) => [s.id, render(s.f)]))
const one = (id: string, testid: string) => pick(R[id].html, testid)

describe('학습자 기록과 관리 진단 정보의 분리',()=>{
  it.each(STATES.map(s=>[s.id,s.name]))('%s %s — 공급·검수 원장을 노출하지 않는다',id=>{
    const html=R[id].html
    for(const tid of ['inspector-supply','inspector-fq','inspector-ledger-note','inspector-supply-bucket','inspector-behaviors','inspector-principle-path'])expect(pick(html,tid)).toEqual([])
    expect(html).not.toMatch(/정식 자격|적격 자료|납품 완료|자격 검수|라인 수준|AI 2명/)
  })
  it.each(STATES.map(s=>[s.id,s.name]))('%s %s — 실제 상태와 계획 경로를 남기며 숙달 점수를 만들지 않는다',id=>{
    expect(one(id,'inspector-evidence')).toHaveLength(1)
    expect(one(id,'inspector-need')).toHaveLength(1)
    expect(R[id].html).not.toMatch(/\d\s*%|숙달도|마스터/)
    expect(one(id,'inspector-plan-toggle')).toHaveLength(1)
  })
  it('해설을 먼저 본 활동은 독립 수행으로 승격하지 않는다',()=>{
    expect(R['5'].ins.now.observed?.independent??0).toBe(0)
    expect(R['5'].html).not.toContain('다시 확인 통과')
  })
  it('적격·납품 표시 제거가 기존 전이 단계 계산을 바꾸지 않는다',()=>{
    for(const id of ['3','4','4b','6','8'])expect(R[id].ins.plan?.stage).toBe('transfer')
  })
  it('정상 진입에는 복귀 요약이 없고 실제 복귀의 계획 변경은 보존한다',()=>{
    expect(one('1','inspector-return-summary')).toEqual([])
    expect(one('7a','inspector-return-summary')[0].text).toContain('그대로')
    expect(one('7b','inspector-return-summary')[0].text).toContain('확인 문항 풀이 2개')
    expect(R['7b'].ins.now.observed?.independent).toBe(R['7a'].ins.now.observed?.independent)
  })
})
