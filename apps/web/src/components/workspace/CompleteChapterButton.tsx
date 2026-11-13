// apps/web/src/components/workspace/CompleteChapterButton.tsx
// Phase 11.10 G3 — chapter 완료 버튼 + 결과 inline 표시
// T-0192 — 저장 중·실패·재시도, 중복 조작 방지, 늦은 응답 무시, 44px 조작

'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type RouterInstance = ReturnType<typeof useRouter>;
import { Check, ArrowRight, Loader2, Library, RotateCcw, ListChecks, Layers } from 'lucide-react'
import { Gwonjeom } from '@/components/ui/press/Gwonjeom';
import {
  completeChapter,
  type CompleteChapterResult,
} from '@/lib/library/complete-chapter';
import {
  createCompletionController,
  type CompletionController,
  type CompletionPhase,
} from '@/lib/library/complete-chapter-controller';

export type ChapterDisplayStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'extracted'
  | 'conquered';

interface CompleteChapterButtonProps {
  textId: string;
  currentStatus: ChapterDisplayStatus;
  completionHref?: '/my/books' | '/text?view=scripts';
  completionLabel?: string;
  /** 기본은 실제 저장 액션 — dev 하네스만 fake 응답을 넣는다 */
  complete?: (textId: string) => Promise<CompleteChapterResult>;
  /** 완료 직후 이어 갈 이 장의 연습 — 이해 확인 퀴즈 · 이 장에서 만난 낱말 복습(없으면 숨김) */
  followUps?: ChapterFollowUps;
}

export interface ChapterFollowUps {
  quizHref?: string;
  reviewHref?: string;
}

// 완료는 학습자의 읽음 표시다 — 실패해도 본문·읽기 위치는 그대로 두고 다시 시도만 안내한다.
const FAILURE_MESSAGE = '완료 표시를 저장하지 못했어요. 읽던 곳은 그대로예요. 다시 시도해 주세요.';

const ACTION_BASE =
  'inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] px-3 font-display text-[12px] font-[600] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

export function CompleteChapterButton({
  textId,
  currentStatus,
  complete = completeChapter,
  completionHref = '/my/books',
  completionLabel = 'BookVault로',
  followUps,
}: CompleteChapterButtonProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [phase, setPhase] = useState<CompletionPhase>({ kind: 'idle' });
  const completeRef = useRef(complete);
  completeRef.current = complete;
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  // 요청 세대 관리(중복 조작 차단 · 장 변경 뒤 옛 응답 폐기)는 컨트롤러가 맡는다.
  const controller = useRef<CompletionController | null>(null);
  if (!controller.current) {
    controller.current = createCompletionController(
      textId,
      (id) => completeRef.current(id),
      (next) => {
        if (!active.current) return;
        setPhase(next);
        if (next.kind === 'done') startTransition(() => router.refresh());
      },
    );
  }

  useEffect(() => {
    controller.current?.setTextId(textId);
  }, [textId]);

  const isAlreadyCompleted = currentStatus === 'completed' || currentStatus === 'conquered';
  const result = phase.kind === 'done' ? phase.result : null;

  if (result?.ok) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <CompletionResult result={result} router={router} completionHref={completionHref} completionLabel={completionLabel} />
        <ChapterFollowUpLinks followUps={followUps} />
      </span>
    );
  }

  // 완료 직후 router.refresh() 가 읽기 화면의 계정 확인(checking)을 거쳐 이 버튼을 다시 마운트하면 phase 가 사라진다
  //   (2026-11-13 실브라우저 실측 — 「완료!」 뒤 ~1.8초에 링크가 꺼졌다). 이미 완료한 장도 이어 갈 연습을 그대로 보인다.
  if (isAlreadyCompleted) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] bg-[var(--learn-known-light)] px-3 font-display text-[12px] font-[700] text-[var(--learn-known-ink)]"
          role="status"
        >
          <Check size={14} aria-hidden />
          완료됨
        </span>
        <ChapterFollowUpLinks followUps={followUps} />
      </span>
    );
  }

  return (
    <ChapterCompleteAction
      phase={phase.kind === 'submitting' ? 'submitting' : phase.kind === 'failed' ? 'failed' : 'idle'}
      onComplete={() => controller.current?.start()}
    />
  );
}

