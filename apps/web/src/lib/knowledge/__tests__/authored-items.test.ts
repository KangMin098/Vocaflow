// apps/web/src/lib/knowledge/__tests__/authored-items.test.ts
// FINAL §4.1·§4.3 — R5 창작 세트 규칙 · 채점 · 맹검 2인 대조(채점이 합리적 해석을 오답 처리하지 않는가)
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import blindA from '../../../../../../docs/final/review/r5-authored-blind-A.json'
import blindB from '../../../../../../docs/final/review/r5-authored-blind-B.json'
import {
  R5_AUTHORED_SET, annotationRefOf, authoredItemsFor, findAuthored, gradeAuthored, isAssessmentRole, learnerView,
  AUTHORED_SETS, SUPPLEMENTAL_SETS, SUPERSEDED_AUTHORED_REFS, authoredRef, isSupersededAuthoredRef, registrationArgs, validateAuthoredSet, type AuthoredGold, type AuthoredSet,
} from '../authored/authored-items'
import { AUTHORED_TASKS, AUTHORED_TASK_KEYS, AUTHORED_TASK_LABEL } from '../authored/tasks'
import { tasks } from '@/lib/csat/map/v4/definition'

const S = R5_AUTHORED_SET
const G = (i: { gold: unknown }) => i.gold as AuthoredGold
const item = (id: string) => S.items.find((x) => x.id === id)!
type Review = { claim: number; answer: number }
const norm = (r: unknown): Record<string, Review> =>
  Object.fromEntries(Object.entries(r as Record<string, unknown>).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v) as Review]))

describe('세트 규칙', () => {
  it('R5 세트는 규칙 위반이 없다', () => {
    expect(validateAuthoredSet(S)).toEqual([])
  })

  it('역할 5종 모두 있고 · 독립 확인은 서로 다른 지문 2개 이상(TASK 기준) · 모든 문항이 다른 지문 묶음', () => {
    const roles = new Set(S.items.map((i) => i.role))
    expect([...roles].sort()).toEqual(['delayed_check', 'guided_practice', 'independent_check', 'model_explanation', 'transfer'])
    expect(new Set(authoredItemsFor('r.central_meaning', 'independent_check').map((x) => x.item.passageGroup)).size).toBeGreaterThanOrEqual(2)
    expect(new Set(S.items.map((i) => i.passageGroup)).size).toBe(S.items.length)
  })

  it('평가 지문 문장이 교수 · 연습 지문에 나오지 않는다(미리보기 · 해설로 새지 않는다)', () => {
    const instruction = S.items.filter((i) => !isAssessmentRole(i.role)).flatMap((i) => [...i.body.sentences, ...(i.body.teach ?? []).map((t) => t.text), ...(i.body.hints ?? [])]).join('\n')
    for (const a of S.items.filter((i) => isAssessmentRole(i.role))) for (const s of a.body.sentences) expect(instruction).not.toContain(s)
  })

  it('클라이언트용 TASK 표 = 창작 세트(TASK · 과제 키 · 라벨) — 세트 JSON 을 클라이언트에 넣지 않는다', () => {
    // 2E — 보충 세트는 같은 TASK 의 두 번째 세트다(TASK 표는 TASK 당 1행)
    expect([...AUTHORED_TASKS].sort()).toEqual([...new Set(AUTHORED_SETS.map((x) => x.taskId))].sort())
    for (const set of AUTHORED_SETS) {
      expect(AUTHORED_TASK_KEYS[set.taskId], set.set).toBe(set.taskKey)
      expect(AUTHORED_TASK_LABEL[set.taskId], set.set).toBeTruthy()
    }
  })

  it('정답 위치가 한쪽으로 몰리지 않는다(같은 번호 ≤ 4)', () => {
    const counts = S.items.reduce<Record<number, number>>((m, i) => ({ ...m, [G(i).answer]: (m[G(i).answer] ?? 0) + 1 }), {})
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(4)
  })

  it('반례: 교수·평가 혼합 묶음 · 평가 문항의 단서 · 원천 파생은 거절', () => {
    const bad: AuthoredSet = JSON.parse(JSON.stringify(S))
    bad.items[3].passageGroup = bad.items[0].passageGroup
    bad.items[4].body.hints = ['정답은 ②']
    bad.provenance.derivedFrom = ['2020#24']
    const errs = validateAuthoredSet(bad).join('\n')
    expect(errs).toMatch(/교수·평가가 섞였다/)
    expect(errs).toMatch(/평가 문항에 해설 · 단서/)
    expect(errs).toMatch(/파생되지 않아야/)
  })
})

