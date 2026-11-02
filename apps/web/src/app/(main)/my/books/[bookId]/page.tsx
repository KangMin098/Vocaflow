// apps/web/src/app/(main)/my/books/[bookId]/page.tsx
// IA G0 — BookVault 학습 재개 라우트 (server-side redirect)
//
// 흐름:
// 1. 인증 확인 (미인증 → 미리보기 fallback)
// 2. 진도 분석 (resume-queries)
// 3. enroll 상태 → /text/[nextTextId]?mode=read
// 4. 미enroll 상태 → /library/books/[bookId] (미리보기 fallback)

import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { getResumeTarget, isResumeUnavailable } from '@/lib/library/resume-queries';

interface PageProps {
  params: { bookId: string };
}

export default async function MyBookResumePage({ params }: PageProps) {
  const client = (await createClient()) as unknown as SupabaseClient;

  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    redirect(`/library/books/${params.bookId}`);
  }

  const target = await getResumeTarget(client, user.id, params.bookId);

  // 미enroll · 조회 실패 모두 미리보기로 — 미리보기가 다시 읽어 실패면 「확인하지 못함」을 보인다(T-0408)
  if (!target || isResumeUnavailable(target)) {
    redirect(`/library/books/${params.bookId}`);
  }

  redirect(`/text/${target.textId}?mode=read`);
}
