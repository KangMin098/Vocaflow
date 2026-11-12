// apps/web/src/components/textviewer/TextHubContent.tsx
//
// TextViewer 허브 본문 — Client Component.
// 실 데이터 페치 (useTexts) + 4 Tier IA 마크업 책임.
// 구독 단어장은 따로 읽는다(useSubscribedSets) — 그 조회의 확인 중 · 실패는 「단어장 0개」가 아니고, 도서 · 스크립트 · 교재는 그대로 쓴다.

'use client'

import { BookOpen, FileText, GraduationCap, Layers } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import type { ReactNode } from 'react'

import { ContinueRow } from '@/components/hub/ContinueRow'
import { ModuleHero } from '@/components/hub/ModuleHero'
import { DiscoveryFooter } from '@/components/textviewer/DiscoveryFooter'
import { EmptyState } from '@/components/textviewer/EmptyState'
import { MyLibraryCarousel } from '@/components/textviewer/MyLibraryCarousel'
import { useSubscribedSets } from '@/hooks/useSubscribedSets'
import { WithdrawnSubscriptions } from '@/components/library/vocab/WithdrawnSubscriptions'
import { useTexts } from '@/hooks/useTexts'
import { useUserVLevel } from '@/hooks/useUserVLevel'
import { MATERIAL_LABEL } from '@/lib/learner/plan-activities'
import { MY_LIBRARY_ROOT, MY_LIBRARY_TABS, MY_LIBRARY_VIEW_PARAM, TEXTBOOK_LABEL, type MyLibraryView } from '@/lib/library/tabs'
import { workspaceHref } from '@/lib/text-viewer/workspace-href'
import { SpotState } from '@/components/ui/SpotState'

// v06.34 — 보라 saturate 폐기. 슬레이트 인디고 계열로 — Lora 영문 자료 정합 + Calm UI
const TEXT_ACCENT = 'var(--learn-fresh)'

function TextHubLoadingSkeleton() {
  return (
    <div
      className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-8 md:px-6 md:py-10"
      role="status"
      aria-busy="true"
      aria-label="스크립트 라이브러리 불러오는 중"
    >
      <div className="h-[180px] animate-pulse rounded-[var(--r-2xl)] bg-[var(--bg2)]" />
      <div className="h-[68px] animate-pulse rounded-[var(--r-lg)] bg-[var(--bg2)]" />
      <div className="h-[120px] animate-pulse rounded-[var(--r-lg)] bg-[var(--bg2)]" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-[200px] animate-pulse rounded-[var(--r-lg)] bg-[var(--bg2)]"
          />
        ))}
      </div>
    </div>
  )
}

/**
 * 구독 단어장 칸이 아직 확정되지 않았을 때 — 확인 중(status) 또는 확인 못 함(alert + 같은 읽기 다시).
 * compact 는 다른 면을 보고 있을 때 단어장 조회 실패와 다시 읽기를 알리는 한 줄이다(탭 뱃지는 「확인 못 함」).
 */
function VocabLaneNotice({ state, retrying, onRetry, compact = false }: { state: 'pending' | 'error'; retrying: boolean; onRetry: () => void; compact?: boolean }) {
  if (compact) {
    return (
      <div role={state === 'error' ? 'alert' : 'status'} data-vocab-lane={state} className="flex flex-wrap items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-2">
        <p className="break-keep text-[13px] text-[var(--t2)]">
          {state === 'error' ? '구독한 단어장 목록을 확인하지 못했어요. 단어장 수는 아직 모르는 값이에요.' : '구독한 단어장을 확인하는 중이에요.'}
        </p>
        {state === 'error' && (
          <button type="button" onClick={onRetry} aria-disabled={retrying} className="min-h-[44px] rounded-[var(--r-full)] border border-[var(--bd)] bg-[var(--bg)] px-4 text-[13px] font-[700] text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bdf)]">
            {retrying ? '다시 확인하는 중…' : '단어장 다시 불러오기'}
          </button>
        )}
      </div>
    )
  }
  return state === 'error' ? (
    <div data-vocab-lane="error">
      <SpotState art="offline" size="sm" role="alert" title="구독한 단어장을 확인하지 못했어요" body="구독이 없어진 게 아니라 목록을 불러오지 못한 거예요. 다시 불러와 주세요." primary={{ label: retrying ? '다시 확인하는 중…' : '단어장 다시 불러오기', onClick: onRetry }} />
    </div>
  ) : (
    <p role="status" data-vocab-lane="pending" className="py-6 text-center text-[13px] text-[var(--t2)]">구독한 단어장을 확인하는 중이에요</p>
  )
}

