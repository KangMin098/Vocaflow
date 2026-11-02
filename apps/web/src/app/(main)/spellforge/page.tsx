// apps/web/src/app/(main)/spellforge/page.tsx
// SpellForge Hub — 실측 철자 큐 + 실제 기록.
//
// v08.6 목업 제거. 이 화면도 전부 상수였다:
//   · 큐 4/12/2/18 + 미리보기 단어 · IME 정확도 92% + sparkline + "+4%"
//   · 최고 점수 1,240 + 최근 기록 3행 — 실측 결과 scores 에 spellforge **0행**이었다.
//     즉 한 번도 만들어진 적 없는 기록을 "오늘 920점" 으로 보여주고 있었다.
//   · ContinueRow "어제 라운드 · 정확도 90% (어제 21:08)" — 재개 저장소가 없다
//   · 단어장/모드/난이도 → `?vocab=&mode=&difficulty=` 로 넘겼지만 play 라우트는
//     `set/text/chapter` 만 받는다. 세 컨트롤 전부 무시됐다.
//
// 지운 컨트롤이 왜 되살릴 수 없었나 (코드 확인):
//   · 모드(뜻→철자 / 발음→철자) — SpellForge 의 실제 모드는 useTypingMode 의
//     realtime·delayed·blind(피드백 시점)다. 뜻/발음 방향이라는 개념 자체가 없다.
//   · 난이도(쉬움·보통·어려움) — 'difficulty' 는 spellforge 코드에 0건.
//     난이도는 adaptiveDifficulty.recommendMode 가 정확도로 **자동** 추천한다.
//   · "힌트 -20점" — 점수 감점은 없다. 힌트는 FSRS 등급을 내린다(rating-mapper).
//
// 남긴 것은 전부 실측 — 큐는 play 라우트와 같은 쿼리(fetchSessionQueue ·
// spellforge/hub-words 도 같은 fetchStudyVocabularies 를 쓴다), 기록은 scores 실조회.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { emptySessionQueue } from '@/lib/learner/session-queue'
import { fetchSessionQueue } from '@/lib/learner/session-queue-query'
import { fetchBestScore, fetchRecentScores } from '@/lib/scores/recent'
import { createClient } from '@/lib/supabase/server'

import { SpellForgeHubClient } from './SpellForgeHubClient'

export const metadata = {
  title: 'SpellForge',
}

/**
 * 신원 조회 — 세션이 없을 뿐(AuthSessionMissingError)이면 비로그인, 그 밖의 오류 · 거부는 「누구인지 모름」.
 *   모름을 비로그인처럼 빈 큐 · 빈 기록으로 그리면 학습자에게 「연습할 단어 · 기록이 없다」고 잘못 말한다(plan-actions 와 같은 기준).
 */
async function readViewer(client: SupabaseClient<Database>): Promise<{ state: 'user'; id: string } | { state: 'guest' } | { state: 'unavailable' }> {
  try {
    const { data, error } = await client.auth.getUser()
    if (error && error.name !== 'AuthSessionMissingError') return { state: 'unavailable' }
    return data.user ? { state: 'user', id: data.user.id } : { state: 'guest' }
  } catch {
    return { state: 'unavailable' }
  }
}

/** 신원을 확인하지 못한 허브 — 큐 · 기록을 읽지 않고, 같은 화면을 다시 여는 링크만 준다(자동 재시도 없음) */
function SpellForgeHubUnavailable() {
  return (
    <div className="mx-auto w-full max-w-3xl px-s-4 py-s-8 lg:px-s-6">
      <section role="status" className="rounded-xl border border-bd bg-bg px-s-5 py-s-5">
        <h1 className="font-display text-lg font-semibold text-t1">철자 연습을 불러오지 못했어요</h1>
        <p className="mt-s-2 break-keep font-body text-sm leading-relaxed text-t2">
          로그인 상태를 확인하지 못해서 연습할 단어와 기록을 알 수 없어요. 단어나 기록이 없다는 뜻은 아니에요 — 잠시 뒤 다시 열어 주세요.
        </p>
        <a
          href="/spellforge"
          className="mt-s-4 inline-flex min-h-11 items-center rounded-md bg-p px-s-4 font-display text-sm font-semibold text-[var(--on-p)] transition-colors duration-normal hover:bg-p-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-p focus-visible:ring-offset-2"
        >
          다시 열기
        </a>
      </section>
    </div>
  )
}

export default async function SpellForgeHubPage() {
  const client = (await createClient()) as unknown as SupabaseClient<Database>
  const viewer = await readViewer(client)
  if (viewer.state === 'unavailable') return <SpellForgeHubUnavailable />
  const user = viewer.state === 'user' ? { id: viewer.id } : null

  if (!user) {
    return <SpellForgeHubClient queue={emptySessionQueue()} recent={[]} best={null} />
  }

  const [queue, recent, best] = await Promise.all([
    fetchSessionQueue(client, user.id),
    fetchRecentScores(client, user.id, 'spellforge'),
    fetchBestScore(client, user.id, 'spellforge'),
  ])

  return <SpellForgeHubClient queue={queue} recent={recent} best={best} />
}
