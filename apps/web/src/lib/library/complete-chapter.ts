// apps/web/src/lib/library/complete-chapter.ts
// Phase 11.10 G3 — chapter 완료 처리 (server action, 멱등)

'use server';

import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export interface CompleteChapterResult {
  ok: boolean;
  alreadyCompleted: boolean;
  nextChapterTextId: string | null;
  bookCompleted: boolean;
}

export async function completeChapter(textId: string): Promise<CompleteChapterResult> {
  const client = (await createClient()) as unknown as SupabaseClient;

  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      alreadyCompleted: false,
      nextChapterTextId: null,
      bookCompleted: false,
    };
  }

  const userId = user.id;
  const { data: current, error: currentError } = await client
    .from('texts')
    .select('id, library_book_id, user_book_group_id, chapter_idx, status')
    .eq('id', textId)
    .eq('user_id', userId)
    .maybeSingle();

  if (currentError || !current) {
    return {
      ok: false,
      alreadyCompleted: false,
      nextChapterTextId: null,
      bookCompleted: false,
    };
  }

  const c = current as {
    id: string;
    library_book_id: string | null;
    user_book_group_id: string | null;
    chapter_idx: number | null;
    status: string;
  };

  // conquered 도 완료다 — completed 로 덮어 내리지 않고, 도서 완료 산입은 아래처럼 completed 만 센다.
  const isDone = (s: string) => s === 'completed' || s === 'conquered';
  const alreadyCompleted = isDone(c.status);

  if (!alreadyCompleted) {
    const { data: updatedRows, error } = await client
      .from('texts')
      .update({
        status: 'completed',
        progress_percent: 100,
        updated_at: new Date().toISOString(),
      })
      .eq('id', textId)
      .eq('user_id', userId)
      .select('id');

    if (error || !Array.isArray(updatedRows) || updatedRows.length !== 1 || updatedRows[0]?.id !== textId) {
      console.error('[completeChapter] update failed:', error?.message ?? 'updated row not confirmed');
      return {
        ok: false,
        alreadyCompleted: false,
        nextChapterTextId: null,
        bookCompleted: false,
      };
    }
  }

  const siblingKey = c.library_book_id ? 'library_book_id' : c.user_book_group_id ? 'user_book_group_id' : null;
  const siblingId = c.library_book_id || c.user_book_group_id;
  if (!siblingKey || !siblingId) {
    return { ok: true, alreadyCompleted, nextChapterTextId: null, bookCompleted: false };
  }

  const { data: siblings, error: siblingsError } = await client
    .from('texts')
    .select('id, chapter_idx, status')
    .eq('user_id', userId)
    .eq(siblingKey, siblingId)
    .order('chapter_idx', { ascending: true });

  // 조회 실패를 빈 목록으로 삼키면 every() 가 true 가 돼 도서 완료를 오보한다.
  // 완료 기록 자체는 성공했으므로 ok 는 유지하고 도서 판정만 보류한다.
  if (siblingsError) {
    console.error('[completeChapter] siblings query failed:', siblingsError.message);
    return { ok: true, alreadyCompleted, nextChapterTextId: null, bookCompleted: false };
  }

  const allChapters = (siblings ?? []) as Array<{
    id: string;
    chapter_idx: number;
    status: string;
  }>;

  if (allChapters.length === 0 || !allChapters.some((s) => s.id === textId)) {
    return { ok: true, alreadyCompleted, nextChapterTextId: null, bookCompleted: false };
  }

  const nextChapter = allChapters.find(
    (s) => s.id !== textId && (s.status === 'not_started' || s.status === 'in_progress' || s.status === 'extracted'),
  );

  const allCompleted = allChapters.every(
    (s) => s.id === textId || s.status === 'completed',
  );

  return {
    ok: true,
    alreadyCompleted,
    nextChapterTextId: nextChapter?.id ?? null,
    bookCompleted: allCompleted,
  };
}
