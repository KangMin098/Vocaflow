// apps/web/src/lib/phonics/load.ts
//
// 파닉스 단원 표의 낱말 — shared_dictionary 실측 표제어를 읽기만 한다(쓰기 없음).
// 후보는 v_level ≤ 3 · 뜻 있음 · 영문 3~6자. 분류는 순수 함수 `buildUnitTable` 이 한다.

import 'server-only'

import { createClient } from '@/lib/supabase/server'

import { buildUnitTable, type DictRow, type UnitTable } from './units'

const PAGE = 1000

export async function loadPhonicsTable(): Promise<{ table: UnitTable; error: boolean }> {
  const supabase = await createClient()
  const rows: DictRow[] = []
  // PostgREST 한 응답 상한(1000행)을 넘을 수 있어 쪽으로 나눠 읽는다.
  for (let from = 0; from < 20 * PAGE; from += PAGE) {
    const { data, error } = await supabase
      .from('shared_dictionary')
      .select('word, meaning_ko, v_level, example_en')
      .lte('v_level', 3)
      .not('meaning_ko', 'is', null)
      .neq('meaning_ko', '')
      .filter('word', 'match', '^[A-Za-z]{3,6}$')
      .order('word')
      .range(from, from + PAGE - 1)
    if (error) return { table: buildUnitTable([]), error: true }
    rows.push(...((data ?? []) as DictRow[]))
    if (!data || data.length < PAGE) break
  }
  return { table: buildUnitTable(rows), error: false }
}
