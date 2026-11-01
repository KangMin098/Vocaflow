// apps/web/src/lib/scriptquiz/hub-state.ts
//
// ScriptQuiz 진입면 데이터 읽기 — 대기열 · 카탈로그 · 인증 조회 중 하나라도 실패하면 전체가 `unavailable` 이다.
// 실패를 빈 대기열로 바꾸면 「아직 읽은 챕터가 없어요」 · 샘플 체험으로 학습자를 엉뚱한 데 보낸다.
// 성공한 한쪽만 내보내지도 않는다(카탈로그 없이 대기열만 보이면 그것이 완전한 목록처럼 읽힌다).
// 기존 로더 · 쿼리 · 필터를 그대로 부른다 — 읽기만 하고 새 조회를 만들지 않는다.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { fetchChapterQuizCatalog } from '@/lib/scriptquiz/questions'
import { fetchScriptQuizQueue, type QuizQueue } from '@/lib/scriptquiz/queue'

export type ScriptQuizHubState =
  | { status: 'ok'; queue: QuizQueue; hasCatalog: boolean }
  | { status: 'unavailable' }

export async function loadScriptQuizHub(client: SupabaseClient<Database>): Promise<ScriptQuizHubState> {
  try {
    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser()
    // 세션이 없을 뿐(AuthSessionMissingError)이면 기존 비로그인 흐름. 그 밖의 인증 오류는 누구인지 모르는 것이다.
    if (authError && authError.name !== 'AuthSessionMissingError') return { status: 'unavailable' }

    // 카탈로그 유무는 빈 상태 문구를 가른다 — "내가 안 읽었다" 와 "아직 안 만들어졌다" 는
    // 학습자가 해야 할 일이 정반대다(읽으러 가기 vs 기다리기).
    const [queue, catalog] = await Promise.all([
      fetchScriptQuizQueue(client, user?.id ?? null),
      fetchChapterQuizCatalog(client),
    ])
    return { status: 'ok', queue, hasCatalog: catalog.length > 0 }
  } catch (e) {
    // 원인은 서버 로그에 남긴다(침묵 삼킴 금지) — 화면에는 일반 실패만
    console.warn('[scriptquiz] hub read failed:', e instanceof Error ? e.message : e)
    return { status: 'unavailable' }
  }
}
