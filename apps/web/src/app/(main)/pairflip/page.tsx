// apps/web/src/app/(main)/pairflip/page.tsx
// PairFlip Hub — Stats + StartScreen 통합 (Flashcard Hub 패턴 정합)
// stats 는 scores(module='pairflip') 서버 집계 → PairFlipHub 주입(기록 없으면 zero).
//
// v06.201 — "이번 판 단어" 를 함께 주입한다.
//   PRACTICE 형제 5개가 두 계보로 갈려 있었다: Flashcard·SpellForge 는 실 큐를 보여주는데
//   WordBlitz·PairFlip 은 **무엇으로 노는지 말하지 않았다**(설명서만 있었다). 어휘 학습
//   플랫폼의 연습 화면에서 단어가 안 보이는 것은 /hub 이 갖고 있던 결함과 같은 것이다.
//
//   ⚠️ 반드시 게임이 **실제로 쓰는** `fetchDuePairs` 를 쓴다. 허브가 별도 쿼리로 세면
//   시작 후 나오는 것과 어긋나고, 그러면 목업을 지우고 새 거짓말을 만든 셈이 된다.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { PairFlipHub } from '@/components/pairflip/PairFlipHub'
import { Screen } from '@/components/ui/ios'
import { fetchDuePairs, PAIRFLIP_MAX_PAIRS } from '@/lib/pairflip/due-pairs'
import { fetchPairFlipStats, PAIRFLIP_STATS_ZERO } from '@/lib/pairflip/stats'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'PairFlip — 짝맞추기 카드 게임',
  description: '영단어와 한글 뜻을 짝지어 매칭하는 카드 게임',
}

/**
 * 신원 조회 — 세션이 없을 뿐(AuthSessionMissingError)이면 비로그인, 그 밖의 오류 · 거부는 「누구인지 모름」(T-0421).
 *   모름을 비로그인처럼 빈 기록 · 빈 풀로 그리면 학습자에게 「기록 · 단어가 없다」고 잘못 말한다(T-0400 · T-0402 와 같은 기준).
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

/** 신원을 확인하지 못한 허브 — 기록 · 풀 · 보유 총수를 읽지 않고, 같은 화면을 다시 여는 링크만 준다(자동 재시도 없음) */
function PairFlipHubUnavailable() {
  return (
    <Screen width="content" background="bg2" padX="md">
      <section role="status" className="mx-auto mt-s-8 w-full max-w-3xl rounded-xl border border-bd bg-bg px-s-5 py-s-5">
        <h1 className="font-display text-lg font-semibold text-t1">짝맞추기를 불러오지 못했어요</h1>
        <p className="mt-s-2 break-keep font-body text-sm leading-relaxed text-t2">
          로그인 상태를 확인하지 못해서 기록과 이번 판 단어를 알 수 없어요. 기록이나 단어가 없다는 뜻은 아니에요 — 잠시 뒤 다시 열어 주세요.
        </p>
        <a
          href="/pairflip"
          className="mt-s-4 inline-flex min-h-11 items-center rounded-md bg-p px-s-4 font-display text-sm font-semibold text-[var(--on-p)] transition-colors duration-normal hover:bg-p-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-p focus-visible:ring-offset-2"
        >
          다시 열기
        </a>
      </section>
    </Screen>
  )
}

export default async function PairFlipHubPage() {
  const client = (await createClient()) as unknown as SupabaseClient<Database>
  const viewer = await readViewer(client)
  if (viewer.state === 'unavailable') return <PairFlipHubUnavailable />
  const user = viewer.state === 'user' ? { id: viewer.id } : null

  const [stats, pairs, ownedTotal] = user
    ? await Promise.all([
        fetchPairFlipStats(client, user.id),
        fetchDuePairs(client, user.id, PAIRFLIP_MAX_PAIRS),
        // 보유 총수는 따로 센다 — 위 조회는 PAIRFLIP_MAX_PAIRS(10)로 잘린 풀이다.
        client
          .from('vocabularies')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .then((r): number | null => (r.error || r.count == null ? null : r.count)), // T-0417 — 읽지 못한 총수는 0 이 아니다
      ])
    : [PAIRFLIP_STATS_ZERO, [], 0]

  return (
    <Screen width="content" background="bg2" padX="md">
      <PairFlipHub
        stats={stats}
        poolWords={pairs.map((p) => ({ en: p.word, ko: p.meaning }))}
        ownedTotal={ownedTotal}
      />
    </Screen>
  )
}
