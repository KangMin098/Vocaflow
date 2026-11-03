// apps/web/src/lib/learner/receipt-continue.server.ts
//
// RECEIPT-LEARNING-CONTINUE-20261103 — 지난 안내 연습 기록(ready)에서 학습을 이어 가는 보조 링크 두 개:
//   ① 그 기사의 **내 글**(관문이 확인한 본인 글) 다시 읽기 · ② 그 기사 범위 단어 목록.
// 기존 읽기 전용 loader(loadArticlePractice)를 그대로 쓴다 — 새 DB · RPC · 쓰기 없음. 기록(영수증) 화면 자체는 바꾸지 않는다.
// 링크는 load.ok 이고 loader 가 확인한 주인이 기록을 읽은 사람(viewerId)과 같을 때만. 실패 · 예외 · 다른 주인이면 null(링크만 숨김).
// 단어 링크: set → 그 세트 · text → 그 본인 글 · unknown(조회 실패) → 없음(엉뚱한 범위로 보내지 않는다). 둘 다 from=/text/{확인된 글}.

import 'server-only'

import type { ArticlePracticeLoad } from '@/lib/learner/article-practice-actions'
import type { ArticlePracticeReceiptView } from '@/lib/learner/article-feedback-receipt/types'
import { scopeWordsHref } from '@/lib/wordvault/source-filter'

export interface ReceiptContinuation {
  textHref: string
  wordsHref: string | null
}

export type ArticlePracticeLoader = (articleId: string) => Promise<ArticlePracticeLoad>

export async function readReceiptContinuation(
  view: ArticlePracticeReceiptView,
  viewerId: string | null,
  load: ArticlePracticeLoader,
): Promise<ReceiptContinuation | null> {
  if (view.state !== 'ready' || !viewerId) return null
  let res: ArticlePracticeLoad
  try {
    res = await load(view.articleId)
  } catch {
    return null
  }
  if (!res.ok || res.ownerId !== viewerId || !res.textId) return null
  // 단어 목록에서 같은 글로 돌아오게 확인된 본인 글을 from 으로 싣는다(목적지 SessionFrame 의 닫기 · Esc 가 읽는다)
  const textHref = `/text/${res.textId}`
  const wordsHref =
    res.vocab.kind === 'set'
      ? scopeWordsHref({ set: res.vocab.setId, from: textHref })
      : res.vocab.kind === 'text'
        ? scopeWordsHref({ text: res.textId, from: textHref })
        : null
  return { textHref, wordsHref }
}
