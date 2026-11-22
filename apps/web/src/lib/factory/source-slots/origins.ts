// apps/web/src/lib/factory/source-slots/origins.ts
//
// 기출 원천 종류(19:10 ②) — 순수 함수. 입력은 RPC admin_csat_origin_kinds 의 묶음 행(서지 있는 knowledge_csat_origins).
//   scope 'all' = 원천 하나를 한 번(머리 합 · 열별 분포) · scope 'type' = 유형 × 원천(같은 유형 한 번 · 장문 세트는 유형마다).
//   판정 값 null = 「판정 전」(0 으로 삼키지 않고 따로 셈). 같은 셈: scripts/source-genre/origins-summary.mjs.

export const ORIGIN_KINDS = ['academic_monograph', 'university_textbook', 'trade_nonfiction', 'journal', 'agency_report', 'web'] as const
export const ORIGIN_KIND_LABEL: Record<string, string> = {
  academic_monograph: '학술 단행본', university_textbook: '대학 교재', trade_nonfiction: '교양 논픽션',
  journal: '학술지', agency_report: '기관 보고서', web: '웹',
  specialist: '전문가', intro: '입문', general: '일반 독자',
  oa: '공개', closed: '비공개', unknown: '모름',
  humanities: '인문', social: '사회', natural: '자연', technology: '기술', arts: '예술', life: '생활',
}
export const UNJUDGED = 'unjudged'

export interface OriginKindRow {
  scope: string | null
  type_id: string | null
  type_name: string | null
  source_kind: string | null
  audience_level: string | null
  oa_status: string | null
  field: string | null
  decade: string | null
  n: number | null
}

type Counts = Record<string, number>
export interface OriginTypeRow { type_id: string; type_name: string; total: number; kinds: Counts }
export interface OriginKindSummary {
  /** 서지 있는 원천 수(scope all 합) */
  origins: number
  /** 원천 종류 판정 전(source_kind null) 원천 수 */
  unjudged: number
  margin: { source_kind: Counts; audience_level: Counts; oa_status: Counts; field: Counts; decade: Counts }
  /** 유형 × 원천 종류 · 원천 수 많은 유형 먼저 */
  types: OriginTypeRow[]
  /** 표 열 — 값이 하나라도 있는 종류만(정해진 차례 · 판정 전은 맨 뒤) */
  columns: string[]
}

const inc = (o: Counts, k: string, n: number) => { o[k] = (o[k] ?? 0) + n }
const num = (v: unknown) => Math.max(0, Number(v) || 0)
const KNOWN: readonly string[] = ORIGIN_KINDS

export function originKinds(rows: readonly OriginKindRow[]): OriginKindSummary {
  const margin: OriginKindSummary['margin'] = { source_kind: {}, audience_level: {}, oa_status: {}, field: {}, decade: {} }
  const byType = new Map<string, OriginTypeRow>()
  let origins = 0
  for (const r of rows) {
    const n = num(r.n)
    if (!n) continue
    const kind = r.source_kind ?? UNJUDGED
    if (r.scope === 'all') {
      origins += n
      inc(margin.source_kind, kind, n)
      inc(margin.audience_level, r.audience_level ?? UNJUDGED, n)
      inc(margin.oa_status, r.oa_status ?? UNJUDGED, n)
      inc(margin.field, r.field ?? UNJUDGED, n)
      inc(margin.decade, r.decade ?? 'unknown', n)
    } else if (r.scope === 'type') {
      const id = r.type_id ?? 'unknown_type'
      let t = byType.get(id)
      if (!t) byType.set(id, (t = { type_id: id, type_name: r.type_name ?? id, total: 0, kinds: {} }))
      t.total += n
      inc(t.kinds, kind, n)
    }
  }
  const seen = new Set(Array.from(byType.values()).flatMap((t) => Object.keys(t.kinds)))
  const columns = [
    ...KNOWN.filter((k) => seen.has(k)),
    ...Array.from(seen).filter((k) => k !== UNJUDGED && !KNOWN.includes(k)).sort(),
    ...(seen.has(UNJUDGED) ? [UNJUDGED] : []),
  ]
  const types = Array.from(byType.values()).sort((a, b) => b.total - a.total || a.type_id.localeCompare(b.type_id))
  return { origins, unjudged: margin.source_kind[UNJUDGED] ?? 0, margin, types, columns }
}

export const originLabel = (k: string) => (k === UNJUDGED ? '판정 전' : ORIGIN_KIND_LABEL[k] ?? k)

/** 열 분포 한 줄 — 큰 순 「학술 단행본 3 · 판정 전 1」. byName 이면 이름 차례(연대: 오래된 것부터 · 연도 모름 끝). */
export function countsText(c: Counts, byName = false): string {
  const e = Object.entries(c)
  if (!e.length) return '—'
  e.sort(byName
    ? (a, b) => (a[0] === 'unknown' ? 1 : b[0] === 'unknown' ? -1 : a[0].localeCompare(b[0]))
    : (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  return e.map(([k, n]) => `${byName && k === 'unknown' ? '연도 모름' : originLabel(k)} ${n}`).join(' · ')
}
