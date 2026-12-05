// apps/web/src/app/(main)/library/books/[bookId]/UserPreviewClient.tsx
// LCP v2.0 Phase 11 — user-preview 모드 + enroll CTA

'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, BookPlus, Loader2, AlertCircle, RotateCcw } from 'lucide-react';
import type { ChapterContent, ChapterListItem } from '@/lib/library/reader-queries';
import type { BookComposerSet } from '@/lib/library/books/queries';
import { createClient } from '@/lib/supabase/client';
import { enrollBook } from '@/lib/library/enroll';
import { currentReturnPath } from '@/lib/auth/account-gate';
import { AccountGateNotice } from '@/components/auth/AccountGateNotice';
import { BookPreviewDialog } from '@/components/library/books/BookPreviewDialog';
import { BookContentReader } from '@/components/library/reader/BookContentReader';
import { BookCast } from '@/components/library/books/BookCast';
import {
  BookDetailClient,
  type ChapterSet,
} from '@/components/library/books/BookDetailClient';
import { BookSupportVocabPanel } from '@/components/library/books/BookSupportVocabPanel';
import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard';
import { formatReadingTime } from '@/lib/library/reading-time'

interface Props {
  bookId: string;
  title: string;
  author: string | null;
  sourceUrl?: string | null;
  license?: string | null;
  cefrLevel: string | null;
  /** CLAUDE.md v06.29 4축 — detail 화면 노출 */
  cefrBand: string | null;
  bookVLevel: number | null;
  vLevelCentroid: string | null;
  /** 낱말 95%를 아는 칸 — 학습자에게 보이는 난이도 표시(book_v_level 은 관리자 전용) */
  readableFromV?: number | null;
  cefrjLevel: string | null;
  cefrjConfidence: string | null;
  fleschKincaidGrade: string | null;
  fleschReadingEase: string | null;
  lemmaCoveragePct: number | null;
  totalWordCount: number;
  readingMinutes: number;
  chapters: ChapterListItem[];
  /** 서버가 미리 읽은 1장 본문 — 초기 HTML 에 들어가야 검색엔진이 본문을 본다. */
  initialContent: ChapterContent | null;
  /** v06.31 — 챕터 단어장 grid (도서 컨텍스트 안에서만 노출) */
  chapterSets: ChapterSet[];
  /** v06.35 — 이 책으로 만든 컴포저 단어장 (해금·재등장 등). Tier 2 자리를 채운다 */
  composerSets?: BookComposerSet[];
  subscribedIds: string[];
  /** 서버가 가려낸 챕터 세트 담기 부분 성공(구독 행은 있는데 단어 미적재) — BookDetailClient 가 「다시 담기」로 보인다 */
  importPendingIds?: string[];
  isLoggedIn: boolean;
  readingSceneOptIn?: boolean;
  /**
   * T-0408 — 서버가 이 계정의 학습 기록(이어 읽기 위치)을 읽지 못했다. 미등록이 아니다.
   * 이때 등록 CTA 를 숨긴다 — 멱등 enroll 이 1장으로 보내 이어 읽기 위치를 잃게 하지 않는다. 다시 확인은 사용자가 눌러야만(자동 재시도 없음).
   */
  resumeUnavailable?: boolean;
  /** 확인된 기존 학습 대상 — 명시적 도서 개요에서 재등록 대신 이어 읽기. */
  resumeTextId?: string | null;
  /** 서버가 이어 읽기 대상을 조회한 계정. 비교에만 쓰고 화면에는 싣지 않는다. */
  resumeOwnerId?: string | null;
}

