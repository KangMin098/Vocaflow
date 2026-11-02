// apps/web/src/lib/learner/article-feedback-receipt/repository.server.ts
//
// T-0503 Core 2 — 지난 안내 연습 기록 읽기(서버). get_article_practice_receipt(p_attempt_id) 하나만 부른다 — 쓰지 않는다.
// 신원은 서버(auth.uid())가 정하고, 남의 · 없는 기록은 같은 not_found. 함수가 아직 없으면(제안 · 미설치) 「준비 중」 으로 말한다.
// F04 — 읽기 전에 서버가 확인한 지금 사용자(viewerId)를 함께 돌려준다. 화면은 이 기록을 그 사용자에게만, 브라우저 신원이 같다고
//   확인된 동안만 보인다(ReceiptViewerGate). 세션 없음만 signed_out — 그 밖의 신원 확인 실패는 unavailable(「없음」 아님).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/server'
import { isReceiptAttemptId, parseReceipt } from './parse'
import type { ArticlePracticeReceiptView } from './types'

type ReceiptClient = Pick<SupabaseClient, 'rpc'> & { auth: Pick<SupabaseClient['auth'], 'getUser'> }

export interface ReceiptReadDeps {
  client: () => Promise<ReceiptClient>
}

const DEFAULT_DEPS: ReceiptReadDeps = { client: async () => (await createClient()) as unknown as ReceiptClient }

/** 읽은 기록 + 그 읽기를 한 서버 신원. viewerId 는 비교용(화면 · 주소에 내지 않는다) */
export interface ReceiptRead {
  view: ArticlePracticeReceiptView
  viewerId: string | null
}

export async function readArticlePracticeReceiptForViewer(attemptId: unknown, deps: ReceiptReadDeps = DEFAULT_DEPS): Promise<ReceiptRead> {
  if (!isReceiptAttemptId(attemptId)) return { view: { state: 'invalid' }, viewerId: null }
  try {
    const client = await deps.client()
    let viewerId: string | null = null
    try {
      const { data, error } = await client.auth.getUser()
      // 세션 없음이 아닌 신원 오류는 user 가 함께 와도 믿지 않는다(T-0413 F01 과 같은 규칙)
      if (error && (error as { name?: string }).name !== 'AuthSessionMissingError') return { view: { state: 'unavailable', reason: 'error' }, viewerId: null }
      viewerId = data?.user?.id ?? null
    } catch {
      return { view: { state: 'unavailable', reason: 'error' }, viewerId: null }
    }
    if (!viewerId) return { view: { state: 'signed_out' }, viewerId: null }
    const { data, error } = await client.rpc('get_article_practice_receipt', { p_attempt_id: attemptId })
    if (error) {
      const code = (error as { code?: string }).code
      return { view: { state: 'unavailable', reason: code === 'PGRST202' || code === '42883' ? 'not_installed' : 'error' }, viewerId }
    }
    return { view: parseReceipt(data, attemptId), viewerId }
  } catch {
    return { view: { state: 'unavailable', reason: 'error' }, viewerId: null }
  }
}

/** 기록 상태만(신원 결속이 필요 없는 호출) */
export async function readArticlePracticeReceipt(attemptId: unknown, deps: ReceiptReadDeps = DEFAULT_DEPS): Promise<ArticlePracticeReceiptView> {
  return (await readArticlePracticeReceiptForViewer(attemptId, deps)).view
}
