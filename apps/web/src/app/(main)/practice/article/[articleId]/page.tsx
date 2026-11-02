// apps/web/src/app/(main)/practice/article/[articleId]/page.tsx
//
// R0 — 읽은 같은 기사의 **발췌문** 안내 연습. 진입은 그 기사를 연 본인 글 화면(/text/[id])의 링크.
// loader(loadArticlePractice)가 본인 글 · 현재 판본 · 계정 · 검수 후보를 확인하고, 실패 사유마다 그대로 말한다 —
// 다른 기사 · 레벨 풀 · 데모로 대신하지 않는다. 정답은 제출 전 보이지 않는다(조회 함수가 돌려주지 않는다).
// ⚠️ 원문을 읽은 뒤의 연습이다 — 독립 수행 · 새 자료 전이 · 학습 효과의 근거가 아니다.

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

import { ArticlePracticeBridge } from '@/components/practice/ArticlePracticeBridge'
import { Screen } from '@/components/ui/ios'
import { loadArticlePractice } from '@/lib/learner/article-practice-actions'
import { ARTICLE_PRACTICE_REASON } from '@/lib/learner/article-practice-copy'
import { createReadingGoalRepository } from '@/lib/learner/reading-goal-repository.server'
import type { ReadingGoalLoad } from '@/lib/learner/reading-goals/types'
import { loadReadingGoalsAction } from '@/app/(main)/library/scripts/actions'

export const metadata = {
  title: '글 발췌문 연습',
  description: '읽은 글의 발췌문으로 물음에 맞는 선택지를 고르는 안내 연습',
}

export const dynamic = 'force-dynamic'

export default async function ArticlePracticePage({ params }: { params: { articleId: string } }) {
  const res = await loadArticlePractice(params.articleId)
  // Core 1 — 연습을 열 수 있을 때만 이 계정의 저장 목표를 읽는다. 실패는 「목표 없음」 이 아니고, 목표 없이 하는 연습을 막지 않는다
  const goals: ReadingGoalLoad | undefined = res.ok
    ? await createReadingGoalRepository()
        .load(res.ownerId)
        .catch((): ReadingGoalLoad => ({ state: 'unavailable' }))
    : undefined
  return (
    <Screen width="compact" background="bg2" padX="md">
      <div className="flex flex-col gap-4 py-6 md:py-8">
        <header className="flex flex-col gap-1">
          <Link
            href={res.ok ? `/text/${res.textId}` : '/library/scripts'}
            className="inline-flex min-h-[44px] w-fit min-w-[44px] items-center gap-1 font-display text-[12px] font-[700] text-[var(--t2)] no-underline transition-colors duration-[var(--dur-normal)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            <ArrowLeft size={13} strokeWidth={2} aria-hidden />
            {res.ok ? '읽던 글로' : '글 목록으로'}
          </Link>
          <h1 className="break-keep font-display text-[20px] font-[800] text-[var(--t1)]">글 발췌문 연습</h1>
          <p className="break-keep font-body text-[12.5px] leading-relaxed text-[var(--t2)]">
            읽은 글의 <strong className="font-[700]">발췌문</strong>에서 물음에 맞는 선택지를 골라 봐요. 글 전체를 평가하는 시험이 아니라 읽은 뒤의 안내 연습이에요.
          </p>
        </header>
        {res.ok ? (
          <ArticlePracticeBridge articleId={params.articleId} textId={res.textId} ownerId={res.ownerId} items={res.items} vocab={res.vocab} readingText={res.readingText} goals={goals} reloadGoals={loadReadingGoalsAction} presentations={res.presentations} />
        ) : (
          <p
            role="status"
            data-testid="article-practice-reason"
            data-reason={res.reason}
            className="break-keep rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 font-body text-[13.5px] leading-relaxed text-[var(--t1)]"
          >
            {ARTICLE_PRACTICE_REASON[res.reason]}
          </p>
        )}
        {/* 관문을 통과한 뒤 후보 조회만 실패했으면 서버가 확인한 그 본인 글로 — 그 밖의 실패는 위 글 목록만(T-0206) */}
        {!res.ok && res.returnTextId ? (
          <Link
            href={`/text/${res.returnTextId}`}
            data-testid="article-practice-return"
            className="inline-flex min-h-[44px] w-fit items-center gap-1 self-start rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] no-underline transition-colors duration-[var(--dur-normal)] hover:border-[var(--p)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            <ArrowLeft size={13} strokeWidth={2} aria-hidden />
            읽던 글로 돌아가기
          </Link>
        ) : null}
      </div>
    </Screen>
  )
}
