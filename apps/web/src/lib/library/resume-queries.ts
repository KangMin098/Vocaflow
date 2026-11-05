// apps/web/src/lib/library/resume-queries.ts
// IA G0 — BookVault 학습 재개 로직
//
// 우선순위:
// 1. in_progress / extracted chapter (가장 낮은 chapter_idx)
// 2. not_started 중 가장 낮은 chapter_idx
// 3. 모두 completed → 가장 낮은 chapter_idx (다시 읽기)
// 4. 책 자체 미enroll → null (호출자가 미리보기로 redirect)
// 5. T-0408 — 조회 실패 · 예외 → { unavailable: true } (모름). null(미enroll)로 접지 않는다 —
//    접으면 이미 읽던 학습자에게 등록 CTA 가 보이고, 멱등 enroll RPC 가 1장 id 를 돌려줘 이어 읽기 위치를 잃는다.

import type { SupabaseClient } from '@supabase/supabase-js';

export interface ResumeTarget {
  textId: string;
  chapterIdx: number;
  chapterTitle: string | null;
  status: 'in_progress' | 'not_started' | 'completed';
}

/** 조회 실패 — 등록 여부를 모른다 */
export interface ResumeUnavailable {
  unavailable: true;
}

export function isResumeUnavailable(v: ResumeTarget | ResumeUnavailable | null): v is ResumeUnavailable {
  return v !== null && 'unavailable' in v;
}

interface TextRow {
  id: string;
  chapter_idx: number;
  chapter_title: string | null;
  status: string;
}

/**
 * 사용자가 특정 도서를 학습 재개할 다음 chapter의 texts.id 결정.
 * @returns ResumeTarget (다음 학습 대상) | null (책 미enroll — 행 0개) | ResumeUnavailable (조회 실패 · 예외)
 */
export async function getResumeTarget(
  client: SupabaseClient,
  userId: string,
  libraryBookId: string,
): Promise<ResumeTarget | ResumeUnavailable | null> {
  let data: unknown;
  let error: { message: string } | null;
  try {
    ({ data, error } = await client
      .from('texts')
      .select('id, chapter_idx, chapter_title, status')
      .eq('user_id', userId)
      .eq('library_book_id', libraryBookId)
      .order('chapter_idx', { ascending: true }));
  } catch {
    return { unavailable: true };
  }

  if (error) {
    console.error('[getResumeTarget] failed:', error.message);
    return { unavailable: true };
  }

  const rows = (data ?? []) as TextRow[];

  if (rows.length === 0) return null;

  // 단어 추출은 독서 완료가 아니다 — reading-lifecycle과 같은 읽던 장으로 재개한다.
  const inProgress = rows.find((r) => r.status === 'in_progress' || r.status === 'extracted');
  if (inProgress) {
    return {
      textId: inProgress.id,
      chapterIdx: inProgress.chapter_idx,
      chapterTitle: inProgress.chapter_title,
      status: 'in_progress',
    };
  }

  const notStarted = rows.find((r) => r.status === 'not_started');
  if (notStarted) {
    return {
      textId: notStarted.id,
      chapterIdx: notStarted.chapter_idx,
      chapterTitle: notStarted.chapter_title,
      status: 'not_started',
    };
  }

  const first = rows[0]!;
  return {
    textId: first.id,
    chapterIdx: first.chapter_idx,
    chapterTitle: first.chapter_title,
    status: 'completed',
  };
}
