// apps/web/src/lib/library/catalog/dedupe.ts
//
// catalog dedupe — 작품 키(sourcing/work-key)로 판본을 묶어 대표 판본·대체 판본·보유 여부를 curation_meta.work 에 적는다.
// 키: workKey(부제 버림)로 모으고, 한 소스 안에서 같은 머리에 부제가 다른 제목이 둘 이상인 묶음만 fullWorkKey(부제 살림)로 나눈다.
// 대표 판본: 본문 판본 우선순위(SE > PG > Wikisource) → 그 밖 소스 → 이미 적재된 행 → source·source_id 순(안정).
// 보유: 묶음 안 아무 행의 imported_book_id, 없으면 library_books 작품 키 일치.

import { EDITION_PRIORITY, fullWorkKey, isTitlePrefixWork, normalizeWorkTitle, workKey } from '../sourcing/work-key'
import { sameJson, type CatalogWork } from './contract'

export interface DedupeRow {
  id: string
  source: string
  source_id: string
  title: string
  author: string | null
  imported_book_id: string | null
  work?: CatalogWork | null
}

export interface OwnedBook {
  id: string
  title: string
  author: string | null
}

export interface DedupeResult {
  /** 바뀐 행만 — id → 새 work */
  patches: Array<{ id: string; work: CatalogWork }>
  groups: number
  multiEditionGroups: number
  ownedRows: number
  skippedNoKey: number
}

function rank(r: DedupeRow): number {
  return EDITION_PRIORITY[r.source] ?? 9
}

export function computeWorks(rows: DedupeRow[], books: OwnedBook[]): DedupeResult {
  // 보유 대조: 묶음 키가 부제를 살린 키일 수도 있으니 책마다 두 키를 다 건다(부제 없는 키가 먼저).
  const bookByKey = new Map<string, string>()
  const sortedBooks = [...books].sort((a, z) => a.id.localeCompare(z.id)).filter((b) => normalizeWorkTitle(b.title))
  for (const keyOf of [workKey, fullWorkKey]) {
    for (const b of sortedBooks) {
      const k = keyOf(b.title, b.author)
      if (!bookByKey.has(k)) bookByKey.set(k, b.id)
    }
  }
  // 1) 부제를 버린 키(workKey)로 모은다.
  const byBase = new Map<string, Array<{ row: DedupeRow; full: string }>>()
  let skippedNoKey = 0
  for (const r of rows) {
    if (!normalizeWorkTitle(r.title)) {
      skippedNoKey++
      continue
    }
    const k = workKey(r.title, r.author)
    const item = { row: r, full: fullWorkKey(r.title, r.author) }
    const g = byBase.get(k)
    if (g) g.push(item)
    else byBase.set(k, [item])
  }
  // 2) 한 소스 안에서 같은 머리에 부제가 다른 제목이 둘 이상이면(「Cat & Dog: Where Is Cat」·「…: Dog Is Cold」)
  //    부제는 시리즈 권을 가르는 표제다 — 그 묶음 전체를 부제 살린 키로 다시 나눈다.
  //    한 소스에 한 제목뿐이면(PG 「Frankenstein; Or, …」 ↔ SE 「Frankenstein」) 부제를 버린 키로 판본을 묶는다.
  const groups = new Map<string, DedupeRow[]>()
  for (const [base, items] of byBase) {
    const fullsBySource = new Map<string, Set<string>>()
    for (const { row, full } of items) {
      const s = fullsBySource.get(row.source) ?? new Set<string>()
      s.add(full)
      fullsBySource.set(row.source, s)
    }
    const split = [...fullsBySource.values()].some((s) => s.size > 1)
    for (const { row, full } of items) {
      const k = split ? full : base
      const g = groups.get(k)
      if (g) g.push(row)
      else groups.set(k, [row])
    }
  }
  // SE 우선(사용자 규칙): SE 가 없는 묶음이 같은 저자 SE 묶음의 긴 원제면 그 SE 묶음에 붙인다.
  const seKeys = [...groups.entries()].filter(([, g]) => g.some((r) => r.source === 'standard_ebooks')).map(([k]) => k)
  for (const [k, g] of [...groups.entries()]) {
    if (g.some((r) => r.source === 'standard_ebooks')) continue
    const target = seKeys.filter((sk) => isTitlePrefixWork(sk, k)).sort((a, b) => b.length - a.length)[0]
    if (!target) continue
    groups.get(target)!.push(...g)
    groups.delete(k)
  }
  const patches: DedupeResult['patches'] = []
  let multi = 0
  let ownedRows = 0
  for (const [key, g] of groups) {
    g.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        Number(b.imported_book_id != null) - Number(a.imported_book_id != null) ||
        a.source.localeCompare(b.source) ||
        a.source_id.localeCompare(b.source_id),
    )
    if (g.length > 1) multi++
    const owned =
      g.map((r) => r.imported_book_id).filter((x): x is string => !!x).sort()[0] ?? bookByKey.get(key) ?? null
    for (const [i, r] of g.entries()) {
      const work: CatalogWork = {
        key,
        primary: i === 0,
        alternates: g.filter((o) => o !== r).map((o) => ({ source: o.source, source_id: o.source_id })),
        owned_book_id: owned,
      }
      if (owned) ownedRows++
      if (!sameJson(r.work ?? null, work)) patches.push({ id: r.id, work })
    }
  }
  return { patches, groups: groups.size, multiEditionGroups: multi, ownedRows, skippedNoKey }
}
