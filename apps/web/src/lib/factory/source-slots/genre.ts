// apps/web/src/lib/factory/source-slots/genre.ts
//
// 기출 갈래 기준(SOURCE_FINAL_GOAL ★★ · 17:24 ①) — 순수 함수.
//   입력: 기출 문항(in_scope) 하나 또는 같은 값 묶음 하나의 갈래 행(csat_item_genre ⋈ csat_items).
//   n 이 있으면 그 행은 문항 n 개 묶음이고 words 는 그 묶음의 낱말 수 평균(words_n 개 기준).
//   출력: 유형마다 문항 수 · 아직 판정 안 됨 · mode / field / register / abstraction 비율(판정된 값만 분모) · 낱말 수 평균.

export const GENRE_MODES = ['argument', 'exposition', 'narrative', 'practical', 'biography', 'chart'] as const
export const GENRE_FIELDS = ['humanities', 'social', 'natural', 'technology', 'arts', 'life'] as const
export const GENRE_REGISTERS = ['academic', 'essay', 'news', 'story', 'notice'] as const
export const GENRE_ABSTRACTIONS = ['low', 'mid', 'high'] as const

export const GENRE_LABEL: Record<string, string> = {
  argument: '논증', exposition: '설명', narrative: '서사', practical: '실용', biography: '전기', chart: '도표',
  humanities: '인문', social: '사회', natural: '자연', technology: '기술', arts: '예술', life: '생활',
  academic: '학술', essay: '수필', news: '기사', story: '이야기', notice: '안내',
  low: '낮음', mid: '중간', high: '높음',
}

export interface GenreRow {
  type_id: string | null
  type_name: string | null
  mode: string | null
  field: string | null
  register: string | null
  abstraction: string | null
  /** 낱말 수(묶음이면 평균) · 모르면 null */
  words: number | null
  /** 묶음 행의 문항 수(없으면 1) */
  n?: number | null
  /** words 평균의 표본 수(없으면 words 가 있을 때 n) */
  words_n?: number | null
  /** 폐지 유형(csat_types.status = retired) — 표에서는 따로 */
  retired?: boolean | null
}

export type Shares = Record<string, number>
export interface GenreBaseline {
  type_id: string
  type_name: string
  items: number
  /** mode · field · register · abstraction 가운데 하나라도 비어 있는 문항(genre-baseline.mjs 와 같은 규칙) */
  unjudged: number
  retired: boolean
  mode: Shares; field: Shares; register: Shares; abstraction: Shares
  /** 낱말 수 평균(반올림) · 낱말 수가 하나도 없으면 null */
  wordsAvg: number | null
}

type Acc = { name: string; retired: boolean; items: number; unjudged: number; mode: Map<string, number>; field: Map<string, number>; register: Map<string, number>; abstraction: Map<string, number>; wSum: number; wN: number }

const toShares = (m: Map<string, number>, order: readonly string[]): Shares => {
  const total = Array.from(m.values()).reduce((a, b) => a + b, 0)
  const out: Shares = {}
  if (total === 0) return out
  for (const k of order) if (m.has(k)) out[k] = m.get(k)! / total
  for (const [k, v] of Array.from(m)) if (!(k in out)) out[k] = v / total
  return out
}

/** 유형별 갈래 기준표. 유형 id 차례로. type_id 가 없는 행은 「(유형 없음)」 한 줄로. */
export function genreBaseline(rows: readonly GenreRow[]): GenreBaseline[] {
  const by = new Map<string, Acc>()
  for (const r of rows) {
    const n = Math.max(0, Number(r.n ?? 1) || 0)
    if (n === 0) continue
    const id = r.type_id ?? '(유형 없음)'
    let a = by.get(id)
    if (!a) by.set(id, (a = { name: r.type_name ?? id, retired: Boolean(r.retired), items: 0, unjudged: 0, mode: new Map(), field: new Map(), register: new Map(), abstraction: new Map(), wSum: 0, wN: 0 }))
    a.items += n
    if (!r.mode || !r.field || !r.register || !r.abstraction) a.unjudged += n
    const add = (m: Map<string, number>, v: string | null) => { if (v) m.set(v, (m.get(v) ?? 0) + n) }
    add(a.mode, r.mode); add(a.field, r.field); add(a.register, r.register); add(a.abstraction, r.abstraction)
    if (r.words != null && Number.isFinite(Number(r.words))) {
      const wn = Number(r.words_n ?? n) || 0
      a.wSum += Number(r.words) * wn
      a.wN += wn
    }
  }
  return Array.from(by, ([type_id, a]) => ({
    type_id, type_name: a.name, retired: a.retired, items: a.items, unjudged: a.unjudged,
    mode: toShares(a.mode, GENRE_MODES), field: toShares(a.field, GENRE_FIELDS),
    register: toShares(a.register, GENRE_REGISTERS), abstraction: toShares(a.abstraction, GENRE_ABSTRACTIONS),
    wordsAvg: a.wN > 0 ? Math.round(a.wSum / a.wN) : null,
  })).sort((x, y) => x.type_id.localeCompare(y.type_id))
}

/** 비율 한 칸 글 — 「설명 62% · 논증 30%」(큰 차례 · 5% 미만은 「그 밖 n%」로 묶음). 비었으면 「—」. */
export function sharesText(sh: Shares, min = 0.05): string {
  const e = Object.entries(sh).sort((a, b) => b[1] - a[1])
  if (!e.length) return '—'
  const big = e.filter(([, v]) => v >= min)
  const rest = e.filter(([, v]) => v < min).reduce((s, [, v]) => s + v, 0)
  const parts = big.map(([k, v]) => `${GENRE_LABEL[k] ?? k} ${Math.round(v * 100)}%`)
  if (rest > 0) parts.push(`그 밖 ${Math.round(rest * 100)}%`)
  return parts.join(' · ')
}

/** 전체 합(머리 한 줄) — 문항 · 아직 판정 안 됨. */
export function genreTotals(rows: readonly GenreBaseline[]): { items: number; unjudged: number } {
  return rows.reduce((t, r) => ({ items: t.items + r.items, unjudged: t.unjudged + r.unjudged }), { items: 0, unjudged: 0 })
}
