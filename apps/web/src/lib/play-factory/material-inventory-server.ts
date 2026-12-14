// apps/web/src/lib/play-factory/material-inventory-server.ts
// 재고 패널 읽기 — play_book_bundles 의 elements 만 읽어 앱에서 집계한다(쓰기 없음, DB 변경 없음).
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { aggregateMaterialInventory, type InventoryBundle, type MaterialInventory } from './material-inventory'

export async function loadMaterialInventory(client = createAdminClient() as unknown as SupabaseClient): Promise<MaterialInventory> {
  const rows: InventoryBundle[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from('play_book_bundles').select('book_id,revision,status,elements').order('book_id').range(from, from + 999)
    if (error) throw new Error(`꾸러미 재고를 읽지 못했다: ${error.message}`)
    rows.push(...((data ?? []) as InventoryBundle[]))
    if (!data || data.length < 1000) break
  }
  return aggregateMaterialInventory(rows)
}