describe('학습자 보기 · 등록 인자', () => {
  it('학습자 보기에는 Gold 가 없다 · 교수 단계는 교수 역할만 · 단서는 안내 연습만', () => {
    for (const i of S.items) {
      const v = JSON.stringify(learnerView(S, i))
      expect(v).not.toContain(G(i).gist)
      expect(v).not.toMatch(/"answer"|"support"|"distractors"/)
      const lv = learnerView(S, i)
      expect(lv.teach !== null).toBe(i.role === 'model_explanation')
      expect(lv.hints !== null).toBe(i.role === 'guided_practice')
    }
  })

  it('등록 인자: 주석 ref 는 과제 키로 시작 · 평가 역할 = assessment', () => {
    for (const i of S.items) {
      const a = registrationArgs(S, i)
      expect(a.p_annotation_ref.startsWith(`${S.taskKey}-`)).toBe(true)
      expect(a.p_annotation_ref).toBe(annotationRefOf(S, i))
      expect(a.p_role_class).toBe(isAssessmentRole(i.role) ? 'assessment' : 'instruction')
      expect(a.p_ref).toMatch(/^authored:[a-z0-9][a-z0-9.-]{2,80}$/)
      expect(findAuthored(a.p_ref)?.item.id).toBe(i.id)
    }
  })
})

describe('채점', () => {
  const ind = item('r5-cm-ind-1')
  const right = { claim: 5, support: [2, 3, 4], relation: 'example', choice: 2 }

  it('정답: 요지 선택 + 주장 문장', () => {
    expect(gradeAuthored(S, ind, right)?.grade).toMatchObject({ isCorrect: true, choiceOk: true, claimOk: true, supportOk: true })
  })

  it('요지가 맞아도 중심 문장이 틀리면 오답 · 오답 선택지는 설계 유형을 돌려준다', () => {
    expect(gradeAuthored(S, ind, { ...right, claim: 2 })?.grade.isCorrect).toBe(false)
    expect(gradeAuthored(S, ind, { ...right, choice: 0 })?.grade).toMatchObject({ isCorrect: false, choiceDesign: 'opposed_view' })
  })

  it('다시 말하기 문장을 중심 문장으로 골라도 정답(합리적 해석) — 뒷받침 감점도 없다', () => {
    const t = item('r5-cm-teach-1')
    const g = gradeAuthored(S, t, { claim: 6, support: [3, 4, 5], relation: 'example', choice: 0 })!.grade
    expect(g).toMatchObject({ isCorrect: true, claimOk: false, claimRestated: true, supportOk: true })
  })

  it('형식이 틀리면 null(범위 밖 · 빈 뒷받침 · 선택지 없음)', () => {
    expect(gradeAuthored(S, ind, { ...right, claim: 99 })).toBeNull()
    expect(gradeAuthored(S, ind, { ...right, support: [] })).toBeNull()
    expect(gradeAuthored(S, ind, { claim: 5, support: [2], relation: 'example' })).toBeNull()
  })
})

