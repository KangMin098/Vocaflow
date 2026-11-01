// apps/web/src/components/flashcard/CompletionState.tsx

'use client'

import { Clock, RefreshCw } from 'lucide-react'
import Link from 'next/link'

import { NEXT_READING_CHOICE } from '@/lib/learner/next-reading-choice'
import { sanitizeInternalPath } from '@/lib/layout/session-return'

import { NextActionCard } from '@/components/recommend/NextActionCard'
import type { ContentRef } from '@/lib/content/content-ref'
import type { RecommendedAction } from '@/lib/recommend/types'
import { useRecordGameScore } from '@/lib/scores/record-score'
import type { SessionStats } from '@/types/flashcard'

interface CompletionStateProps {
  stats: SessionStats
  /** 세션 종료 시 복귀 경로 — 페이지가 ?from/스코프로 계산 (스코프 진입 시 단어 id 오용 방지). */
  backHref: string
  onRestart: () => void
  /** 무엇으로 학습했나 — scores 콘텐츠 귀속(없으면 자료 미상으로 남는다). */
  content?: ContentRef
  /** §17.3 추천 축 (3곳 중 1곳: 세션 종료 직후) — 부모가 주입 */
  recommendation?: RecommendedAction
}

export function CompletionState({
  stats,
  backHref,
  onRestart,
  content,
  recommendation,
}: CompletionStateProps) {
  const totalMinutes = Math.round(stats.durationSeconds / 60)
  const safeBackHref = sanitizeInternalPath(backHref)

  // 이번 세션에 「몰라요 · 어려워요」로 자기평가한 카드 수(again + hard). 확정된 복습 일정이 아니다 —
  // SessionStats 에는 다음 복습 시각이 없으므로 「내일 오전」 같은 일정을 약속하지 않는다(T-0260).
  const hardOrAgainCount = stats.ratingCounts.again + stats.ratingCounts.hard

  // 게임 세션 점수 적재 (scores) — 완료 화면 1회. learning_records(단어별)와 별개.
  const totalRated =
    stats.ratingCounts.again +
    stats.ratingCounts.hard +
    stats.ratingCounts.good +
    stats.ratingCounts.easy
  const correctCount = stats.ratingCounts.good + stats.ratingCounts.easy
  useRecordGameScore({
    module: 'flashcard',
    score: correctCount,
    totalQuestions: stats.totalCards,
    correctCount,
    accuracy: totalRated > 0 ? Math.round((correctCount / totalRated) * 100) : 0,
    durationSeconds: stats.durationSeconds,
    content,
    metadata: {
      ratingCounts: stats.ratingCounts,
      honestyScore: stats.honestyScore,
      difficultCount: stats.difficultWords.length,
    },
  })

  return (
    <section className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-[600px] text-center">
        <span
          className="mb-6 inline-block animate-[celebrate_1s_var(--ease-spring)] text-[72px]"
          aria-hidden="true"
        >
          ✨
        </span>

        <h1 className="mb-2 font-editorial text-[32px] font-[800] text-[var(--t1)]">
          오늘의 학습이 완료됐어요
        </h1>
        <p className="mb-8 font-editorial text-[17px] text-[var(--t2)] [word-break:keep-all]">
          {stats.totalCards}개의 단어와 함께한 {totalMinutes}분의 깊은 시간
        </p>

        {/* 통계 3-카드 */}
        <div className="mb-8 grid grid-cols-3 gap-3">
          <CompletionStat value={stats.totalCards} label="학습한 단어" />
          <CompletionStat value={`${totalMinutes}m`} label="학습 시간" />
          <CompletionStat value={hardOrAgainCount} label="몰라요·어려워요" />
        </div>

        {/* 어려웠던 단어 */}
        {stats.difficultWords.length > 0 && (
          <div className="mb-8">
            <SectionTitle>어려웠던 단어</SectionTitle>
            <div className="flex flex-col gap-2">
              {stats.difficultWords.map((dw) => (
                <Link
                  key={dw.word.id}
                  // ⚠️ `/flashcard?word=<id>` 로 보내고 있었는데 **`/flashcard` 는
                  //    searchParams 를 한 줄도 읽지 않는다**(실측 2026-08-30). 어려웠던
                  //    단어를 눌러도 그냥 허브가 열렸다 — 링크가 장식이었다.
                  //    실제로 그 낱말을 보여 줄 수 있는 곳으로 보낸다(`?q=` 는
                  //    `lib/wordvault/list-params` 가 읽는다).
                  href={`/wordvault/browse?q=${encodeURIComponent(dw.word.text)}${safeBackHref ? `&from=${encodeURIComponent(safeBackHref)}` : ''}`}
                  className="flex items-center gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3 text-left no-underline transition-all duration-[var(--dur-normal)] hover:translate-x-0.5 hover:border-[var(--p)] hover:shadow-[var(--sh-sm)]"
                >
                  <span // 「어려웠던 단어」의 시도 횟수다 — **오류가 아니라 주의**다.
                    // 오류색(빨강)으로 세면 완료 화면이 성과를 비난하는 자리가 된다
                    // (CLAUDE.md 절대금지 「정답률 빨간 글씨 압박」 · DESIGN_SYSTEM §🎯 D6).
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[var(--warning-light)] font-display text-[11px] font-[800] text-[var(--warning-ink)]">
                    {dw.attemptCount}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-english text-[16px] font-[600] text-[var(--t1)]">
                      {dw.word.text}
                    </span>
                    <span className="block font-body text-[12px] text-[var(--t2)]">
                      {dw.word.meaning}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-[var(--t2)]">
                    →
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 이번 자기평가 — 일정이 아니라 평가 결과 */}
        <div className="mb-8 text-left">
          <SectionTitle>이번 자기평가</SectionTitle>
          <div className="rounded-[var(--r-lg)] border border-[rgba(59,130,246,0.2)] bg-gradient-to-br from-[var(--p-light)] to-[var(--bg2)] p-5">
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
                    <br />
                    다음 복습 시점은 평가에 따라 정해져요.
                  </>
                ) : (
                  <>이번에는 「몰라요」·「어려워요」로 평가한 카드가 없어요.</>
                )}
              </p>
            </div>
          </div>
        </div>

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
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded-[var(--r-md)] px-6 py-3 font-display text-[14px] font-[700] text-[var(--on-p)] no-underline shadow-[0_4px_12px_rgba(59,130,246,0.25)] transition-all duration-[var(--dur-normal)] hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(59,130,246,0.35)]"
            style={{
              background: 'linear-gradient(135deg, var(--p) 0%, var(--p-dark) 100%)',
            }}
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

function CompletionStat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5">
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
