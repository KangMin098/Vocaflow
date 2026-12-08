// apps/web/src/app/(main)/text/[id]/layout.tsx
// IA G1+G2 + Phase 11.6 — Workspace RSC wrapper
//
// 비침투 패턴: 기존 page.tsx (468 lines, 'use client', mock data) 변경 0.
// layout.tsx가 RSC로 실 데이터 fetch + status 자동 변경 + BookContext 띠 주입
// + TextContentProvider로 본문 데이터 client에 전달 (Phase 11.6).

import { parseArticleAttribution, type ArticleAttribution } from '@/lib/articles/attribution';
import { classifyPracticeLookup, type ReaderArticlePractice } from '@/lib/learner/reader-article-practice';
import { BookAttribution } from '@/components/library/reader/BookAttribution';
import { bookAttributionFromMetadata } from '@/lib/library/book-attribution';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { markChapterStarted } from '@/lib/library/mark-progress';
import { activateChapterLearning } from '@/lib/library/activate-chapter';
import type {
  BookContextChapter,
  ChapterStatus,
} from '@/components/workspace/WorkspaceBookContext';
import type { CEFRLevel, LibraryText } from '@/types/library';
import { TextContentProvider, type TextContentData } from './text-content-context';
import { createHash } from 'node:crypto';
import type { Json } from '@vocaflow/types';
import { illustrationStyle } from '@/lib/reader/illustration-preference';
import { resolveReviewedBookIllustrations, reviewedIllustratedChapterEdges } from '@/lib/reader/reviewed-book-illustrations';
import { TextLayoutReadFailure } from './layout-read-failure';
import { ReaderViewerGate } from './reader-viewer-gate';
import { ReadingOpenMarker } from './reading-open-marker';
import { buildParagraphsFromContent } from './text-content-helpers';
import { buildEvidenceSentenceMap, contentHash } from '@/lib/scriptquiz/reader-anchor';
import {
  getChapterWords,
  type ChapterWord,
} from '@/lib/library/chapter-words-queries';
import { fetchBookWordSetSubscriptionStats } from '@/lib/library/books/queries';
import { pickChapterAudio, type ChapterAudio } from '@/lib/workspace/chapter-audio';
import { publicSourceHref } from '@/lib/reader/public-source-href';

interface LayoutProps {
  children: ReactNode;
  params: { id: string };
}

interface TextContentRow {
  id: string;
  user_id: string;
  title: string | null;
  cefr_level: string | null;
  status: string | null;
  library_book_id: string | null;
  /** v06.34 — 사용자 직접 입력 책 그룹 식별자 */
  user_book_group_id: string | null;
  chapter_idx: number | null;
  chapter_title: string | null;
  content: string | null;
  paragraph_offsets: number[] | null;
  sentence_offsets: number[] | null;
  chapter_word_count: number | null;
}

interface BookRow {
  id: string;
  title: string;
  author: string | null;
  cefr_level: string | null;
  chapter_count: number | null;
  librivox_audio: unknown;
  curation_metadata?: Json;
  /** v06.53 — 그림책 페이지별 삽화 (StoryWeaver 등). [{idx,url,alt}] */
  illustrations: BookIllustration[] | null;
  /** v06.53 — 단일 스트림 낭독 오디오 (StoryWeaver readalong). */
  audio_url: string | null;
  /** 원천 — storyweaver 의 audio_url 은 Readalong(CC BY-NC-ND)이라 재생하지 않는다. */
  source?: string | null;
}

/** 그림책 삽화 (library_books.illustrations) — 본문 문단 idx 정합 */
interface BookIllustration {
  idx: number;
  url: string;
  alt?: string;
}

interface SiblingRow {
  id: string;
  chapter_idx: number;
  chapter_title: string | null;
  status: string;
}

const VALID_CEFR: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function toCefrLevel(value: string | null): CEFRLevel | undefined {
  return value && (VALID_CEFR as string[]).includes(value)
    ? (value as CEFRLevel)
    : undefined;
}

