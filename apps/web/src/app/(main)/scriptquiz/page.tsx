// apps/web/src/app/(main)/scriptquiz/page.tsx
//
// ScriptQuiz 진입면 (server) — **읽은 것의 확인 대기열**.
// 이전에는 퀴즈가 있는 챕터 129개를 전부 나열했고, 그중 41개는 학습자가 아직 읽지 않은
// 챕터라 풀면 줄거리가 새어 나갔다. 근거와 재설계 내역은 `lib/scriptquiz/queue.ts` 머리말.
//
// 문제 생성은 런타임 AI 미사용 — LCP 큐레이션 드레인(Claude Code)이 library_chapter_quiz 를 채운다.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { ScriptQuizQueue } from '@/components/game/scriptquiz/ScriptQuizQueue'
import { Screen } from '@/components/ui/ios'
import { loadScriptQuizHub } from '@/lib/scriptquiz/hub-state'
import type { QuizQueue } from '@/lib/scriptquiz/queue'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'ScriptQuiz — 읽은 것 확인하기',
  description: '읽은 챕터의 이해를 확인하세요',
}

const EMPTY: QuizQueue = { books: [], next: null, unconfirmed: 0, readTotal: 0 }

export default async function ScriptQuizHubPage() {
  const client = (await createClient()) as unknown as SupabaseClient<Database>
  // 대기열 · 카탈로그 · 인증 조회 중 하나라도 실패하면 빈 상태가 아니라 읽기 실패(다시 불러오기)다.
  const hub = await loadScriptQuizHub(client)

  return (
    <Screen width="content" background="bg2" padX="md">
      {hub.status === 'ok' ? (
        <ScriptQuizQueue queue={hub.queue} hasCatalog={hub.hasCatalog} />
      ) : (
        <ScriptQuizQueue queue={EMPTY} hasCatalog={false} loadFailed />
      )}
    </Screen>
  )
}
