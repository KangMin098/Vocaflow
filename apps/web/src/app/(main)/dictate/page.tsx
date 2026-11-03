// apps/web/src/app/(main)/dictate/page.tsx
// Dictation Hub — /dictate
//
// ── 2026-09-06 — 이 파일이 서버 컴포넌트가 됐다 ────────────────────────
// 이 파일이 `'use client'` 였던 이유는 없었다(그냥 클라이언트 컴포넌트 하나를 감싸고
// 있었다). 그런데 그 한 줄 때문에 **서버가 그리는 것이 하나도 없었고**, 하이드레이션
// 뒤에 `DictationHubClient` 가 페처 5종을 불러 브라우저 데이터 요청이 **15건**이었다 —
// 학습자 화면 중 가장 많았다. 조회는 전부 `lib/dictation/hub-query.ts` 로 내렸다.
//
// ⚠️ 실패를 빈 상태로 내리지 않는다 — `failed` 를 그대로 넘겨 화면이
//    「못 불러왔어요 + 다시 시도」를 말한다(CONVENTIONS 「조용한 실패」).

import { redirect } from 'next/navigation'

import { Screen } from '@/components/ui/ios'
import { DictationHubClient } from '@/components/dictation/DictationHubClient'
import { loadDictationHubData } from '@/lib/dictation/hub-query'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

/** 세션 없음(오류 없음 · AuthSessionMissingError)만 비로그인. 그 밖의 오류 · 거부는 unavailable(저장소 공통 판정 — flashcard · scripts 와 같다). */
async function readIdentity(supabase: Awaited<ReturnType<typeof createClient>>): Promise<{ state: 'user'; id: string } | { state: 'signed_out' } | { state: 'unavailable' }> {
  try {
    const { data, error } = await supabase.auth.getUser()
    if (error && error.name !== 'AuthSessionMissingError') return { state: 'unavailable' }
    return data.user ? { state: 'user', id: data.user.id } : { state: 'signed_out' }
  } catch {
    return { state: 'unavailable' }
  }
}

/**
 * 신원 조회 실패(T-0470) — 세션 없음이 아니라 「누구인지 지금 확인하지 못함」. 로그인으로 보내지 않고, 개인 기록도 읽지 않는다.
 * 다시 열기는 학습자가 직접 누르는 기본 링크다(자동 재시도 없음).
 */
function IdentityUnavailable({ reopenHref }: { reopenHref: string }) {
  return (
    <div className="mx-auto flex max-w-[480px] flex-col items-center gap-s-3 px-s-4 py-s-16 text-center" data-testid="identity-unavailable">
      <h1 className="sr-only">받아쓰기</h1>
      <div role="alert" className="flex flex-col items-center gap-s-2">
        <h2 className="break-keep font-editorial text-[24px] font-[500] leading-snug tracking-[-0.015em] text-t1">로그인 상태를 확인하지 못했어요</h2>
        <p className="break-keep font-body text-sm text-t2">로그아웃된 것이 아니에요. 받아쓰기 기록은 그대로예요. 잠시 뒤 다시 열어 주세요.</p>
      </div>
      <a
        href={reopenHref}
        className="inline-flex min-h-[44px] items-center rounded-md bg-bg2 px-s-4 font-display text-[13px] font-semibold text-t1 no-underline transition-colors duration-normal hover:bg-bg3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        다시 열기
      </a>
    </div>
  )
}

export default async function DictationHubPage() {
  const supabase = await createClient()
  const identity = await readIdentity(supabase)
  // 신원을 확인하지 못했으면 로그인으로 튕기지 않는다(로그아웃이 아니다) — 정직한 안내 + 다시 열기.
  if (identity.state === 'unavailable') return <IdentityUnavailable reopenHref="/dictate" />

  // 미들웨어(`lib/auth/protected-routes`)가 이미 막지만, 화면이 스스로도 막는다 —
  // 이 화면은 개인 학습 이력만 그리므로 세션 없이 도달하면 빈 화면이 된다.
  if (identity.state === 'signed_out') redirect('/login?next=%2Fdictate')
  const user = { id: identity.id }

  const data = await loadDictationHubData(supabase, user.id)

  return (
    <Screen width="content" background="bg2" padX="md">
      <DictationHubClient data={data} viewerId={user.id} />
    </Screen>
  )
}