export default async function TextWorkspaceLayout({ children, params }: LayoutProps) {
  const client = (await createClient()) as unknown as SupabaseClient;

  // 1. v_text_content view — 메타 + 본문 + offsets 한 번에 fetch
  //   읽기 오류 · 거부는 「없는 글」이 아니다(T-0411) — 404 대신 읽기 실패 화면을 그리고,
  //   children · provider · G2 상태 변경(markChapterStarted · 활성화)으로 넘어가지 않는다.
  let textData: unknown = null;
  try {
    const { data, error } = await client
      .from('v_text_content')
      .select(
        'id, user_id, title, cefr_level, status, library_book_id, user_book_group_id, chapter_idx, chapter_title, content, paragraph_offsets, sentence_offsets, chapter_word_count',
      )
      .eq('id', params.id)
      .maybeSingle();
    if (error) return <TextLayoutReadFailure />;
    textData = data;
  } catch {
    return <TextLayoutReadFailure />;
  }

  const text = textData as TextContentRow | null;

  // 1-B. 없는 id · 삭제된 챕터 · 남의 텍스트 → 404.
  //   예전에는 여기서 provider 없이 children 만 내보냈고, page.tsx 가 그 빈자리를
  //   「위대한 개츠비」 목업으로 메웠다 — 학습자는 남의 본문을 자기 챕터로 읽었고,
  //   그 화면의 모든 링크가 존재하지 않는 id 로 이어졌다.
  //   형제 라우트 echo·comic 은 처음부터 notFound() 였다. 답을 하나로 맞춘다.
  if (!text) notFound();

  // 2. G2 — status 자동 변경 (멱등)
  await markChapterStarted(text.id);

  // 2-B. Phase 2A — library chapter 진입 시 학습 활성화 (멱등)
  //      personalizeChapter (reading_sessions) + adaptiveExtractWords (vocabularies)
  //      VRL v3 user current_v_level 기반 i+1 zone 단어 부각.
  if (
    text?.library_book_id &&
    text.chapter_idx != null &&
    text.chapter_word_count != null
  ) {
    await activateChapterLearning(client, {
      userId: text.user_id,
      textId: text.id,
      libraryBookId: text.library_book_id,
      chapterIdx: text.chapter_idx,
      chapterWordCount: text.chapter_word_count,
    });
  }

  // 3. G1 — library_book_id 있을 때만 BookContext fetch
  let bookContext: {
    book: BookRow;
    chapters: BookContextChapter[];
    currentChapterIdx: number;
  } | null = null;

  let bookAuthor: string | null = null;
  // v06.x — 현재 챕터의 LibriVox 보이스 (큐레이터가 "챕터 일치" 확인 후 저장한 경우만)
  let chapterAudio: ChapterAudio | null = null;
  let articlePracticeHref: string | null = null;
  let articlePractice: ReaderArticlePractice | null = null;
  let articleSourceHref: string | null = null;
  let articleAttribution: ArticleAttribution | null = null;
  // v06.53 — 그림책 페이지별 삽화 (StoryWeaver 등) — 현재 챕터에 노출
  let illustrations: BookIllustration[] | null = null;
  // 도서 · 형제 챕터 읽기 실패 — 본문은 읽혔으니 그대로 보이고, 도서 정보만 못 불러왔다고 알린다.
  //   예전에는 오류를 버려 챕터 목록 · 이전/다음 장 · 저자 · 낭독이 말없이 사라졌다(독립 글처럼 보였다).
  let bookContextUnavailable = false;
  // 글(article) 정보(보이스 · 단어장 · 출처) 읽기 실패 — 같은 결, 문구만 글에 맞춘다.
  let articleContextUnavailable = false;

  if (text?.library_book_id && text.chapter_idx != null) {
    type Res = { data: unknown; error: unknown };
    let bookRes: Res = { data: null, error: null };
    let siblingsRes: Res = { data: null, error: null };
    try {
      [bookRes, siblingsRes] = (await Promise.all([
      client
        .from('library_books')
        .select('id, title, author, cefr_level, chapter_count, librivox_audio, illustrations, audio_url, curation_metadata, source')
        .eq('id', text.library_book_id)
        .maybeSingle(),
      client
        .from('texts')
        .select('id, chapter_idx, chapter_title, status')
        .eq('user_id', text.user_id)
        .eq('library_book_id', text.library_book_id)
        .order('chapter_idx', { ascending: true }),
      ])) as [Res, Res];
    } catch {
      bookRes = { data: null, error: 'threw' };
    }
    if (bookRes.error || siblingsRes.error) bookContextUnavailable = true;

    const book = bookContextUnavailable ? null : (bookRes.data as BookRow | null);
    const siblings = (bookContextUnavailable ? [] : (siblingsRes.data ?? [])) as SiblingRow[];

    if (book && siblings.length > 0) {
      bookContext = {
        book,
        chapters: siblings.map((s) => ({
          textId: s.id,
          chapterIdx: s.chapter_idx,
          chapterTitle: s.chapter_title,
          status: s.status as ChapterStatus,
        })),
        currentChapterIdx: text.chapter_idx,
      };
      bookAuthor = book.author;

      // 정합 게이트 통과 시에만 현재 챕터 오디오 노출 (섹션 수 == 도서 챕터 수)
      chapterAudio = pickChapterAudio(
        book.librivox_audio,
        text.chapter_idx,
        book.chapter_count ?? siblings.length,
      );

      // v06.53 단일 스트림 낭독 fallback. StoryWeaver Readalong 은 CC BY-NC-ND 라 제외(2026-12-08 설계 §5).
      if (!chapterAudio && book.source !== 'storyweaver' && typeof book.audio_url === 'string' && /^https?:\/\//.test(book.audio_url)) {
        chapterAudio = {
          url: book.audio_url,
          title: book.title,
          reader: null,
          secs: null,
          librivoxUrl: null,
          consistency: 'solo',
          sectionNumber: text.chapter_idx,
          sectionCount: book.chapter_count ?? siblings.length,
          parts: [{ url: book.audio_url, title: book.title, reader: null, secs: null }],
        };
      }

      // v06.53 — 그림책 삽화: 단일 챕터(그림책 본체) 기준 본문 문단 idx 정합.
      //   삽화 idx 는 책 전체 문단 순서 → 1챕터 그림책에서 챕터 문단과 직접 일치.
      //   (다챕터 책은 ch1 만 정합 — 그림책은 사실상 1챕터라 안전.)
      if (
        Array.isArray(book.illustrations) &&
        book.illustrations.length > 0 &&
        text.chapter_idx === 1
      ) {
        illustrations = book.illustrations as BookIllustration[];
      }
    }
  } else if (text?.user_book_group_id && text.chapter_idx != null) {
    // v06.34 — 사용자 직접 입력 책 그룹: library_books 메타 없음, 형제 chapters 만 fetch.
    //   첫 chapter 의 title/author 를 책 메타로 합성.
    let siblingsData: unknown = null;
    try {
      const { data, error } = await client
        .from('texts')
        .select('id, chapter_idx, chapter_title, status, title, author')
        .eq('user_id', text.user_id)
        .eq('user_book_group_id', text.user_book_group_id)
        .order('chapter_idx', { ascending: true });
      if (error) bookContextUnavailable = true;
      else siblingsData = data;
    } catch {
      bookContextUnavailable = true;
    }

    const siblings = (siblingsData ?? []) as Array<
      SiblingRow & { title: string | null; author: string | null }
    >;
    if (siblings.length > 0) {
      const first = siblings[0]!;
      // user book context — library_books 가 없으므로 synthetic book object
      const syntheticBook: BookRow = {
        id: text.user_book_group_id,
        title: first.title ?? '내 책',
        author: first.author,
        cefr_level: text.cefr_level,
        chapter_count: siblings.length,
        librivox_audio: null,
        illustrations: null,
        audio_url: null,
      };
      bookContext = {
        book: syntheticBook,
        chapters: siblings.map((s) => ({
          textId: s.id,
          chapterIdx: s.chapter_idx,
          chapterTitle: s.chapter_title,
          status: s.status as ChapterStatus,
        })),
        currentChapterIdx: text.chapter_idx,
      };
      bookAuthor = first.author;
      // librivox_audio 없음 — chapterAudio NULL (TTS fallback)
    }
  }

  // 4. Phase 11.7 — chapter words fetch (library_book chapter만)
  let chapterWords: ChapterWord[] = [];
  if (text?.library_book_id && text.chapter_idx != null) {
    chapterWords = await getChapterWords(client, text.library_book_id, text.chapter_idx, 30);
  }

  // 4.5. v06.30 — workspace UnifiedHeader 챕터 단어장 구독 통계 (library_book only)
  //   조회 함수는 오류를 throw 한다(books/queries.ts) — 헤더 칩 하나 때문에 읽기 화면 전체가 넘어지지 않게
  //   여기서 받는다. 실패는 「통계 없음(null)」으로 두되 도서 정보 안내(role=status)로 알린다. 자동 재시도 없음.
  let bookWordSetStats: { subscribed: number; total: number } | null = null;
  if (text?.library_book_id) {
    try {
      bookWordSetStats = await fetchBookWordSetSubscriptionStats(
        client as unknown as Parameters<typeof fetchBookWordSetSubscriptionStats>[0],
        text.library_book_id,
        text.user_id,
      );
    } catch (err) {
      console.error('[text/[id]/layout] word set stats failed:', (err as Error)?.message ?? err);
      bookContextUnavailable = true;
    }
  }

  // 4.6. v06.34 — 현재 챕터의 단어장 set + 도서의 모든 챕터 단어장 (workspace "단어" pill 진입용)
  //   - currentChapterWordSet: filter=set:{id} 즉시 적용
  //   - allChapterWordSets   : WordVault Browse 의 prev/next chapter 네비
  let currentChapterWordSet: { id: string; title: string } | null = null;
  let allChapterWordSets: Array<{ id: string; chapterIdx: number; title: string }> = [];
  if (text?.library_book_id) {
    //   조회 오류 · 거부는 「이 책에 단어장이 없다」가 아니다 — 접으면 워크스페이스 「단어」 진입이 말없이 사라진다.
    //   본문은 읽혔으니 그대로 두고 도서 정보 안내(role=status · 다시 열기)로 알린다. 자동 재시도 없음.
    let sets: unknown = null;
    try {
      const res = await client
        .from('shared_word_sets')
        .select('id, title, curation_query')
        .eq('is_published', true)
        .eq('category', 'library_book')
        .eq('curation_query->>book_id', text.library_book_id);
      if (res.error) {
        console.error('[text/[id]/layout] chapter word sets failed:', res.error.message);
        bookContextUnavailable = true;
      } else sets = res.data;
    } catch (err) {
      console.error('[text/[id]/layout] chapter word sets threw:', (err as Error)?.message ?? err);
      bookContextUnavailable = true;
    }
    const rows = (sets ?? []) as Array<{
      id: string;
      title: string;
      curation_query: Record<string, unknown> | null;
    }>;
    allChapterWordSets = rows
      .map((r) => ({
        id: r.id,
        title: r.title,
        chapterIdx: Number(r.curation_query?.chapter_idx ?? 0),
      }))
      .sort((a, b) => a.chapterIdx - b.chapterIdx);
    if (text.chapter_idx != null) {
      const match = allChapterWordSets.find((s) => s.chapterIdx === text.chapter_idx);
      if (match) currentChapterWordSet = { id: match.id, title: match.title };
    }
  }

  // 4.7. v06.51 — direct-script(글) 보이스 + 단어장 (book context 없는 article 파생 텍스트).
  //   texts.source_url = 'article:{uuid}' 마커 → library_articles.audio_url(보이스) + 글 단어장(pill).
  //   책의 librivox chapterAudio / chapter word set 경로에 대응 (글=단일 섹션).
  //   조회 오류 · 거부는 「글 정보 없음(보이스 · 단어장 · 출처 없음)」이 아니다 — 도서 경로와 같이 본문은 그대로 두고
  //   「글 정보를 불러오지 못했어요 · 다시 열기」(role=status)로 알린다. 자동 재시도 없음. 원문은 콘솔에만.
  const articleReadFailed = (what: string, err: unknown) => {
    console.error(`[text/[id]/layout] article ${what} failed:`, err instanceof Error ? err.message : (err as { message?: string })?.message ?? err);
    articleContextUnavailable = true;
  };
  if (text && !text.library_book_id && !text.user_book_group_id) {
    let srcRow: unknown = null;
    try {
      const res = await client.from('texts').select('source_url').eq('id', text.id).maybeSingle();
      if (res.error) articleReadFailed('marker', res.error);
      else srcRow = res.data;
    } catch (err) {
      articleReadFailed('marker', err);
    }
    const marker = (srcRow as { source_url: string | null } | null)?.source_url ?? '';
    const m = marker.match(/^article:([0-9a-fA-F-]{36})$/);
    if (m) {
      const articleId = m[1];
      type ArtRow = { audio_url: string | null; title: string | null; source_url: string | null; attribution?: unknown };
      type SetRow = { id: string; title: string };
      let art: ArtRow | null = null;
      let set: SetRow | null = null;
      try {
        const [artRes, setRes, practiceRes] = await Promise.all([
          client
            .from('library_articles')
            .select('audio_url, title, source_url, attribution')
            .eq('id', articleId)
            .maybeSingle(),
          client
            .from('shared_word_sets')
            .select('id, title')
            .eq('is_published', true)
            .eq('category', 'library_article')
            .eq('curation_query->>article_id', articleId)
            .maybeSingle(),
          // R0 — 검수한 발췌 연습이 있는가(정답 없는 조회 함수 · 읽기만). 실패는 「없음」 이 아니다 — 세 상태로 나눈다(T-0204)
          client.rpc('article_practice_items', { p_article_id: articleId }),
        ]);
        articlePractice = classifyPracticeLookup(articleId, practiceRes);
        if (articlePractice.state === 'available') articlePracticeHref = articlePractice.href;
        if (artRes.error) articleReadFailed('library_articles', artRes.error);
        else art = (artRes.data as ArtRow | null) ?? null;
        if (setRes.error) articleReadFailed('word set', setRes.error);
        else set = (setRes.data as SetRow | null) ?? null;
      } catch (err) {
        articleReadFailed('context', err);
      }
      // 원문 출처: 보이스 유무와 무관하게 공개 http(s) 주소만 (내부 마커·javascript: 등은 null)
      articleSourceHref = publicSourceHref(art?.source_url);
      // LCP 소싱 기사형의 출처 표시 의무(원문·저자·라이선스·변경·동일조건) — 리더와 같은 블록
      articleAttribution = parseArticleAttribution(art?.attribution);
      // 보이스: 단일 스트림 ChapterAudio (FloatingAudioPlayer '원어민 성우' 소스로 노출)
      if (art?.audio_url && /^https?:\/\//i.test(art.audio_url)) {
        chapterAudio = {
          url: art.audio_url,
          title: art.title ?? null,
          reader: null,
          secs: null,
          librivoxUrl: art.source_url ?? null,
          consistency: 'solo',
          sectionNumber: 1,
          sectionCount: 1,
          parts: [{ url: art.audio_url, title: art.title ?? null, reader: null, secs: null }],
        };
      }
      // 단어장: 글 단어장 1개 → workspace "단어" pill
      if (set) {
        currentChapterWordSet = { id: set.id, title: set.title };
        allChapterWordSets = [{ id: set.id, chapterIdx: 1, title: set.title }];
        // P5 — 인라인 단어 주석 풀 적용: 발행 단어장 shared_words → chapterWords.
        //   VOA=PD 파생 자유 · preview==publish==workspace 동일 어휘로 본문 enrich.
        let swData: unknown = null;
        try {
          const swRes = await client
            .from('shared_words')
            .select('word, lemma, meaning_ko, part_of_speech, cefr_level, example_en, source_sentence')
            .eq('set_id', set.id)
            .order('sort_order', { ascending: true });
          if (swRes.error) articleReadFailed('shared_words', swRes.error);
          else swData = swRes.data;
        } catch (err) {
          articleReadFailed('shared_words', err);
        }
        // 단어별 V-Level — shared_words 에는 없으므로 사전에서 한 번에 조회한다.
        //
        // ⚠️ **표면형이 아니라 원형으로 찾는다.** 단어장 표제어는 글에 나온 그대로라
        //   `abated` · `flushed` 같은 굴절형이 섞여 있는데, 사전은 원형만 갖고 있다.
        //   표면형으로 찾으면 그 낱말들의 v_level 이 조용히 null 이 되고, 아래 주석대로
        //   학습자가 "지금 단계보다 어려운 단어" 를 알 방법이 사라진다.
        //   실측(2026-08-22): 표면형 조회 적중 76,789/81,409(94.3%) → 원형 조회 **81,409(100%)**.
        const lemmaOf = (w: { word: string; lemma?: string | null }) =>
          (w.lemma?.trim() || w.word).toLowerCase();
        const swWords = ((swData ?? []) as Array<{ word: string; lemma: string | null }>).map(lemmaOf);
        let vRows: unknown = [];
        if (swWords.length) {
          try {
            const vRes = await client.from('shared_dictionary').select('word, v_level').in('word', swWords);
            if (vRes.error) articleReadFailed('v_level', vRes.error);
            else vRows = vRes.data;
          } catch (err) {
            articleReadFailed('v_level', err);
          }
        }
        const vByWord = new Map(
          ((vRows ?? []) as Array<{ word: string; v_level: number | null }>).map((r) => [
            r.word,
            r.v_level,
          ]),
        );
        chapterWords = (
          (swData ?? []) as Array<{
            word: string;
            lemma: string | null;
            meaning_ko: string | null;
            part_of_speech: string | null;
            cefr_level: string | null;
            example_en: string | null;
            source_sentence: string | null;
          }>
        ).map((w) => ({
          // 본문 주석에 보이는 표제어도 원형으로 맞춘다 — 여기만 표면형이면
          // 학습자가 단어장에서 본 낱말과 본문 주석의 낱말이 달라진다.
          word: w.lemma?.trim() || w.word,
          meaning: w.meaning_ko,
          pos: w.part_of_speech,
          cefrLevel: w.cefr_level,
          // 아티클 단어장은 shared_words 에서 오는데 v_level 컬럼이 없다 — 사전에서 채운다.
          //   이 값이 없으면 학습자가 '지금 단계보다 어려운 단어' 를 알 방법이 없다.
          vLevel: vByWord.get(lemmaOf(w)) ?? null,
          exampleSentence: w.source_sentence ?? w.example_en,
          baseLearningValue: 0,
          frequencyInChapter: 0,
        }));
      }
    }
  }

  // 5. Phase 11.6 + 11.7 — TextContentProvider 데이터 정합
  //   text 는 위에서 notFound() 로 걸러졌으므로 항상 존재한다 — 목업 폴백이 없다.
  const textContentValue: TextContentData = (() => {
    const content = text.content ?? '';
    const paragraphOffsets = text.paragraph_offsets ?? [];

    const displayTitle = text.chapter_title ?? text.title ?? '';
    const cefr = toCefrLevel(text.cefr_level ?? bookContext?.book.cefr_level ?? null);

    const partial: Partial<LibraryText> = {
      title: displayTitle,
      ...(bookAuthor ? { author: bookAuthor } : {}),
      ...(cefr ? { cefrLevel: cefr } : {}),
      wordCount: text.chapter_word_count ?? 0,
      totalPages: 1,
    };
    const paragraphs = buildParagraphsFromContent(content, paragraphOffsets, chapterWords);
    const curationMetadata = bookContext?.book.curation_metadata;
    const style = illustrationStyle(curationMetadata);
    const illustratedPages = text.library_book_id
      ? resolveReviewedBookIllustrations(text.library_book_id, text.chapter_idx ?? 0, content, createHash('sha256').update(content, 'utf8').digest('hex'), paragraphs, style, curationMetadata)
      : undefined;

    return {
      textId: text.id,
      ownerId: text.user_id,
      libraryBookId: text.library_book_id,
      chapterIdx: text.chapter_idx,
      chapters: bookContext?.chapters.map((c) => ({
        textId: c.textId,
        chapterIdx: c.chapterIdx,
        chapterTitle: c.chapterTitle,
        status: c.status,
      })) ?? [],
      book: bookContext
        ? {
            id: bookContext.book.id,
            title: bookContext.book.title,
            author: bookContext.book.author,
            cefrLevel: bookContext.book.cefr_level,
          }
        : null,
      currentChapterStatus: text.status ?? 'not_started',
      bookWordSetStats,
      currentChapterWordSet,
      articlePracticeHref,
      articlePractice,
      articleSourceHref,
      articleAttribution,
      allChapterWordSets,
      chapterAudio,
      illustrations,
      illustratedPages,
      illustratedChapterEdges: illustratedPages?.length && text.library_book_id
        ? reviewedIllustratedChapterEdges(text.library_book_id, style)
        : undefined,
      text: partial,
      paragraphs,
      // T-0209 — 복기 근거 문장 결속용 해시 · 번호 표(본문 자체는 다시 싣지 않는다)
      evidenceAnchor: content
        ? {
            hash: contentHash(content),
            map: buildEvidenceSentenceMap(
              content,
              paragraphs.flatMap((p) => p.sentences.map((s) => ({ id: s.id, text: s.parts.map((pt) => pt.text).join('') }))),
            ),
          }
        : null,
    };
  })();

  // Phase 11.16 — WorkspaceBookContext 호출 제거. UnifiedHeader가 page.tsx에서
  // TextContentProvider 데이터 + 페이지 인터랙티브 state를 합쳐 단일 sticky header로 렌더.
  // 계정 경계 — 이 글을 읽은 주인(text.user_id)과 브라우저 신원이 같을 때만 모든 모드를 그린다(reader-viewer-gate)
  return (
    <TextContentProvider value={textContentValue}>
      <ReaderViewerGate ownerId={text.user_id} textId={text.id}>
        <ReadingOpenMarker textId={text.id} ownerId={text.user_id} />
        {(bookContextUnavailable || articleContextUnavailable) && (
          <p
            role="status"
            data-testid={bookContextUnavailable ? 'book-context-unavailable' : 'article-context-unavailable'}
            className="mx-auto m-0 flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 break-keep px-4 pt-2 font-body text-[12.5px] text-[var(--t2)]"
          >
            {bookContextUnavailable
              ? '도서 정보를 불러오지 못했어요 — 본문은 그대로 읽을 수 있어요.'
              : '글 정보(보이스 · 단어장 · 출처)를 불러오지 못했어요 — 본문은 그대로 읽을 수 있어요.'}
            {/* 같은 주소를 다시 연다(쿼리 유지 · 자동 재시도 없음) */}
            <a
              href=""
              data-testid={bookContextUnavailable ? 'book-context-reopen' : 'article-context-reopen'}
              className="inline-flex min-h-[44px] items-center rounded-[var(--r-sm)] px-2 font-display text-[12.5px] font-[600] text-[var(--t1)] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
            >
              다시 열기
            </a>
          </p>
        )}
        {children}
        <BookAttribution attribution={bookAttributionFromMetadata(bookContext?.book.curation_metadata)} />
      </ReaderViewerGate>
    </TextContentProvider>
  );
}
