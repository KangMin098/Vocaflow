// apps/web/src/lib/csat/criteria/my-criteria.ts
//
// **내 기준**(B3 · 설계서 §3-3) — 담기 · 모아 보기 · 재확인 앞에 먼저 보이기가 같은 규칙을 쓴다(순수 함수).
//   저장소는 기존 「내 공식」(`DissectionRecord.formulas` · /csat/formulas 와 같은 줄)이다 — 표 변경 없음.
//   「내 말로 고쳐 쓰기」 는 `mine` 칸에 둔다. 원문과 같거나 비면 칸을 두지 않는다(원문이 곧 내 기준).
import type { Criterion, CriterionFormula } from '../attempts/criterion'
import { criterionFormula } from '../attempts/criterion'
import type { Formula } from '../dissect'
import { toItemSlug } from '../item-slug'

/** 고쳐 쓴 글 정리 — 공백을 줄이고 너무 긴 글은 자른다(한 줄 기준) */
export const MINE_MAX = 200
export function cleanMine(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim().slice(0, MINE_MAX)
}

/** 「내 기준에 담기」 한 줄 — 같은 태그의 기존 줄이 있으면 출처만 늘리고, 새로 고쳐 쓴 글이 있으면 그것으로 바꾼다 */
export function keepCriterion(
  c: Criterion,
  o: { tag: string; typeId: string | null | undefined; itemId: string; prev: Formula | null | undefined; mine?: string | null },
): CriterionFormula & { mine?: string } {
  const base = criterionFormula(c, { tag: o.tag, typeId: o.typeId, itemId: o.itemId, prevSources: o.prev?.sources ?? [] })
  const mine = cleanMine(o.mine)
  const kept = mine && mine !== cleanMine(c.statement) ? mine : mine ? '' : cleanMine(o.prev?.mine)
  return kept ? { ...base, mine: kept } : base
}

/** 기록에 담는 갱신 — 같은 태그 줄을 바꿔 끼운다(다른 줄은 그대로) */
export function withKeptCriterion(formulas: readonly Formula[], next: Formula): Formula[] {
  return [...formulas.filter((f) => f.tag !== next.tag), next]
}

export interface CriterionView {
  tag: string
  /** 보일 문장 — 고쳐 쓴 글이 있으면 그것 */
  text: string
  /** 고쳐 썼으면 원문 */
  original: string | null
  conditions: string
  limit: string
  sources: { itemId: string; slug: string; href: string; case?: string }[]
}

export interface CriterionGroup {
  typeId: string
  typeName: string
  criteria: CriterionView[]
}

export function criterionViewOf(f: Formula): CriterionView {
  const mine = cleanMine(f.mine)
  return {
    tag: f.tag,
    text: mine || f.text,
    original: mine && mine !== f.text ? f.text : null,
    conditions: f.conditions ?? '',
    limit: f.limit ?? '',
    sources: f.sources.filter((s) => s.includes('#')).map((s) => {
      const c = f.cases?.[s]?.trim()
      return { itemId: s, slug: toItemSlug(s), href: `/csat/item/${toItemSlug(s)}`, ...(c ? { case: c } : {}) }
    }),
  }
}

const OTHER = '기타'

/** 유형별 묶음 — 해설 극장에서 담은 기준만. 유형 이름 순(이름 없는 유형은 맨 끝 「기타」), 묶음 안은 담은 순서 */
export function groupCriteria(formulas: readonly Formula[], typeNames: Readonly<Record<string, string>>): CriterionGroup[] {
  const groups = new Map<string, CriterionGroup>()
  for (const f of formulas) {
    if (f.from !== 'theater' || !f.text.trim()) continue
    const typeId = f.type || ''
    const g = groups.get(typeId) ?? { typeId, typeName: typeNames[typeId] ?? OTHER, criteria: [] }
    g.criteria.push(criterionViewOf(f))
    groups.set(typeId, g)
  }
  return [...groups.values()].sort((a, b) => {
    const ao = a.typeName === OTHER ? 1 : 0
    const bo = b.typeName === OTHER ? 1 : 0
    return ao - bo || a.typeName.localeCompare(b.typeName, 'ko')
  })
}

/**
 * 재확인 문항이 뜰 때 먼저 보일 내 기준 — ① 이 문항 또는 출발 문항(src)에서 담은 기준 ② 없으면 같은 유형에서 담은 기준.
 * 최대 `limit` 줄. 없으면 빈 배열(화면은 아무것도 보이지 않는다).
 */
export function criteriaForItem(
  formulas: readonly Formula[],
  q: { itemId: string; typeId?: string | null; srcItemId?: string | null },
  limit = 2,
): CriterionView[] {
  const mine = formulas.filter((f) => f.from === 'theater' && f.text.trim())
  const refs = new Set([q.itemId, q.srcItemId].filter((x): x is string => !!x))
  const direct = mine.filter((f) => f.sources.some((s) => refs.has(s)))
  const pool = direct.length ? direct : q.typeId ? mine.filter((f) => f.type === q.typeId) : []
  return pool.slice(-limit).reverse().map(criterionViewOf)
}