export function TextHubContent({
  view = null,
  textbookCount = 0,
  textbooksSlot = null,
}: {
  view?: MyLibraryView | null
  /** 담은 교재 수 — 히어로 지표와 탭 뱃지용. 조회는 서버가 한다(RLS). */
  textbookCount?: number
  /**
   * Textbooks 면의 본문 — **서버가 그려서 넘긴다.**
   *
   * 담은 교재는 RLS 가 걸린 서버 조회라 이 클라이언트 컴포넌트가 직접 읽을 수 없다.
   * 그래서 면의 골격(히어로·탭)은 여기가, 내용은 서버 컴포넌트가 소유한다.
   */
  textbooksSlot?: ReactNode
}) {
  const { texts, isLoading, error, stats, continueText } = useTexts()
  const { sets: subscribedSets, withdrawn: withdrawnSets = [], status: vocabStatus = 'ready', isRetrying: vocabRetrying = false, retry: retryVocab = () => {} } = useSubscribedSets()
  const userVLevel = useUserVLevel()

  if (isLoading || (view !== 'textbooks' && stats.total === 0 && vocabStatus === 'pending')) {
    return <TextHubLoadingSkeleton />
  }

  if (error && view !== 'textbooks') {
    return (
      <section className="mx-auto max-w-5xl px-4 py-8 md:px-6 md:py-10">
        <h1 className="break-keep font-display text-[28px] text-[var(--t1)]">내 라이브러리</h1>
        <SpotState art="offline" role="alert" title="자료를 확인하지 못했어요" body="연결 상태를 확인하고 다시 불러와 주세요." primary={{ label: '다시 불러오기', onClick: () => window.location.reload() }} secondary={{ label: '공개 서가 둘러보기', href: '/library/books' }} />
      </section>
    )
  }

  // ⚠️ Textbooks 면은 내 본문·구독 세트와 **무관한 축**이다. 이 빈 상태에 걸리면
  //    교재를 담아 둔 학습자도 "아직 아무것도 없어요" 를 보게 된다.
  //    첫 사용 빈 화면은 구독 단어장까지 **확정**됐을 때만 — 조회 실패를 「아무것도 없어요」로 말하지 않는다.
  if (view !== 'textbooks' && stats.total === 0 && vocabStatus === 'ready' && subscribedSets.length === 0 && withdrawnSets.length === 0) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-8 md:px-6 md:py-10">
        <h1 className="hidden break-keep font-display text-[44px] leading-tight text-[var(--t1)] lg:block">내 라이브러리</h1>
        <EmptyState />
      </div>
    )
  }

  // 도서 / 낱개 본문 분리
  const books = texts.filter((t) => t.bookId)
  const scripts = texts.filter((t) => !t.bookId)

  // 지금 보고 있는 면 — 캐러셀과 **같은 규칙**으로 정한다. 헤더가 면을 모르면 어느 면에서든
  // 같은 말을 하게 되고, 실제로 그래서 Decks 면이 "스크립트을 모았어요 / 새 스크립트 추가하기"
  // 를 띄우고 있었다(사용자 지적 2026-08-16).
  const effectiveView: MyLibraryView =
    view ?? (books.length > 0 ? 'books' : scripts.length > 0 ? 'scripts' : 'vocab')

  // 면별 개수 — 헤더 문장이 지금 보는 것을 말하도록.
  const faceCount =
    effectiveView === 'books'
      ? books.length
      : effectiveView === 'scripts'
        ? scripts.length
        : effectiveView === 'vocab'
          ? subscribedSets.length
          : textbookCount
  const faceLabel = MY_LIBRARY_TABS.find((t) => t.view === effectiveView)!.label
  // 구독 단어장 수 — 확정 전에는 수를 말하지 않는다
  const vocabKnown = vocabStatus === 'ready'
  const vocabCountText = vocabKnown ? `${subscribedSets.length}개` : vocabStatus === 'error' ? '확인 못 함' : '확인 중'
  const vocabLaneOpen = effectiveView === 'vocab' && vocabStatus !== 'ready'
  const otherLanes = [
    { view: 'books' as const, n: books.length, unit: '권' },
    { view: 'scripts' as const, n: scripts.length, unit: '개' },
    { view: 'textbooks' as const, n: textbookCount, unit: '권' },
  ].filter((l) => l.n > 0 || l.view === 'textbooks')

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-8 md:px-6 md:py-10">
      <header className="hidden grid-cols-[minmax(0,1fr)_300px] items-center gap-12 py-6 lg:grid">
        <div>
          <p className="font-mono text-[12px] text-[var(--t2)]">MY LIBRARY · {faceLabel}</p>
          <h1 className="mt-4 break-keep font-editorial text-[48px] leading-tight text-[var(--t1)]">내 라이브러리</h1>
          <p className="mt-4 break-keep text-[16px] text-[var(--t2)]">
            {faceLabel} {effectiveView === 'vocab' ? vocabCountText : `${faceCount}${effectiveView === 'books' || effectiveView === 'textbooks' ? '권' : '개'}`}
          </p>
        </div>
        <Image src="/illustrations/tines/scene-library-v5.png" alt="" width={1536} height={1024} className="w-full select-none" />
      </header>
      <div className="lg:hidden">
      <ModuleHero
        eyebrow={`My Library · ${faceLabel}`}
        title="My Library"
        note={
          // 진도(진행 중/정복)는 **읽는 자료**에만 뜻이 있다 — 구독 단어장·교재에는 '정복한 권수' 가 없다.
          effectiveView === 'textbooks'
            ? `담은 교재 ${faceCount}권`
            : effectiveView === 'vocab'
            ? `구독한 단어장 ${vocabCountText}`
            : stats.inProgress > 0
              ? `진행 중 ${stats.inProgress}권 · 정복 ${stats.conquered}권`
              : stats.conquered > 0
                ? `정복 ${stats.conquered}권 · 새로 하나 시작해 보세요`
                : `${faceCount}개를 모았어요`
        }
        gradient={{ from: '#A5B4FC', to: 'var(--learn-fresh)' }}
        icon={BookOpen}
        stats={[
          // 라벨은 레지스트리에서 — 여기서 '도서/스크립트/단어장' 으로 다시 짓고 있었다.
          { label: MATERIAL_LABEL.book, value: books.length, unit: '권', emphasis: true },
          { label: MATERIAL_LABEL.script, value: scripts.length, unit: '개' },
          { label: MATERIAL_LABEL.word_set, value: vocabKnown ? subscribedSets.length : '–', unit: vocabKnown ? '개' : '' },
          { label: TEXTBOOK_LABEL, value: textbookCount, unit: '권' },
        ]}
      />
      </div>

      {/* 다음 행동은 **면마다 다르다**. Decks 면에 "새 스크립트 추가하기" 를 두면
          이 면이 무엇을 모으는 곳인지 잘못 가르친다(구독 단어장은 내가 쓰는 게 아니라 고르는 것). */}
      {effectiveView === 'textbooks' ? (
        <Link
          href="/library/textbooks"
          className="group flex items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-gradient-to-r from-[color-mix(in_srgb,var(--p)_5%,transparent)] to-[var(--bg)] p-4 transition-all duration-[var(--dur-normal)] hover:border-[var(--p)] hover:from-[color-mix(in_srgb,var(--p)_10%,transparent)] hover:shadow-[var(--sh-sm)]"
        >
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--r-md)] bg-gradient-to-br from-[var(--p-light)] to-[var(--p)] text-white shadow-[var(--sh-xs)]"
            aria-hidden="true"
          >
            <GraduationCap size={18} strokeWidth={2} />
          </span>
          <div className="flex-1">
            <p className="font-display text-[14px] font-[700] text-[var(--t1)]">
              교재 서가 둘러보기
            </p>
            <p className="font-body text-[12px] text-[var(--t2)]">
              학년을 잇는 일곱 권 — 담으면 여기에 쌓여요
            </p>
          </div>
          <span
            className="font-display text-[18px] font-[700] text-[var(--p)] transition-transform duration-[var(--dur-normal)] group-hover:translate-x-1"
            aria-hidden="true"
          >
            →
          </span>
        </Link>
      ) : effectiveView === 'vocab' ? (
        <Link
          href="/library/vocab"
          className="group flex items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-gradient-to-r from-[color-mix(in_srgb,var(--p)_5%,transparent)] to-[var(--bg)] p-4 transition-all duration-[var(--dur-normal)] hover:border-[var(--p)] hover:from-[color-mix(in_srgb,var(--p)_10%,transparent)] hover:shadow-[var(--sh-sm)]"
        >
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--r-md)] bg-gradient-to-br from-[#A5B4FC] to-[var(--learn-fresh)] text-white shadow-[var(--sh-xs)]"
            aria-hidden="true"
          >
            <Layers size={18} strokeWidth={2} />
          </span>
          <div className="flex-1">
            <p className="font-display text-[14px] font-[700] text-[var(--t1)]">
              단어장 더 둘러보기
            </p>
            <p className="font-body text-[12px] text-[var(--t2)]">
              공용 서가에서 구독하면 여기에 쌓여요
            </p>
          </div>
          <span
            className="font-display text-[18px] font-[700] text-[var(--p)] transition-transform duration-[var(--dur-normal)] group-hover:translate-x-1"
            aria-hidden="true"
          >
            →
          </span>
        </Link>
      ) : (
        <Link
          href="/text/new"
          className="group flex items-center gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-gradient-to-r from-[color-mix(in_srgb,var(--p)_5%,transparent)] to-[var(--bg)] p-4 transition-all duration-[var(--dur-normal)] hover:border-[var(--p)] hover:from-[color-mix(in_srgb,var(--p)_10%,transparent)] hover:shadow-[var(--sh-sm)]"
        >
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--r-md)] bg-gradient-to-br from-[#A5B4FC] to-[var(--learn-fresh)] text-white shadow-[var(--sh-xs)]"
            aria-hidden="true"
          >
            <FileText size={18} strokeWidth={2} />
          </span>
          <div className="flex-1">
            <p className="font-display text-[14px] font-[700] text-[var(--t1)]">
              {effectiveView === 'books' ? '새 책 넣기' : '새 글 넣기'}
            </p>
            <p className="font-body text-[12px] text-[var(--t2)]">
              텍스트 직접 입력 · PDF · DOCX · TXT · URL
            </p>
          </div>
          <span
            className="font-display text-[18px] font-[700] text-[var(--p)] transition-transform duration-[var(--dur-normal)] group-hover:translate-x-1"
            aria-hidden="true"
          >
            →
          </span>
        </Link>
      )}

      {continueText && (
        <ContinueRow
          accent={TEXT_ACCENT}
          href={workspaceHref(continueText)}
          session={{
            title: continueText.title,
            subtitle: `${continueText.currentPage} / ${continueText.totalPages} 페이지 — 어제 멈춘 자리에서 이어집니다`,
            progress: continueText.progressPercent / 100,
            hint: continueText.author,
          }}
        />
      )}

      {/* 구독 단어장을 확인하지 못했으면 그 칸만 알리고 다시 읽게 한다 — 도서 · 스크립트 · 교재는 그대로 */}
      {vocabLaneOpen ? (
        <section aria-label="구독한 단어장" className="flex flex-col items-center gap-4">
          <VocabLaneNotice state={vocabStatus as 'pending' | 'error'} retrying={vocabRetrying} onRetry={retryVocab} />
          {otherLanes.length > 0 && (
            <nav aria-label="다른 면 보기" className="flex flex-wrap justify-center gap-2">
              {otherLanes.map((l) => (
                <Link key={l.view} href={`${MY_LIBRARY_ROOT}?${MY_LIBRARY_VIEW_PARAM}=${l.view}`} className="inline-flex min-h-[44px] items-center rounded-[var(--r-full)] border border-[var(--bd)] px-4 text-[13px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bdf)]">
                  {MY_LIBRARY_TABS.find((t) => t.view === l.view)!.label} {l.n}{l.unit}
                </Link>
              ))}
            </nav>
          )}
        </section>
      ) : (
        <>
          {vocabStatus === 'error' && (
            <VocabLaneNotice compact state="error" retrying={vocabRetrying} onRetry={retryVocab} />
          )}
      <MyLibraryCarousel
        books={books}
        scripts={scripts}
        vocabSets={subscribedSets}
        userVLevel={userVLevel}
        // 헤더와 **같은 값**을 넘긴다 — 각자 기본 면을 고르면 헤더와 캐러셀이 다른 면을 말한다.
        view={effectiveView}
        textbookCount={textbookCount}
        textbooksSlot={textbooksSlot}
        vocabReadState={vocabStatus}
        onVocabRetry={retryVocab}
      />
          {effectiveView === 'vocab' && vocabStatus === 'ready' && (
            <WithdrawnSubscriptions items={withdrawnSets} onChanged={retryVocab} />
          )}
        </>
      )}

      <DiscoveryFooter view={effectiveView} />
    </div>
  )
}