describe('맹검 2인 대조(FINAL §4.3 — docs/final/review)', () => {
  for (const [name, raw] of [['A', blindA], ['B', blindB]] as const) {
    it(`검토자 ${name}: 9문항 정답이 Gold 와 같고, 고른 중심 문장은 채점이 정답으로 받는다`, () => {
      const r = norm(raw)
      // 맹검 기록은 처음 9문항(item-1~9)만 — 2026-10-19 추가한 다시 확인용 r5-cm-ind-3 · 4 는 맹검 검토 **대기**(검토했다고 세지 않는다)
      S.items.slice(0, 9).forEach((it, k) => {
        const v = r[`item-${k + 1}`]
        expect(v, `${name} item-${k + 1}`).toBeDefined()
        expect(v.answer, `${name} ${it.id} answer`).toBe(G(it).answer)
        expect([G(it).claim, ...G(it).claimRestated], `${name} ${it.id} claim`).toContain(v.claim)
      })
    })
  }
})

describe('2E 보충 세트 등록 정책', () => {
  const supp = AUTHORED_SETS.find((s) => s.set === 'r5-central-meaning-cycle.v2')!
  it('검토된 바이트 그대로(sha) · 원 세트 바이트 불변 · 등록된 부분집합만 통과', () => {
    const sha = (f: string) => createHash('sha256').update(fs.readFileSync(path.join(__dirname, '../authored', f))).digest('hex')
    expect(sha('r5-cycle-supplement.v2.json')).toBe(SUPPLEMENTAL_SETS[supp.set]!.sha256)
    expect(validateAuthoredSet({ ...supp, set: 'r5-central-meaning-cycle.v1' })).not.toEqual([])
    expect(supp.items.find(i => i.id === 'r5-cycle-ind-1')!.gold.relationProbe).toEqual({ sentence: 4, relation: 'restatement' })
    expect(validateAuthoredSet(supp)).toEqual([])
    // 등록되지 않은 같은 내용 = 5역할 요구로 거절(전역 완화 없음) · 등록 세트가 역할을 하나 더/덜 가져도 거절 · 일반 세트에서 역할 하나 빼도 거절
    expect(validateAuthoredSet({ ...supp, set: 'r5-unknown-supplement.v1' }).join()).toMatch(/역할 5종/)
    expect(validateAuthoredSet({ ...supp, items: supp.items.filter((i) => i.role !== 'transfer') }).join()).toMatch(/등록된 보충 역할/)
    expect(validateAuthoredSet({ ...supp, taskId: 'e.evidence_location' }).join()).toMatch(/보충 세트 TASK/)
    const base = AUTHORED_SETS[0]!
    expect(validateAuthoredSet({ ...base, items: base.items.filter((i) => i.role !== 'delayed_check') }).join()).toMatch(/역할 5종/)
  })
  it('레지스트리: 문항 id · 지문 묶음 전역 유일 · TASK 조회 · ref 조회', () => {
    const ids = AUTHORED_SETS.flatMap((s) => s.items.map((i) => i.id))
    expect(new Set(ids).size).toBe(ids.length)
    const groups = AUTHORED_SETS.flatMap((s) => s.items.map((i) => `${s.taskId}:${i.passageGroup}`))
    expect(new Set(groups).size).toBe(groups.length)
    expect(authoredItemsFor('r.central_meaning', 'transfer').map((x) => x.item.id)).toContain('r5-cycle-transfer-2')
    expect(findAuthored(authoredRef('r5-cycle-ind-1'))?.set.set).toBe(supp.set)
  })
})

