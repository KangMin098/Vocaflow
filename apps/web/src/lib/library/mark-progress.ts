// apps/web/src/lib/library/mark-progress.ts
// IA G2 — Workspace 진입 시 texts.status 자동 변경 (server action)
//
// 정책 (멱등):
//   not_started → in_progress (자동)
//   in_progress, completed, extracted, conquered → 변경 없음

'use server';

import { createClient } from '@/lib/supabase/server';

export async function markChapterStarted(textId: string): Promise<void> {
  const client = await createClient();

  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) return;

  // 멱등 — not_started만 in_progress로 (status 조건 WHERE)
  const { error } = await client
    .from('texts')
    .update({ status: 'in_progress', updated_at: new Date().toISOString() })
    .eq('id', textId)
    .eq('user_id', user.id)
    .eq('status', 'not_started');

  if (error) {
    console.error('[markChapterStarted] failed:', error.message);
  }
}


/** Browser-displayed owned entry only. RSC/prefetch must keep using markChapterStarted. */
export async function markTextOpened(textId: string, expectedOwnerId: string): Promise<void> {
  try {
    const openedAt = new Date().toISOString();
    const client = await createClient();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user || user.id !== expectedOwnerId) return;
    const userId = user.id;
    const { error } = await client.from('texts').update({ last_opened: openedAt }).eq('id', textId).eq('user_id', userId).or(`last_opened.is.null,last_opened.lt.${openedAt}`);
    if (error) console.error('[markTextOpened] failed:', error.message);
  } catch {
    // Recency is best-effort: a failed entry observation must not block the reader or retry a write.
    console.error('[markTextOpened] failed');
  }
}