export function ChapterCompleteAction({
  phase,
  onComplete,
}: {
  phase: 'idle' | 'submitting' | 'failed';
  onComplete: () => void;
}) {
  const submitting = phase === 'submitting';
  const failed = phase === 'failed';
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={onComplete}
        aria-disabled={submitting || undefined}
        aria-busy={submitting || undefined}
        data-testid="complete-chapter"
        className={[
          ACTION_BASE,
          'bg-[var(--p)] text-[var(--ti)] hover:bg-[var(--p-hover)] focus-visible:ring-[var(--p)]',
          submitting ? 'cursor-progress opacity-70' : '',
        ].join(' ')}
      >
        {submitting ? (
          <Loader2 size={14} className="animate-spin" aria-hidden />
        ) : failed ? (
          <RotateCcw size={14} aria-hidden />
        ) : (
          <Check size={14} aria-hidden />
        )}
        {submitting ? '저장 중…' : failed ? '다시 시도' : '이 장 완료'}
      </button>
      <span aria-live="polite" className="sr-only">
        {submitting ? '완료 표시를 저장하는 중' : ''}
      </span>
      {failed && (
        <span
          role="alert"
          data-testid="complete-chapter-error"
          className="font-display text-[12px] font-[600] text-[var(--error-ink)] break-keep"
        >
          {FAILURE_MESSAGE}
        </span>
      )}
    </span>
  );
}

const FOLLOW_UP =
  `${ACTION_BASE} border border-[var(--bd)] bg-[var(--bg)] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:ring-[var(--p)]`;

// 다 읽었다는 표시만으로 끝나지 않게 — 방금 읽은 장의 이해 확인과 만난 낱말 복습으로 바로 잇는다.
export function ChapterFollowUpLinks({ followUps }: { followUps?: ChapterFollowUps }) {
  if (!followUps?.quizHref && !followUps?.reviewHref) return null;
  return (
    <span className="inline-flex items-center gap-2" data-testid="chapter-follow-ups">
      {followUps.quizHref && (
        <Link href={followUps.quizHref} className={FOLLOW_UP}>
          <ListChecks size={14} aria-hidden />
          이 장 확인 문제
        </Link>
      )}
      {followUps.reviewHref && (
        <Link href={followUps.reviewHref} className={FOLLOW_UP}>
          <Layers size={14} aria-hidden />
          만난 낱말 복습
        </Link>
      )}
    </span>
  );
}

function CompletionResult({
  result,
  router,
  completionHref,
  completionLabel,
}: {
  result: CompleteChapterResult;
  router: RouterInstance;
  completionHref: '/my/books' | '/text?view=scripts';
  completionLabel: string;
}) {
  // 완료 버튼이 사라지므로 키보드 포커스를 다음 행동으로 옮긴다(body 로 떨어지지 않게).
  const nextAction = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    nextAction.current?.focus();
  }, []);

  if (result.bookCompleted) {
    return (
      <div
        className="inline-flex items-center gap-2 rounded-[var(--r-sm)] bg-gradient-to-r from-[var(--cefr-C1-bg)] to-[var(--learn-known-light)] px-3 py-1"
        role="status"
      >
        <Gwonjeom size={14} className="text-[var(--learn-known-ink)]" aria-hidden />
        <span className="font-display text-[12px] font-[700] text-[var(--learn-known-ink)]">
          책 학습 완료!
        </span>
        <button
          ref={nextAction}
          type="button"
          onClick={() => router.push(completionHref)}
          className={`${ACTION_BASE} bg-[var(--learn-known)] text-[var(--ti)] hover:opacity-90 focus-visible:ring-[var(--learn-known)]`}
        >
          <Library size={14} aria-hidden />
          {completionLabel}
        </button>
      </div>
    );
  }

  if (result.nextChapterTextId) {
    return (
      <div
        className="inline-flex items-center gap-2 rounded-[var(--r-sm)] bg-[var(--learn-known-light)] px-3 py-1"
        role="status"
      >
        <Check size={14} className="text-[var(--learn-known-ink)]" aria-hidden />
        <span className="font-display text-[12px] font-[600] text-[var(--learn-known-ink)]">
          {result.alreadyCompleted ? '이미 완료됨' : '완료!'}
        </span>
        <button
          ref={nextAction}
          type="button"
          onClick={() =>
            router.push(`/text/${result.nextChapterTextId}?mode=read`)
          }
          className={`${ACTION_BASE} bg-[var(--p)] text-[var(--on-p)] hover:bg-[var(--p-hover)] focus-visible:ring-[var(--p)]`}
        >
          다음 장
          <ArrowRight size={14} aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <span
      className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] bg-[var(--learn-known-light)] px-3 font-display text-[12px] font-[700] text-[var(--learn-known-ink)]"
      role="status"
    >
      <Check size={14} aria-hidden />
      완료
    </span>
  );
}
