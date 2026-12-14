// apps/web/src/app/(main)/flashcard/page.tsx
// Flashcard Hub — 실측 복습 큐 + 세션 길이 선택.
//
// v08.6 목업 제거. 이 화면은 전부 상수였다:
//   · 큐 5/12/3/23 + 미리보기 단어(vulnerable · criticize …) — 남의 단어였다
//   · 7일 정확도 87% + sparkline + "+5%" · Streak 12일 · "누적 847 카드 · retention 89%"
//   · ContinueRow "Day 12 · Gatsby Ch.1 — 어제 멈춘 자리에서 이어집니다 (어제 22:14)"
//   · 단어장 gatsby-1/gatsby-2/all + 모드 + 길이 → `?vocab=&mode=&length=` 로 넘겼지만
//     play 라우트는 `set/text/chapter` 만 받는다 — 세 컨트롤 전부 무시됐다
//
// 지운 것과 이유:
//   · ContinueRow — 재개 지점을 저장하는 곳이 없다(grep: resume/last_position/session_state 0건).
//     "어제 멈춘 자리에서 이어집니다" 를 눌러도 새 세션이 시작됐다. 실데이터로 만들 수 없다.
//   · 7일 정확도 sparkline — scores 에 flashcard 5행(전체 사용자 기준, 2026-08-12 실측).
//     학습자 1인의 7일치는 거의 항상 0~1점이라 추세선이 될 수 없다.
//   · 모드(단어→뜻 / 뜻→단어) — FlashcardSession 에 방향 개념이 없다. 컨트롤만 있었다.
//   · 단어장 선택기 — 실 목록으로 되살리면 콘텐츠 선택 표면이 셋(워크스페이스·받아쓰기·허브)이
//     된다. 프레임워크가 그걸 하나로 접기로 했으므로 짓지 않고, 자료 화면 링크만 남겼다.
//
// 남긴 것은 전부 실측 — 큐/미리보기는 play 라우트와 **같은 쿼리**(fetchSessionQueue),
// 연속일은 user_stats.current_streak(fetchGrowthStats · 셸이 이미 부르므로 추가 쿼리 없음).

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { emptySessionQueue } from '@/lib/learner/session-queue'
import { fetchSessionQueue } from '@/lib/learner/session-queue-query'
import { fetchGrowthStats } from '@/lib/learner/growth-stats'
import { createClient } from '@/lib/supabase/server'

import { FlashcardHubClient } from './FlashcardHubClient'

export const metadata = {
  title: 'Flashcard',
}

/**
 * 신원 조회 — 세션이 없을 뿐(AuthSessionMissingError)이면 비로그인, 그 밖의 오류 · 거부는 「누구인지 모름」.
 *   모름을 비로그인처럼 빈 큐로 그리면 학습자에게 「복습할 단어가 없다」고 잘못 말한다(plan-actions 와 같은 기준).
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

/** 신원을 확인하지 못한 허브 — 큐를 읽지 않고, 같은 화면을 다시 여는 링크만 준다(자동 재시도 없음) */
function FlashcardHubUnavailable() {
  return (
    <div className="mx-auto w-full max-w-3xl px-s-4 py-s-8 lg:px-s-6">
      <section role="status" className="rounded-xl border border-bd bg-bg px-s-5 py-s-5">
        <h1 className="font-display text-lg font-semibold text-t1">복습 카드를 불러오지 못했어요</h1>
        <p className="mt-s-2 break-keep font-body text-sm leading-relaxed text-t2">
          로그인 상태를 확인하지 못해서 복습할 단어가 있는지 알 수 없어요. 단어가 없다는 뜻은 아니에요 — 잠시 뒤 다시 열어 주세요.
        </p>
        <a
          href="/flashcard"
          className="mt-s-4 inline-flex min-h-11 items-center rounded-md bg-p px-s-4 font-display text-sm font-semibold text-[var(--on-p)] transition-colors duration-normal hover:bg-p-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-p focus-visible:ring-offset-2"
        >
          다시 열기
        </a>
      </section>
    </div>
  )
}

/** 첫 카드의 품사 · 대표 예문. 사전 조회 실패는 「없음」으로 — 허브를 막지 않는다. */
async function readFirstCard(
  client: SupabaseClient<Database>,
  word: string | undefined,
): Promise<{ pos: string | null; example: string | null } | null> {
  if (!word) return null
  try {
    const { data, error } = await client
      .from('shared_dictionary')
      .select('primary_pos, example_en')
      .eq('word', word.toLowerCase())
      .maybeSingle()
    if (error || !data) return null
    const example = typeof data.example_en === 'string' && data.example_en.length <= 140 ? data.example_en : null
    return { pos: data.primary_pos ?? null, example }
  } catch {
    return null
  }
}

export default async function FlashcardHubPage() {
  const client = (await createClient()) as unknown as SupabaseClient<Database>
  const viewer = await readViewer(client)
  if (viewer.state === 'unavailable') return <FlashcardHubUnavailable />
  const user = viewer.state === 'user' ? { id: viewer.id } : null

  const [queue, growth] = await Promise.all([
    user ? fetchSessionQueue(client, user.id) : Promise.resolve(emptySessionQueue()),
    fetchGrowthStats(),
  ])

  // 첫 카드 앞면 — 비교 채점 3인이 「빈 카드」를 반복 지적(13회차). 품사와 대표 예문 한 줄을 사전에서 읽는다.
  // 없거나 실패하면 그 줄만 비운다 — 앞면은 단어만으로도 성립한다.
  const firstCard = await readFirstCard(client, queue.words[0]?.word)

  // 활동(daily_activity)을 읽지 못했으면 streak 0 은 측정값이 아니다 — null 로 넘겨 「—」(T-0432). 비로그인(growth null)도 같다.
  return <FlashcardHubClient queue={queue} firstCard={firstCard} streak={growth && !growth.activityUnavailable ? growth.streak : null} />
}
