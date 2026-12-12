// apps/web/src/app/(main)/text/[id]/text-content-context.tsx
// Phase 11.6 — RSC layout → Client page 본문 데이터 전달용 context
//
// 헬퍼/타입은 text-content-helpers.ts (server/client 공용) 에서 export.
// 본 파일은 'use client' Provider + hook 만 정의.

'use client';

import type { ArticleAttribution } from '@/lib/articles/attribution'
import type { ReaderArticlePractice } from '@/lib/learner/reader-article-practice';
import { createContext, useContext, type ReactNode } from 'react';
import type { LibraryText } from '@/types/library';
import type { ChapterAudio } from '@/lib/workspace/chapter-audio';
import type { TextParagraph } from './text-content-helpers';
import type { IllustratedChapterEdge, IllustratedPage } from '@/lib/reader/illustrated-pages';
import type { ReaderIllustration } from '@/lib/reader/scene-motion';

export type {
  TextParagraph,
  TextParagraphPart,
  TextParagraphSentence,
} from './text-content-helpers';

export interface ChapterNavItem {
  textId: string;
  chapterIdx: number;
  chapterTitle: string | null;
  status: string;
}

export interface BookInfo {
  /** library_books.id — breadcrumb /my/books/<id> 링크용 */
  id: string;
  title: string;
  author: string | null;
  cefrLevel: string | null;
}

export interface TextContentData {
  /** texts.id — Phase 11.7 WordVault 추가 시 provenance */
  textId: string;
  /**
   * 이 글을 **실제로 읽은** 자료의 주인(v_text_content.user_id · 서버 쿠키 세션의 RLS 로 읽힌 행).
   * 개인 연습(철자 등)의 화면 · 평가 경계가 여기에 결속한다 — 나중에 따로 읽은 브라우저 신원으로 주인을 정하지 않는다.
   * 권한 증명이 아니다(쓰기 권한은 서버 getUser · RLS). 없으면 null(예: 시험 대역).
   */
  ownerId?: string | null;
  /** Phase 11.9 — WordBlitz 등 game mode가 chapter 단어 풀 fetch 시 사용 */
  libraryBookId: string | null;
  chapterIdx: number | null;
  /** Phase 11.15.2 — 하단 chapter nav용 같은 책의 chapter list */
  chapters: ChapterNavItem[];
  /** Phase 11.16 — UnifiedHeader 책 breadcrumb 표시용 (library book만) */
  book: BookInfo | null;
  /** Phase 11.16 — CompleteChapterButton currentStatus prop */
  currentChapterStatus: string;
  /** v06.30 — workspace UnifiedHeader 챕터 단어장 구독 chip (library_book only) */
  bookWordSetStats: { subscribed: number; total: number } | null;
  /** v06.34 — 현재 챕터의 단어장 set (워크스페이스 "단어" pill → /wordvault/browse?filter=set:{id}) */
  currentChapterWordSet: { id: string; title: string } | null;
  /** R0 — 이 기사(본인이 연 글)에 검수한 발췌 연습이 있으면 그 주소(/practice/article/[articleId]). 없으면 null */
  articlePracticeHref?: string | null;
  /** R0 — 연습 조회 세 상태(있음 · 없음 · 조회 실패). 기사 글이 아니면 null (T-0204) */
  articlePractice?: ReaderArticlePractice | null;
  /** 본인이 연 기사 글(article:<uuid>)의 공개 원문 주소 — 보이스 유무와 무관. 개인 글·부적합 주소는 null */
  articleSourceHref?: string | null;
  /** LCP 소싱 기사형의 출처 표시(library_articles.attribution). 없으면 null — 블록을 그리지 않는다 */
  articleAttribution?: ArticleAttribution | null;
  /** v06.34 — 도서의 모든 챕터 단어장 (Browse 안에서 prev/next chapter nav) */
  allChapterWordSets: Array<{ id: string; chapterIdx: number; title: string }>;
  /** v06.x — 현재 챕터의 LibriVox 원어민 보이스 (큐레이터 연결 + 챕터 정합 시만 non-null) */
  chapterAudio: ChapterAudio | null;
  /** v06.53 — 그림책 페이지별 삽화 (StoryWeaver 등). 본문 문단 idx 정합. */
  illustrations: ReaderIllustration[] | null;
  illustratedPages?: IllustratedPage[];
  illustratedChapterEdges?: IllustratedChapterEdge[];
  text: Partial<LibraryText>;
  paragraphs: TextParagraph[];
  /**
   * T-0209 — ScriptQuiz 복기의 「글에서 이 문장 보기」 결속: 본문 해시(contentHash)와 본문 문장 번호 → Reader 문장 id 표(-1 = 하나에 맞지 않음).
   * 본문은 다시 보내지 않는다. 없으면 근거 이동 없음.
   */
  evidenceAnchor?: { hash: string; map: number[] } | null;
}

const TextContentContext = createContext<TextContentData | null>(null);

export function TextContentProvider({
  value,
  children,
}: {
  value: TextContentData;
  children: ReactNode;
}) {
  return (
    <TextContentContext.Provider value={value}>{children}</TextContentContext.Provider>
  );
}

/**
 * Provider 를 **요구**한다. layout.tsx 가 텍스트를 못 찾으면 notFound() 로 끝나므로,
 * 이 훅이 던지는 것은 배선 실수뿐이다 — 예전처럼 목업으로 조용히 메우지 않는다.
 */
export function useTextContent(): TextContentData {
  const ctx = useContext(TextContentContext);
  if (!ctx) {
    throw new Error(
      'useTextContent 는 TextContentProvider 안에서만 쓸 수 있어요 (text/[id]/layout.tsx)',
    );
  }
  return ctx;
}

/** Provider 밖에서도 렌더돼야 하는 부수 컴포넌트 전용 — 없으면 null. */
export function useTextContentSafe(): TextContentData | null {
  return useContext(TextContentContext);
}
