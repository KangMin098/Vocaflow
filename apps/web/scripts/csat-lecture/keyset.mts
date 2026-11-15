// apps/web/scripts/csat-lecture/keyset.mts
//
// 스크립트용 전량 조회 — OFFSET(`.range(from, …)`) 대신 **고유 키 커서**로 읽는다(저장소 가드 `offset-paging-budget`).
//   · keysetAll  : 고유하고 정렬 가능한 열 하나(기본 키)로 끝까지 읽는다.
//   · byIdChunks : 고유 키가 여러 열인 표(문항별 여러 행)는 문항 id 묶음으로 나눠 읽는다. 한 묶음이 한 응답 상한에 닿으면 멈춘다(조용히 잘리지 않게).
import type { SupabaseClient } from '@supabase/supabase-js'

const PAGE = 1000
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- supabase 질의 빌더의 제네릭이 표마다 달라 좁힐 수 없다
type Q = any

export async function keysetAll<T>(db: SupabaseClient, table: string, cols: string, key: string, filter?: (q: Q) => Q): Promise<T[]> {
  const rows: T[] = []
  let cursor: string | number | null = null
  for (;;) {
    let q: Q = db.from(table).select(cols)
    if (filter) q = filter(q)
    if (cursor != null) q = q.gt(key, cursor)
    const { data, error } = await q.order(key).limit(PAGE)
    if (error) throw new Error(`${table}: ${error.message}`)
    const part = (data ?? []) as T[]
    rows.push(...part)
    if (part.length < PAGE) return rows
    cursor = (part[part.length - 1] as Record<string, string | number>)[key]
  }
}

export async function byIdChunks<T>(db: SupabaseClient, table: string, cols: string, idCol: string, ids: readonly string[], filter?: (q: Q) => Q, size = 50): Promise<T[]> {
  const rows: T[] = []
  for (let i = 0; i < ids.length; i += size) {
    let q: Q = db.from(table).select(cols).in(idCol, ids.slice(i, i + size))
    if (filter) q = filter(q)
    const { data, error } = await q.limit(PAGE)
    if (error) throw new Error(`${table}: ${error.message}`)
    const part = (data ?? []) as T[]
    if (part.length >= PAGE) throw new Error(`${table}: 한 묶음이 ${PAGE}행에 닿았다 — 묶음 크기를 줄일 것`)
    rows.push(...part)
  }
  return rows
}
