// apps/web/src/lib/phonics/load.ts
//
// 파닉스 단원 표의 낱말 — shared_dictionary 실측 표제어를 읽기만 한다(쓰기 없음).
// 공개 화면이라 비로그인도 열린다. shared_dictionary RLS 는 authenticated 만 허용하므로
// 서버 전용 admin 클라이언트로 필요한 열만 읽는다(읽기 전용).
// 후보는 v_level ≤ 3 · 뜻 있음 · 영문 3~6자. 분류는 순수 함수 `buildUnitTable` 이 한다.
// 못 읽음은 error:true 로 돌려 「준비 중」(빈 단원)과 구분한다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import { buildUnitTable, type DictRow, type UnitTable } from './units'

const PAGE = 1000

function adminOrNull(): SupabaseClient | null {
  try {
    return createAdminClient() as unknown as SupabaseClient
  } catch {
    return null
  }
}

export async function loadPhonicsTable(
  db: SupabaseClient | null = adminOrNull(),
): Promise<{ table: UnitTable; error: boolean }> {
  const failed = { table: buildUnitTable([]), error: true }
  if (!db) return failed
  const rows: DictRow[] = []
  try {
    // PostgREST 한 응답 상한(1000행)을 넘을 수 있어 쪽으로 나눠 읽는다.
    for (let from = 0; from < 20 * PAGE; from += PAGE) {
      const { data, error } = await db
        .from('shared_dictionary')
        .select('word, meaning_ko, v_level, example_en')
        .lte('v_level', 3)
        .not('meaning_ko', 'is', null)
        .neq('meaning_ko', '')
        .filter('word', 'match', '^[A-Za-z]{3,6}$')
        .order('word')
        .range(from, from + PAGE - 1)
      if (error) return failed
      rows.push(...((data ?? []) as DictRow[]))
      if (!data || data.length < PAGE) break
    }
  } catch {
    return failed
  }
  return { table: buildUnitTable(rows), error: false }
}