describe('모든 창작 세트(FINAL §5 확장)', () => {
  for (const set of AUTHORED_SETS) {
    describe(set.set, () => {
      it('규칙 위반 없음 · 정본 비보류 TASK · 역할 5종 · 문항마다 다른 지문 묶음', () => {
        expect(validateAuthoredSet(set)).toEqual([])
        const def = tasks().find((t) => t.id === set.taskId)
        expect(def?.status, '정본에서 보류(hold) TASK 에는 창작 세트를 두지 않는다').not.toBe('hold')
        // 2E — 역할 계약은 validateAuthoredSet 이 강제한다: 일반 세트 = 5종 · 등록된 보충 세트만 등록 부분집합
        expect(new Set(set.items.map((i) => i.role)).size).toBe(SUPPLEMENTAL_SETS[set.set]?.roles.length ?? 5)
        expect(new Set(set.items.map((i) => i.passageGroup)).size).toBe(set.items.length)
        // 교수 역할만 등록된 보충(교체 판본)은 평가 문항이 없다
        if ((SUPPLEMENTAL_SETS[set.set]?.roles ?? ['independent_check']).includes('independent_check')) expect(set.items.filter((i) => i.role === 'independent_check').length).toBeGreaterThanOrEqual(2)
      })
      it('평가 지문 문장이 교수 · 단서 글에 나오지 않는다', () => {
        const instruction = set.items.filter((i) => !isAssessmentRole(i.role)).flatMap((i) => [...i.body.sentences, ...(i.body.teach ?? []).map((t) => t.text), ...(i.body.hints ?? [])]).join(String.fromCharCode(10))
        for (const a of set.items.filter((i) => isAssessmentRole(i.role))) for (const x of a.body.sentences) expect(instruction).not.toContain(x)
      })
      it('학습자 보기에 Gold 칸이 없다', () => {
        for (const i of set.items) expect(Object.keys(learnerView(set, i).extra).sort()).toEqual(Object.keys(learnerView(set, i).extra).filter((k) => ['target', 'pairs', 'marks', 'focus', 'segments', 'ask', 'pair', 'taskStem'].includes(k)).sort())
      })
    })
  }
})

describe('교수 교체 보충(J07 teach-1 v4.3)', () => {
  const t = AUTHORED_SETS.find((s) => s.set === 'r5-central-meaning-teach1.v4.3')!
  it('검토된 바이트 sha · 교수 1역할 보충은 통과 · 일반 세트의 역할 누락은 여전히 거절', () => {
    const sha = (f: string) => createHash('sha256').update(fs.readFileSync(path.join(__dirname, '../authored', f))).digest('hex')
    expect(sha('r5-central-meaning.teach1-v4.3.json')).toBe(SUPPLEMENTAL_SETS[t.set]!.sha256)
    expect(validateAuthoredSet(t)).toEqual([])
    expect(validateAuthoredSet({ ...t, set: 'r5-unknown-teach.v1' }).join()).toMatch(/역할 5종/)
    const base = AUTHORED_SETS[0]!
    expect(validateAuthoredSet({ ...base, items: base.items.filter((i) => i.role === 'model_explanation') }).join()).toMatch(/역할 5종/)
    // 등록된 교체 id 외 문항이 끼거나 id 가 바뀌면 거절
    expect(validateAuthoredSet({ ...t, items: [{ ...t.items[0]!, id: 'r5-cm-teach-1-v44' }] }).join()).toMatch(/교체 보충 문항/)
  })
  it('학습자 후보에 teach-1 은 하나(v4.3)만 — v4.2 teach-1 은 대체됨', () => {
    expect(SUPERSEDED_AUTHORED_REFS[authoredRef('r5-cm-teach-1')]).toBe(authoredRef('r5-cm-teach-1-v43'))
    expect(isSupersededAuthoredRef(authoredRef('r5-cm-teach-1'))).toBe(true)
    expect(isSupersededAuthoredRef(authoredRef('r5-cm-teach-1-v43'))).toBe(false)
    const teach = authoredItemsFor('r.central_meaning', 'model_explanation').map((x) => x.item.id).filter((id) => id.startsWith('r5-cm-teach-1'))
    expect(teach).toEqual(['r5-cm-teach-1-v43'])
    // 원 팩 바이트(결속 v4.2)는 그대로 teach-1 을 가진다 — J07 v4.2 기록 경로 불변
    expect(R5_AUTHORED_SET.items.some((i) => i.id === 'r5-cm-teach-1')).toBe(true)
  })
})
