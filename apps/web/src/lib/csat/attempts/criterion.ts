// apps/web/src/lib/csat/attempts/criterion.ts
//
// **기준 한 줄**(설계서 §3-3) — 다음에 쓸 기준과 그 적용 조건. 표시와 저장이 같은 규칙을 쓴다(순수 함수).
//   ① 문항별 원리(`inquiry.principle.statement` + 통하는 조건 · 안 통하는 조건)가 있으면 그것 — 「이 문항의 기준」
//   ② 없으면 유형 교수 계약의 관계 문장(`teaching-contract.ts`) — 「이 유형의 기준」 으로 **구분해** 보인다
// 저장 태그: 유형 문장은 예전 식(`theater|유형|관계 문장`) 그대로라 이미 저장한 기준과 같은 줄로 모인다(이주 없음).
// 문항별 원리는 문장이 다르면 다른 줄, 같은 문장이면 한 줄에 출처 문항만 늘어난다.

export interface Criterion {
  source: 'item' | 'type'
  /** 화면 라벨 — 문항에서 얻은 기준인지 유형 공통 문장인지 */
  label: '이 문항의 기준' | '이 유형의 기준'
  statement: string
  /** 통하는 조건 */
  when: string[]
  /** 안 통하는 조건 */
  whenNot: string[]
}

export interface ItemPrincipleLike { statement: string; when_applies: string[]; when_not: string[] }
export interface TypeGoalLike { relation: string; answerDesign: string; pitfalls: string[] }

const clean = (xs: readonly string[] | null | undefined) => (xs ?? []).map((x) => x.trim()).filter(Boolean)

export function criterionOf(principle: ItemPrincipleLike | null | undefined, goal: TypeGoalLike | null | undefined): Criterion | null {
  const statement = principle?.statement?.trim()
  if (principle && statement) return { source: 'item', label: '이 문항의 기준', statement, when: clean(principle.when_applies), whenNot: clean(principle.when_not) }
  const relation = goal?.relation?.trim()
  if (goal && relation) return { source: 'type', label: '이 유형의 기준', statement: relation, when: clean([goal.answerDesign]), whenNot: clean(goal.pitfalls.slice(0, 1)) }
  return null
}

/** 저장 태그의 씨앗 — 호출부가 `hashTag` 로 줄인다 */
export function criterionTagSeed(c: Criterion, typeId: string | null | undefined): string {
  return `theater|${typeId ?? ''}|${c.statement}`
}

export interface CriterionFormula {
  tag: string
  text: string
  type: string
  sources: string[]
  conditions: string
  limit: string
  from: 'theater'
}

/** 「내 기준에 담기」 가 남기는 한 줄 — 같은 태그의 기존 줄이 있으면 출처 문항만 더한다 */
export function criterionFormula(c: Criterion, o: { tag: string; typeId: string | null | undefined; itemId: string; prevSources: readonly string[] }): CriterionFormula {
  return {
    tag: o.tag,
    text: c.statement,
    type: o.typeId ?? '',
    sources: [...new Set([...o.prevSources, o.itemId])],
    conditions: c.when.join(' · '),
    limit: c.whenNot.join(' · '),
    from: 'theater',
  }
}