export function UserPreviewClient({
  bookId,
  title,
  author,
  sourceUrl,
  license,
  cefrLevel,
  cefrBand,
  readableFromV,
  cefrjLevel,
  cefrjConfidence,
  fleschKincaidGrade,
  fleschReadingEase,
  lemmaCoveragePct,
  totalWordCount,
  readingMinutes,
  chapters,
  initialContent,
  chapterSets,
  composerSets = [],
  subscribedIds,
  importPendingIds = [],
  isLoggedIn,
  readingSceneOptIn = false,
  resumeUnavailable = false,
  resumeTextId = null,
  resumeOwnerId = null,
}: Props) {
  const router = useRouter();
  const [rechecking, startRecheck] = useTransition();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // J02 — 비로그인은 이동 대신 그 자리에서 「무엇이 저장되는지」를 보여 준다. 복귀 주소는 지금 위치(장·앵커 포함).
  const [gateReturnTo, setGateReturnTo] = useState<string | null>(null);
  const enrollRef = useRef<HTMLButtonElement>(null);

  async function handleEnroll() {
    if (!isLoggedIn) {
      setGateReturnTo(currentReturnPath(typeof window === 'undefined' ? null : window.location, `/library/books/${bookId}`));
      return;
    }
    setEnrolling(true);
    setError(null);
    try {
      const client = createClient();
      const textIds = await enrollBook(client, bookId);
      const firstTextId = textIds[0];
      router.push(firstTextId ? `/text/${firstTextId}` : '/');
    } catch (e) {
      // T-0471 — 원문 오류(RPC · DB 문구)는 학습자에게 보이지 않는다 — 콘솔에만 남기고 화면은 고정 문구 + 같은 단추로 다시 시도.
      console.error('[enroll] 내 학습에 추가 실패', e);
      setError('내 학습에 추가하지 못했어요 — 다시 눌러 주세요.');
      setEnrolling(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <Link
          href="/library/books"
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--r-sm)] px-3 font-display text-[12px] font-[600] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          <ArrowLeft size={14} aria-hidden />
          도서로
        </Link>
        {formatReadingTime(readingMinutes) !== null && (
          <span className="font-mono text-[11px] text-[var(--t2)]">
            예상 학습 시간 {formatReadingTime(readingMinutes)}
          </span>
        )}
      </div>

      <DifficultyCard
        cefrBand={cefrBand}
        cefrLevel={cefrLevel}
        readableFromV={readableFromV}
        cefrjLevel={cefrjLevel}
        cefrjConfidence={cefrjConfidence}
        fleschKincaidGrade={fleschKincaidGrade}
        fleschReadingEase={fleschReadingEase}
        lemmaCoveragePct={lemmaCoveragePct}
      />

      <button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex min-h-11 w-fit items-center rounded-full border border-[var(--bd)] px-5 text-sm font-semibold text-[var(--p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">본문 미리보기</button>
      {previewOpen && <BookPreviewDialog bookId={bookId} title={title} author={author} cefrLevel={cefrLevel} wordCount={totalWordCount} onClose={() => setPreviewOpen(false)} />}
      <BookCast bookId={bookId} />

      {/* v06.31 — 챕터 단어장 grid (도서 컨텍스트 안 · 도서 매핑 원칙) */}
      {chapterSets.length > 0 && (
        <BookDetailClient
          bookId={bookId}
          bookVLevel={null}
          readableFromV={readableFromV}
          chapterSets={chapterSets}
          composerSets={composerSets}
          subscribedIds={subscribedIds}
          importPendingIds={importPendingIds}
          isLoggedIn={isLoggedIn}
        />
      )}

      {/* ADR 0004 D5 — 이 책의 고유 어휘(항해어 등). 챕터 단어장 아래, 본문 위.
          외울 목록(위)과 읽기 참고 목록(여기)을 나란히 두되 접어서 자극을 줄인다. */}
      <BookSupportVocabPanel bookId={bookId} />

      <BookContentReader
        readingSceneOptIn={readingSceneOptIn}
        libraryBookId={bookId}
        bookTitle={title}
        bookAuthor={author}
        sourceUrl={sourceUrl}
        license={license}
        cefrLevel={cefrLevel}
        totalWordCount={totalWordCount}
        chapters={chapters}
        initialContent={initialContent}
        isLoggedIn={isLoggedIn}
        mode="user-preview"
        footerSlot={
          resumeUnavailable ? (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3" data-testid="resume-unavailable">
              <span className="inline-flex items-center gap-2 break-keep font-body text-[12px] text-[var(--t1)]">
                <AlertCircle size={12} aria-hidden /> 학습 기록을 확인하지 못했어요. 이미 읽던 책이면 이어 읽기 위치를 다시 확인해 주세요.
              </span>
              <button
                type="button"
                onClick={() => startRecheck(() => router.refresh())}
                disabled={rechecking}
                aria-busy={rechecking || undefined}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-5 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw size={14} aria-hidden />
                {rechecking ? '확인하는 중…' : '다시 확인'}
              </button>
            </div>
          ) : isLoggedIn && resumeTextId ? (
            <ResumeReadingAction ownerId={resumeOwnerId} textId={resumeTextId} rechecking={rechecking} onRecheck={() => startRecheck(() => router.refresh())} />
          ) : gateReturnTo !== null ? (
            <AccountGateNotice
              action="enroll_book"
              returnTo={gateReturnTo}
              onDismiss={() => {
                setGateReturnTo(null);
                requestAnimationFrame(() => enrollRef.current?.focus());
              }}
            />
          ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {error ? (
              <span role="alert" className="inline-flex items-center gap-2 break-keep font-body text-[12px] text-[var(--learn-error)]">
                <AlertCircle size={12} aria-hidden /> {error}
              </span>
            ) : (
              <span className="font-body text-[12px] text-[var(--t2)]">
                내 학습에 추가하면 모든 장을 chapter 단위로 학습할 수 있어요.
              </span>
            )}
            <button
              type="button"
              ref={enrollRef}
              onClick={handleEnroll}
              disabled={enrolling}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] bg-[var(--p)] px-5 font-display text-[13px] font-[700] text-[var(--on-p)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enrolling ? (
                <Loader2 size={14} className="animate-spin" aria-hidden />
              ) : (
                <BookPlus size={14} aria-hidden />
              )}
              {enrolling ? '추가 중…' : isLoggedIn ? '내 학습에 추가' : '로그인하고 내 학습에 추가'}
            </button>
          </div>
          )
        }
      />
    </>
  );
}

// ─────────────────────────────────────────────
// 확인된 이어 읽기 대상에만 계정 경계를 둔다 — 미등록 · 익명 CTA는 기존 경로 유지.
// ─────────────────────────────────────────────
function ResumeReadingAction({ ownerId, textId, rechecking, onRecheck }: {
  ownerId: string | null;
  textId: string;
  rechecking: boolean;
  onRecheck: () => void;
}) {
  const { status } = useStoryAuthGuard(ownerId);
  if (!ownerId || status !== 'same') {
    return (
      <div role="status" className="flex flex-wrap items-center justify-between gap-3">
        <span className="break-keep font-body text-[12px] text-[var(--t1)]">
          {status === 'changed' ? '로그인 상태가 바뀌었어요. 이어 읽기 위치를 다시 확인해 주세요.' : '로그인한 계정을 확인하고 있어요.'}
        </span>
        <button
          type="button"
          onClick={onRecheck}
          disabled={rechecking}
          aria-busy={rechecking || undefined}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-5 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RotateCcw size={14} aria-hidden />
          {rechecking ? '확인하는 중…' : '다시 확인'}
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="font-body text-[12px] text-[var(--t2)]">이 책의 학습을 계속할 수 있어요.</span>
      <Link
        href={`/text/${textId}?mode=read`}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-sm)] bg-[var(--p)] px-5 font-display text-[13px] font-[700] text-[var(--on-p)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
      >
        이어 읽기
      </Link>
    </div>
  );
}

// DifficultyCard — 메인은 cefr_band + V-Level / detail 은 centroid 정밀값 + F-K + coverage + CEFR-J
function DifficultyCard({
  cefrBand,
  cefrLevel,
  readableFromV,
  cefrjLevel,
  cefrjConfidence,
  fleschKincaidGrade,
  fleschReadingEase,
  lemmaCoveragePct,
}: {
  cefrBand: string | null;
  cefrLevel: string | null;
  readableFromV?: number | null;
  cefrjLevel: string | null;
  cefrjConfidence: string | null;
  fleschKincaidGrade: string | null;
  fleschReadingEase: string | null;
  lemmaCoveragePct: number | null;
}) {
  const canonicalCefr = cefrBand ?? cefrLevel;
  const hasAny =
    canonicalCefr ||
    readableFromV != null ||
    cefrjLevel ||
    fleschKincaidGrade;
  if (!hasAny) return null;

  return (
    <section
      aria-label="난이도 지수"
      className="rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] p-4"
    >
      <header className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-[12px] font-[700] uppercase tracking-wider text-[var(--t2)]">
          난이도 지수
        </h2>
        <span
          className="font-mono text-[10px] text-[var(--t2)]"
          title="네 가지 지수가 책의 서로 다른 측면을 잡아냅니다."
        >
          4축
        </span>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label="CEFR (6-band)"
          value={canonicalCefr ?? '—'}
          sub={
            cefrBand && cefrLevel && cefrBand !== cefrLevel
              ? `analyze: ${cefrLevel}`
              : '한국 학습자 어휘 부담'
          }
        />
        <Stat
          label="읽히는 칸"
          value={readableFromV != null ? `V${readableFromV}` : '—'}
          sub={readableFromV != null ? '낱말 95%를 아는 칸' : '읽히는 칸 미측정'}
        />
        <Stat
          label="CEFR-J"
          value={cefrjLevel ?? '—'}
          sub={cefrjConfidence ? `신뢰도 ${cefrjConfidence}` : '12-band'}
        />
        <Stat
          label="F-K Grade"
          value={fleschKincaidGrade ?? '—'}
          sub={fleschReadingEase ? `ease ${fleschReadingEase}` : '통사 복잡도'}
        />
      </div>

      {lemmaCoveragePct != null && (
        <p className="mt-3 font-body text-[11px] text-[var(--t2)]">
          어휘 매칭 {lemmaCoveragePct}% · 외부 표준: CEFR-J Wordlist v1.6 (© Tono Lab, Tokyo University of Foreign Studies)
        </p>
      )}
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-display text-[10px] font-[600] uppercase tracking-wide text-[var(--t2)]">
        {label}
      </span>
      <span className="font-display text-[18px] font-[700] tabular-nums text-[var(--t1)]">
        {value}
      </span>
      {sub && (
        <span className="font-mono text-[10px] text-[var(--t2)]">{sub}</span>
      )}
    </div>
  );
}
