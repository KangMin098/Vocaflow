// apps/web/src/app/(main)/library/vocab/page.tsx
//
// /library/vocab — 공용 단어장 (실 데이터 · Supabase shared_word_sets).
// Server Component: 게시된 세트 + 현재 사용자 구독 상태 fetch → 클라이언트 그리드로 전달.

import { rungForVLevel } from '@vocaflow/library-pipeline/vocab-brand'

import { Capsule } from '@/components/ui/ios'
import { LibraryBrowseFrame } from '@/components/library/LibraryBrowseFrame'
import { VocabSetGrid } from '@/components/library/vocab/VocabSetGrid'
import { VocabSeriesHeader } from '@/components/library/vocab/VocabSeriesHeader'
import { createClient } from '@/lib/supabase/server'
import {
  fetchPublishedSets,
  fetchUserSubscriptions,
  type RecommendedSet,
} from '@/lib/library/vocab/queries'
import { fetchImportPendingSetIds } from '@/lib/library/vocab/import-pending'
import { measureLadderFill } from '@/lib/library/vocab/rung'

export const metadata = {
  title: '공용 단어장',
  description: '함께 만든 어휘 자산 — 큐레이션된 단어 컬렉션을 내 단어장에 추가하세요.',
}

export const dynamic = 'force-dynamic' // 로그인 상태/구독 상태가 사용자별로 다름

/**
 * 신원 조회 — 세션이 없을 뿐(AuthSessionMissingError)이면 비로그인, 그 밖의 오류 · 거부는 「누구인지 모름」(T-0447).
 *   모름을 비로그인처럼 그리면 로그인한 학습자에게 「구독 0 · 미진단」을 말하고 구독 단추가 로그인으로 보낸다.
 */
async function readViewer(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<{ state: 'user'; user: { id: string } } | { state: 'guest' } | { state: 'unavailable' }> {
  try {
    const { data, error } = await supabase.auth.getUser()
    if (error && error.name !== 'AuthSessionMissingError') return { state: 'unavailable' }
    return data.user ? { state: 'user', user: { id: data.user.id } } : { state: 'guest' }
  } catch {
    return { state: 'unavailable' }
  }
}

/** 신원을 확인하지 못한 단어장 — 구독 · 진단 · 추천을 읽지 않고, 같은 화면을 다시 여는 링크만 준다(자동 재시도 없음) */
function LibraryVocabUnavailable() {
  return (
    <div className="mx-auto w-full max-w-3xl px-s-4 py-s-8 lg:px-s-6">
      <section role="status" className="rounded-xl border border-bd bg-bg px-s-5 py-s-5">
        <h1 className="font-display text-lg font-semibold text-t1">공용 단어장을 불러오지 못했어요</h1>
        <p className="mt-s-2 break-keep font-body text-sm leading-relaxed text-t2">
          로그인 상태를 확인하지 못해서 내 구독과 추천을 알 수 없어요. 구독이나 추천이 없다는 뜻은 아니에요 — 잠시 뒤 다시 열어 주세요.
        </p>
        <a
          href="/library/vocab"
          className="mt-s-4 inline-flex min-h-11 items-center rounded-md bg-p px-s-4 font-display text-sm font-semibold text-[var(--on-p)] transition-colors duration-normal hover:bg-p-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-p focus-visible:ring-offset-2"
        >
          다시 열기
        </a>
      </section>
    </div>
  )
}

export default async function LibraryVocabPage() {
  const supabase = await createClient()
  const viewer = await readViewer(supabase)
  if (viewer.state === 'unavailable') return <LibraryVocabUnavailable />
  const user = viewer.state === 'user' ? viewer.user : null

  const [sets, subscribedSet] = await Promise.all([
    fetchPublishedSets(supabase),
    fetchUserSubscriptions(supabase, user?.id ?? null),
  ])
  // 담기 부분 성공(구독 행만 남고 단어 미적재)을 새로고침 뒤에도 가려낸다 — 그리드가 「구독 중」 대신 「다시 담기」를 보인다(import-pending.ts)
  const importPending = await fetchImportPendingSetIds(supabase, user?.id ?? null, sets, subscribedSet)

  // 학습자 V-level + 개인 맞춤 추천 — recommend_word_sets_for_user RPC(진단 V-level/track 기반, 3~5티어).
  //   즉흥 랭킹이 아니라 앱의 정본 추천 엔진 재사용. 미진단이면 추천 없음 → 진단 유도.
  let userVLevel = 0
  let userDiagnosed = false
  let recommended: RecommendedSet[] = []
  // 프로필 · 추천 RPC 조회 **실패**는 「미진단 · 추천 없음」이 아니다 — 그리드가 진단 유도 대신 조회 실패를 말한다(wordvault 허브와 같은 규칙)
  let recommendedFailed = false
  if (user) {
    const { data: profile, error: profileErr } = await supabase
      .from('user_profiles')
      .select('current_v_level, diagnostic_completed_at, v_level_diagnosed_at')
      .eq('user_id', user.id)
      .maybeSingle()
    if (profileErr) recommendedFailed = true
    const p = profile as { current_v_level: number | null; diagnostic_completed_at: string | null; v_level_diagnosed_at: string | null } | null
    userVLevel = p?.current_v_level ?? 0
    // 진단 완료 = 진단 시각이 있거나 V1 이상 (V0 진단자도 진단 완료)
    const diagnosed = !!p?.diagnostic_completed_at && (p?.v_level_diagnosed_at != null || userVLevel > 0)
    userDiagnosed = diagnosed
    if (diagnosed) {
      const { data: recs, error: recErr } = await supabase.rpc('recommend_word_sets_for_user', {
        p_user_id: user.id,
        p_interests: undefined,
      })
      if (recErr) recommendedFailed = true
      recommended = ((recs ?? []) as RecommendedSet[]).filter((r) => r.recommendation_type !== 'fallback')
    }
  }

  const setCount = sets.length
  const totalWords = sets.reduce((sum, s) => sum + s.wordCount, 0)
  // 부분 성공 세트는 그리드의 「내 단어장만」 수와 같게 구독 수에서 뺀다(단어가 없는 구독을 담은 것으로 세지 않는다)
  const subscribedCount = subscribedSet.size - importPending.size

  // 사다리를 **실측 재고에 대 본다.** 계단마다 몇 권인지, 학령 밖이 몇 권인지.
  //   목업이 아니다 — 빈 계단이 있으면 빈 채로 나온다(`measureLadderFill`).
  const ladder = measureLadderFill(sets)
  // 학습자의 계단 — 진단을 마친 사람만. 미진단이면 null 이라 아무 칸도 '지금' 으로 서지 않는다.
  const learnerStep = userVLevel > 0 ? (rungForVLevel(userVLevel)?.step ?? null) : null

  return (
    <LibraryBrowseFrame>
      <div className="flex flex-col gap-3 py-4 sm:gap-5 sm:py-6 md:py-8">
        <VocabSeriesHeader
          fill={ladder}
          learnerStep={learnerStep}
          totalVolumes={setCount}
          totalWords={totalWords}
        />
        {subscribedCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-1">
            <Capsule tone="green" label="구독" value={`${subscribedCount}개`} />
          </div>
        )}

        <VocabSetGrid
          sets={sets}
          subscribedIds={Array.from(subscribedSet)}
          importPendingIds={Array.from(importPending)}
          isLoggedIn={!!user}
          userVLevel={userVLevel}
          userDiagnosed={userDiagnosed}
          recommended={recommended}
          recommendedFailed={recommendedFailed}
        />
      </div>
    </LibraryBrowseFrame>
  )
}
