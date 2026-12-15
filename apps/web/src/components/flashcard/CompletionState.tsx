// apps/web/src/components/flashcard/CompletionState.tsx

'use client'

import { completionArt, completionHeadline } from '@/lib/flashcard/completion-headline'
import { Clock, RefreshCw } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { NEXT_READING_CHOICE } from '@/lib/learner/next-reading-choice'
import { sanitizeInternalPath } from '@/lib/layout/session-return'

import { DifficultWordRecall } from '@/components/flashcard/DifficultWordRecall'
import { NextActionCard } from '@/components/recommend/NextActionCard'
import type { ContentRef } from '@/lib/content/content-ref'
import type { RecommendedAction } from '@/lib/recommend/types'
import { useRecordGameScore } from '@/lib/scores/record-score'
import { compareToPrevious, usePreviousAccuracy } from '@/lib/scores/previous-score'
import type { SessionStats } from '@/types/flashcard'
import type { NextReviewSummary } from '@/lib/flashcard/next-review-summary'

export type FlashcardSaveState =
  | { phase: 'checking'; total: number; acked: number }
  | { phase: 'acknowledged'; total: number; acked: number }
  | { phase: 'identity-unavailable'; total: number; acked: number }
  | { phase: 'unconfirmed'; total: number; acked: number; remaining: number; skipped: number; retrying: boolean; captureIncomplete: boolean }

interface CompletionStateProps {
  stats: SessionStats
  /** 세션 종료 시 복귀 경로 — 페이지가 ?from/스코프로 계산 (스코프 진입 시 단어 id 오용 방지). */
  backHref: string
  onRestart: () => void
  /** 무엇으로 학습했나 — scores 콘텐츠 귀속(없으면 자료 미상으로 남는다). */
  content?: ContentRef
  /** §17.3 추천 축 (3곳 중 1곳: 세션 종료 직후) — 부모가 주입 */
  recommendation?: RecommendedAction
  /** 학습 활동 완료와 별개인, 이번 평가 키의 명시적 서버 ACK. */
  saveState?: FlashcardSaveState | null
  onRetrySave?: () => void
  /**
   * 이 세션의 주인(서버가 단어를 읽은 사람 · 로그인 없음 = null). 주면 scores 적재의 expectedUserId 가 되어 저장 시점의
   * 계정이 다르면(다른 탭 로그인) 적재하지 않는다 — SpellForgeCompletion · PairFlip · 아케이드 레코더와 같은 규칙. 권한 증명이 아니다.
   */
  viewerId?: string | null
  /** 이번 평가로 FSRS 가 계산한 다음 복습 시점 묶음 — 없으면 그리지 않는다. */
  nextReviews?: NextReviewSummary
  /** 이 세션을 마친 뒤의 연속 학습일(서버가 최근 28일 활동으로 계산 · 오늘 활동이 없었으면 +1). 모르면 null — 숫자를 지어내지 않는다. */
  streakAfter?: number | null
}

