// apps/web/src/app/kids/_data/server-record-rpc.ts
// 읽기 기록·들머리 확인 기록의 서버 함수 쓰기(승인 ③ · 2026-12-22). 순수 모양 검사 + RPC 호출만 — 소유 확인은 부르는 쪽(guardianClient + ownedChild)이 먼저 한다.
// - 쓰는 쪽은 service_role 클라이언트다(RPC 가 auth.role() = service_role 만 받는다). 보호자 세션의 직접 INSERT 는 SQL(B2·C2)이 막는다.
// - SQL 적용 전(함수 없음: PGRST202 · 42883)에는 'missing' 을 돌려 부르는 쪽이 지금처럼 직접 쓴다 — 앱을 먼저 넣고 SQL 을 뒤에 적용하는 차례.
// - 함수가 있으면 그 결과만 믿는다(거절을 직접 쓰기로 우회하지 않는다).
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

/** 서버 함수가 아직 없는 DB — PostgREST 스키마 캐시(PGRST202) 또는 Postgres undefined_function(42883). */
export function missingServerFunction(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  return code === 'PGRST202' || code === '42883'
}

export interface BookReadRpcArgs {
  guardianId: string
  childId: string
  bookId: string
  /** 고른 방식(섬 기본보다 어렵게는 DB 가 낮춘다) 또는 듣기만 */
  way: 'alone' | 'together' | 'aloud' | 'listen'
  source: 'today' | 'more' | 'shelf' | 'listen-only'
  /** 첫 응답(정답 판정은 DB 가 꾸러미로) */
  responses: { index: number; choice: string }[]
  /** 쪽마다 머문 초(기기 값) — 빠른 쪽은 DB 가 센다 */
  pageSeconds?: number[] | null
  coverage?: number | null
}

/** play_record_book_read — 'saved'(기록함) · 'skipped'(듣기만 같은 날 두 번 등 DB 가 기록하지 않음) · 'missing'(함수 없음). */
export async function recordBookReadByServer(writer: SupabaseClient, args: BookReadRpcArgs): Promise<'saved' | 'skipped' | 'missing'> {
  const coverage = args.coverage === undefined || args.coverage === null ? null : Math.round(Math.min(1, Math.max(0, args.coverage)) * 10000) / 10000
  const { data, error } = await writer.rpc('play_record_book_read', {
    p_guardian: args.guardianId, p_child: args.childId, p_book_id: args.bookId, p_way: args.way, p_source: args.source,
    p_responses: args.responses.map(({ index, choice }) => ({ index, choice })),
    p_page_seconds: args.pageSeconds ?? null, p_coverage: coverage,
  })
  if (error) {
    if (missingServerFunction(error)) return 'missing'
    throw new Error('Book read not saved')
  }
  return data ? 'saved' : 'skipped'
}

/** play_record_unit_check — 'saved' · 'missing'(함수 없음). 다른 응답의 재전송은 DB 가 거절한다(오류). */
export async function recordUnitCheckByServer(writer: SupabaseClient, args: { guardianId: string; childId: string; unitId: string; answers: unknown[]; firstCorrect: number }): Promise<'saved' | 'missing'> {
  const { error } = await writer.rpc('play_record_unit_check', { p_guardian: args.guardianId, p_child: args.childId, p_unit_id: args.unitId, p_answers: args.answers, p_first_correct: args.firstCorrect })
  if (error) {
    if (missingServerFunction(error)) return 'missing'
    throw new Error('Unit check not saved')
  }
  return 'saved'
}
