// apps/web/src/lib/csat/generated-inventory.ts
//
// **책장 재고 = 저장 문항(집계표) + 생성형 문항(빌더).**
//
// 초등 3종(`rhyme`·`word_meaning`·`spell_blank`)은 저장하지 않고 조판 때 사전에서 만든다.
// 집계표만 읽으면 그 칸이 0 이 되어 Dot Phonics 1권이 「문항 부족」으로 읽혔다(REVIEW-3 4절).
// 그래서 같은 빌더를 서버에서 돌려 센 칸을 집계표 칸에 더한다 — 상수가 아니라 그날 사전으로 센 수다.
//
// ⚠️ 사전 읽기는 무겁다(별표 2목록 + 3~8자 사전 낱말). **한 번 읽어 캐시**하고, 집계표와 같은
//   주기(`INVENTORY_REFRESH_MINUTES`)로만 다시 읽는다.
// ⚠️ 생성형을 못 셌으면 재고 전체를 「못 읽음」으로 돌린다 — 그 칸을 0 으로 두면 없는 부족을 적는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import {
  GENERATED_LIST_TAG,
  generatedCells,
  toElementaryPool,
  toSpellDictionary,
  type GeneratedCell,
} from '@vocaflow/library-pipeline/textbook-generated-inventory'

import { INVENTORY_REFRESH_MINUTES, loadDcpInventory, type DcpInventory } from './item-count'

const PAGE = 1000

async function keyset(
  db: SupabaseClient,
  columns: string,
  apply: (q: any) => any, // eslint-disable-line @typescript-eslint/no-explicit-any
): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = []
  let cursor = ''
  for (;;) {
    const { data, error } = await apply(db.from('shared_dictionary').select(columns))
      .gt('word', cursor)
      .order('word', { ascending: true })
      .limit(PAGE)
    if (error) throw new Error(error.message)
    const rows = (data ?? []) as Record<string, unknown>[]
    out.push(...rows)
    if (rows.length < PAGE) break
    cursor = String(rows[rows.length - 1]!.word)
  }
  return out
}

/** 사전에서 생성형 칸을 센다 — 조판기(`volume-pool.mjs`)와 같은 풀·사전·빌더. */
export async function measureGeneratedCells(db: SupabaseClient): Promise<GeneratedCell[]> {
  const tags = [...new Set(Object.values(GENERATED_LIST_TAG))]
  const [pools, dictWords] = await Promise.all([
    Promise.all(
      tags.map(async (tag) => {
        const rows = await keyset(db, 'word, meaning_ko, rhyme_key, synonyms', (q) =>
          q.contains('list_tags', [tag]),
        )
        return [tag, toElementaryPool(rows as never)] as const
      }),
    ),
    // 철자 완성의 분모는 사전 전체다. 3~8자만 쓰이므로 서버에서 거른다(거름 결과는 같다).
    keyset(db, 'word', (q) => q.filter('word', 'imatch', '^[a-z]{3,8}$')),
  ])
  return generatedCells(new Map(pools), toSpellDictionary(dictWords.map((r) => r.word)))
}

let cache: { at: number; cells: Promise<GeneratedCell[]> } | null = null

/** 캐시된 생성형 칸. 실패한 읽기는 캐시하지 않는다. */
export function loadGeneratedCells(db: SupabaseClient, now = Date.now()): Promise<GeneratedCell[]> {
  if (cache && now - cache.at < INVENTORY_REFRESH_MINUTES * 60_000) return cache.cells
  const cells = measureGeneratedCells(db)
  const entry = { at: now, cells }
  cache = entry
  cells.catch(() => {
    if (cache === entry) cache = null
  })
  return cells
}

/** 집계표 재고에 생성형 칸을 더한다(순수). 생성형 유형은 집계표에 없지만, 있으면 더한다. */
export function mergeGeneratedInventory(inv: DcpInventory, gen: readonly GeneratedCell[]): DcpInventory {
  if (!inv.ok) return inv
  const cells = inv.cells.map((c) => ({ ...c }))
  let items = inv.items
  let explained = inv.explained
  for (const g of gen) {
    const hit = cells.find((c) => c.type === g.type && c.vLevel === g.vLevel)
    if (hit) {
      hit.items += g.items
      hit.explained += g.explained
    } else {
      cells.push({ type: g.type, vLevel: g.vLevel, items: g.items, explained: g.explained })
    }
    items += g.items
    explained += g.explained
  }
  return { ...inv, cells, items, explained }
}

/** 책장 판정이 읽는 재고 — 저장 + 생성형. 시리즈·주문 화면이 이 한 줄로 잇는다. */
export async function loadShelfInventory(db: SupabaseClient): Promise<DcpInventory> {
  const [inv, gen] = await Promise.all([
    loadDcpInventory(db),
    loadGeneratedCells(db).then(
      (cells) => ({ ok: true as const, cells }),
      (e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : String(e) }),
    ),
  ])
  if (!gen.ok) return { ok: false, error: `생성형 재고(사전)를 못 셌다: ${gen.error}` }
  return mergeGeneratedInventory(inv, gen.cells)
}