export function CompletionState({
  stats,
  backHref,
  onRestart,
  content,
  recommendation,
  saveState,
  onRetrySave,
  viewerId,
  nextReviews,
  streakAfter = null,
}: CompletionStateProps) {
  const totalMinutes = Math.round(stats.durationSeconds / 60)

  // T-0454 — 학습 섹션(방금 누른 평가 단추 포함)이 통째로 이 화면으로 바뀌면 초점이 body 로 떨어진다.
  //   처음 그려질 때 한 번만 제목으로 옮긴다 — 이후 다시 그리기에서는 학습자가 옮긴 초점을 빼앗지 않는다.
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    headingRef.current?.focus()
  }, [])
  const safeBackHref = sanitizeInternalPath(backHref)

  // 이번 세션에 「몰라요 · 어려워요」로 자기평가한 카드 수(again + hard). 확정된 복습 일정이 아니다 —
  // SessionStats 에는 다음 복습 시각이 없으므로 「내일 오전」 같은 일정을 약속하지 않는다(T-0260).
  const hardOrAgainCount = stats.ratingCounts.again + stats.ratingCounts.hard

  // 게임 세션 점수 적재 (scores) — 완료 화면 1회. learning_records(단어별)와 별개.
  // 큐 전체 크기(totalCards)와 이번 자기평가 수는 다르다. 재개하면 남은 카드의 통계만 다시 쌓인다.
  const totalRated =
    stats.ratingCounts.again +
    stats.ratingCounts.hard +
    stats.ratingCounts.good +
    stats.ratingCounts.easy
  const correctCount = stats.ratingCounts.good + stats.ratingCounts.easy
  useRecordGameScore({
    module: 'flashcard',
    score: correctCount,
    totalQuestions: totalRated,
    correctCount,
    accuracy: totalRated > 0 ? Math.round((correctCount / totalRated) * 100) : 0,
    durationSeconds: stats.durationSeconds,
    content,
    metadata: {
      ratingCounts: stats.ratingCounts,
      honestyScore: stats.honestyScore,
      difficultCount: stats.difficultWords.length,
    },
    ...(viewerId !== undefined ? { expectedUserId: viewerId } : {}),
  })
  const [openedAt] = useState(() => new Date())
  const previousAccuracy = usePreviousAccuracy('flashcard', openedAt)
  const comparison = totalRated > 0 ? compareToPrevious(Math.round((correctCount / totalRated) * 100), previousAccuracy) : null

  return (
    <section className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-[600px] text-center">
        {/* 같은 학생이 복습을 마치고 카드를 안는 장면(홈·단어장·성장 원화와 같은 인물, 2026-12-15) — 장식이라 alt="" */}
        <Image
          src={completionArt(stats.ratingCounts)}
          alt=""
          width={480}
          height={480}
          priority
          className="mx-auto mb-6 h-[168px] w-[168px] select-none rounded-full object-cover [mask-image:radial-gradient(circle,black_62%,transparent_72%)] motion-safe:animate-[celebrate_1s_var(--ease-spring)]"
        />

        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mb-2 rounded-[var(--r-md)] font-editorial text-[32px] font-[800] text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
        >
          {completionHeadline(stats.ratingCounts)}
        </h1>
        <p className="mb-8 font-editorial text-[17px] text-[var(--t2)] [word-break:keep-all]">
          {totalRated}개의 단어와 함께한 {totalMinutes}분의 깊은 시간
        </p>
        {/* 연속 학습일 — 저장이 실패한 세션에는 말하지 않는다(오늘이 기록됐는지 모른다). */}
        {streakAfter != null && streakAfter > 0 && saveState?.phase !== 'unconfirmed' && saveState?.phase !== 'identity-unavailable' && (
          <p
            data-completion-streak
            className="-mt-5 mb-8 inline-flex items-center gap-2 rounded-[var(--r-full)] bg-[var(--tint-lavender)] px-4 py-2 font-display text-[14px] font-[700] text-[var(--t1)] motion-safe:animate-[celebrate_1s_var(--ease-spring)_0.25s_both]"
          >
            <span className="font-editorial text-[22px] leading-none text-[var(--p)]">{streakAfter}</span>
            일째 이어 가는 중
          </p>
        )}

        {/* 통계 3-카드 */}
        <div className="mb-8 grid grid-cols-3 gap-3">
          <CompletionStat value={totalRated} label="학습한 단어" order={0} />
          <CompletionStat value={`${totalMinutes}m`} label="학습 시간" order={1} />
          <CompletionStat value={hardOrAgainCount} label="몰라요·어려워요" order={2} />
        </div>
        {/* 지난번 대비 — 직전 플래시카드 세션 정확도(실측). 첫 세션 · 비로그인에는 숨긴다. */}
        {comparison && (
          <p
            data-completion-vs-previous={comparison.tone}
            className="-mt-4 mb-8 break-keep font-body text-[14px] text-[var(--t2)]"
          >
            지난번 {comparison.previous}% → 이번{' '}
            <strong className="font-[700] text-[var(--t1)]">{comparison.current}%</strong>
            {comparison.tone === 'up' && <span className="ml-1.5 font-[700] text-[var(--success)]">+{comparison.delta}</span>}
            {comparison.tone === 'down' && <span className="ml-1.5 text-[var(--t2)]">({comparison.delta}) · 어려운 카드를 솔직히 고른 만큼 다음 복습이 정확해져요</span>}
            {comparison.tone === 'same' && <span className="ml-1.5">· 그대로 유지</span>}
          </p>
        )}

        {/* 어려웠던 단어 */}
        {stats.difficultWords.length > 0 && (
          <div className="mb-8">
            <SectionTitle>어려웠던 단어</SectionTitle>
            <DifficultWordRecall
              stats={stats}
              lookupHref={(word) =>
                `/wordvault/browse?q=${encodeURIComponent(word.text)}${safeBackHref ? `&from=${encodeURIComponent(safeBackHref)}` : ''}`
              }
            />
          </div>
        )}

        {/* 이번 자기평가 — 일정이 아니라 평가 결과 */}
        <div className="mb-8 text-left">
          <SectionTitle>이번 자기평가</SectionTitle>
          <div className="rounded-[var(--r-lg)] border border-[color-mix(in_srgb,var(--p)_20%,transparent)] bg-gradient-to-br from-[var(--p-light)] to-[var(--bg2)] p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--p)] text-[var(--on-p)]">
                <Clock size={20} strokeWidth={2} aria-hidden="true" />
              </span>
              <p className="font-editorial text-[16px] leading-relaxed text-[var(--t1)] [word-break:keep-all]">
                {hardOrAgainCount > 0 ? (
                  <>
                    이번에{' '}
                    <strong className="font-display font-[700] not-italic text-[var(--p)]">{hardOrAgainCount}개</strong>
                    를 「몰라요」·「어려워요」로 평가했어요.
                  </>
                ) : (
                  <>이번에는 「몰라요」·「어려워요」로 평가한 카드가 없어요.</>
                )}
              </p>
            </div>
          </div>
        </div>

        {nextReviews && nextReviews.total > 0 && (
          <div className="mb-8 text-left" data-testid="flashcard-next-reviews">
            <SectionTitle>다음 복습</SectionTitle>
            <p className="mb-3 break-keep font-body text-[14px] leading-relaxed text-[var(--t2)]">
              {nextReviews.total}개 중{' '}
              <strong className="text-[var(--t1)]">{nextReviews.strengthened}개</strong>는 이번 평가로 기억이 더 오래 가게 됐어요.
              {saveState?.phase === 'acknowledged' ? '' : ' 저장이 확인되면 아래 시점에 다시 만나요.'}
            </p>
            <ul className="flex flex-col gap-2">
              {nextReviews.buckets.map((b) => (
                <li key={b.id} data-bucket={b.id} className="flex gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3">
                  <span className="w-[84px] flex-shrink-0 font-display text-[13px] font-[700] text-[var(--t1)]">
                    {b.label} <span className="tabular-nums text-[var(--t2)]">{b.words.length}</span>
                  </span>
                  <span className="break-keep font-body text-[13px] text-[var(--t2)]">{b.words.slice(0, 12).join(' · ')}{b.words.length > 12 ? ` 외 ${b.words.length - 12}개` : ''}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {saveState && <CompletionSaveStatus state={saveState} onRetry={onRetrySave} />}

        {/* §17.3 추천 축 (3곳 중 1곳: 세션 종료 직후) */}
        {recommendation && (
          <div className="mb-8 text-left">
            <NextActionCard
              recommendation={recommendation}
              prelude="오늘의 학습이 끝났어요. 다음으로 무엇을 해볼까요?"
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-center gap-3">
          <button
            onClick={onRestart}
            className="inline-flex items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-6 py-3 font-display text-[14px] font-[700] text-[var(--t1)] transition-all duration-[var(--dur-normal)] hover:border-[var(--p)] hover:text-[var(--p)]"
          >
            <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
            <span>다시 학습</span>
          </button>
          {/* 추천 카드가 있으면 그것이 유일한 1차 행동 — 돌아가기는 보조 무게로 내린다(구성 위계). */}
          <Link
            href={backHref}
            data-emphasis={recommendation ? 'secondary' : 'primary'}
            className={
              recommendation
                ? 'inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-6 py-3 font-display text-[14px] font-[700] text-[var(--t1)] no-underline transition-all duration-[var(--dur-normal)] hover:border-[var(--p)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'
                : 'inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] px-6 py-3 font-display text-[14px] font-[700] text-[var(--on-p)] no-underline shadow-[0_4px_12px_color-mix(in_srgb,var(--p)_25%,transparent)] transition-all duration-[var(--dur-normal)] hover:-translate-y-0.5 hover:shadow-[0_8px_20px_color-mix(in_srgb,var(--p)_35%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2'
            }
            style={recommendation ? undefined : { background: 'linear-gradient(135deg, var(--p) 0%, var(--p-dark) 100%)' }}
          >
            <span>Workspace 돌아가기</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {/* R0 — 복습 뒤 다음에 읽을 글을 스스로 고르는 보조 선택(기사 연습 완료와 같은 서가 · 같은 문구). 추천 카드와 별개 · 처방이 아니다. */}
        <div className="mt-3 flex justify-center">
          <Link
            href={NEXT_READING_CHOICE.href}
            data-testid="flashcard-done-next-reading"
            className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] px-4 font-display text-[13px] font-[700] text-[var(--t2)] no-underline transition-colors hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            {NEXT_READING_CHOICE.label}
          </Link>
        </div>
      </div>
    </section>
  )
}

function CompletionSaveStatus({ state, onRetry }: { state: FlashcardSaveState; onRetry?: () => void }) {
  const statusRef = useRef<HTMLParagraphElement>(null)
  const retryHadFocus = useRef(false)
  const canRetry = state.phase === 'unconfirmed' && state.remaining > 0 && !!onRetry
  useEffect(() => {
    if (!canRetry && retryHadFocus.current) {
      retryHadFocus.current = false
      statusRef.current?.focus()
    }
  }, [canRetry])
  const message = state.phase === 'checking'
    ? `평가 ${state.total}개의 저장을 확인하고 있어요.`
    : state.phase === 'acknowledged'
      ? `평가 ${state.total}개가 모두 저장됐어요. 방금 평가한 간격에 맞춰 다시 만나게 돼요.`
      : state.phase === 'identity-unavailable'
        ? '이번 평가의 계정을 확인할 수 없어 이 화면에서는 저장을 확인하지 못했어요. 확인되지 않은 평가를 저장 완료로 세지 않았어요.'
        : state.total === 0
          ? '이번 학습에는 저장을 확인할 평가가 없어요.'
          : `평가 ${state.total}개 중 ${state.acked}개의 저장을 확인했어요. 나머지는 저장됐는지 확인하지 못했어요.${state.skipped > 0 ? ` 그중 ${state.skipped}개는 단어장에 없는 단어라 복습 일정에 저장되지 않았어요(연습으로만 남아요).` : ''}${state.captureIncomplete ? ' 대기열에 담겼는지 확인하지 못한 평가도 있어요. 새 평가로 다시 만들지 않았어요.' : ''}`
  return (
    <div className="mb-8 flex flex-col items-center gap-3" data-testid="flashcard-save-status" data-phase={state.phase}>
      <p ref={statusRef} role="status" tabIndex={-1} className="break-keep rounded-[var(--r-md)] font-body text-[13px] leading-relaxed text-[var(--t2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">{message}</p>
      {canRetry && state.phase === 'unconfirmed' && (
        <button type="button" aria-disabled={state.retrying || undefined} onFocus={() => { retryHadFocus.current = true }} onBlur={() => { retryHadFocus.current = false }} onClick={() => { if (!state.retrying) onRetry?.() }} className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 font-display text-[13px] text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] aria-disabled:cursor-wait">
          {state.retrying ? '보내는 중…' : `남은 평가 ${state.remaining}개 다시 보내기`}
        </button>
      )}
    </div>
  )
}

function CompletionStat({ value, label, order = 0 }: { value: string | number; label: string; order?: number }) {
  // 완료 순간을 한 장씩 차례로 드러낸다(2026-12-15 독립 채점 감성 6.3 — 「보상 순간이 정적」). 줄인 모션은 페이드만
  return (
    <div
      data-completion-stat
      style={{ animationDelay: `${300 + order * 140}ms` }}
      className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 motion-safe:animate-[vf-rise_var(--dur-slow,480ms)_var(--ease-spring)_both] motion-reduce:animate-[vf-fade_240ms_ease-out_both]"
    >
      <p className="mb-1.5 font-display text-[32px] font-[800] tabular-nums leading-none text-[var(--t1)]">
        {value}
      </p>
      <p className="font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
        {label}
      </p>
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-3 flex items-center gap-2 text-left font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
      <span>{children}</span>
      <span className="h-px flex-1 bg-[var(--bd)]" aria-hidden="true" />
    </h3>
  )
}
