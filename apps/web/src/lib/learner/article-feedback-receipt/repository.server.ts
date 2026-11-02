// apps/web/src/lib/learner/article-feedback-receipt/repository.server.ts
//
// T-0503 Core 2 — 지난 안내 연습 기록 읽기(서버). get_article_practice_receipt(p_attempt_id) 하나만 부른다 — 쓰지 않는다.
// 신원은 서버(auth.uid())가 정한다. 남의 · 없는 기록은 같은 not_found. 함수가 아직 없으면(제안 · 미설치) 「준비 중」 으로 말한다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/server'
import { isReceiptAttemptId, parseReceipt } from './parse'
import type { ArticlePracticeReceiptView } from './types'

export interface ReceiptReadDeps {
  client: () => Promise<Pick<SupabaseClient, 'rpc'>>
}

const DEFAULT_DEPS: ReceiptReadDeps = { client: async () => (await createClient()) as unknown as SupabaseClient }

export async function readArticlePracticeReceipt(attemptId: unknown, deps: ReceiptReadDeps = DEFAULT_DEPS): Promise<ArticlePracticeReceiptView> {
  if (!isReceiptAttemptId(attemptId)) return { state: 'invalid' }
  try {
    const client = await deps.client()
    const { data, error } = await client.rpc('get_article_practice_receipt', { p_attempt_id: attemptId })
    if (error) {
      const code = (error as { code?: string }).code
      return { state: 'unavailable', reason: code === 'PGRST202' || code === '42883' ? 'not_installed' : 'error' }
    }
    return parseReceipt(data, attemptId)
  } catch {
    return { state: 'unavailable', reason: 'error' }
  }
}
