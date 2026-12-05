// apps/web/src/app/start/page.tsx
// `/start` 입장·배치(지시함 ⑫) — 누가 배우나 → 지금까지 → 칸 찾기 → 확인 토막 → 결과.
// 서버는 읽기만 한다: 기존 /diagnostic 문항 은행(base_v_level) · 칸별 토막(loadRungExcerpts) · 칸별 공급 실측(loadCurriculum).
// 못 읽은 부분은 화면이 「준비 중」으로 정직하게 보인다. 저장은 화면의 「시작」 → actions.ts 에서만.
import type { Metadata } from 'next'

import { StartFlow, type StartRung } from '@/components/start/StartFlow'
import { loadCurriculum, loadRungExcerpts } from '@/lib/curriculum/load'
import { ASSET_LABEL, SUPPLY_ASSETS } from '@/lib/curriculum/readiness'
import type { PlacementItem } from '@/lib/learner/placement'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: '내 칸 찾기',
  description: '누가 배우는지 고르고, 낱말 몇 개와 글 한 토막으로 시작할 칸을 찾습니다.',
  robots: { index: false, follow: true },
}

export const dynamic = 'force-dynamic'

function adminOrNull() {
  try {
    return createAdminClient()
  } catch {
    return null
  }
}

async function loadItems(db: ReturnType<typeof createAdminClient>): Promise<PlacementItem[]> {
  try {
    const { data: test } = await db
      .from('vrl_diagnostic_tests')
      .select('id')
      .eq('is_active', true)
      .eq('test_type', 'base_v_level')
      .limit(1)
      .maybeSingle()
    if (!test) return []
    const { data } = await db
      .from('vrl_diagnostic_questions')
      .select('id, word, target_v_level, display_order')
      .eq('test_id', (test as { id: string }).id)
      .order('display_order', { ascending: true })
    return ((data ?? []) as { id: string; word: string; target_v_level: number | null }[]).flatMap((q) =>
      typeof q.target_v_level === 'number' && q.word ? [{ id: q.id, word: q.word, level: q.target_v_level }] : [],
    )
  } catch {
    return []
  }
}

export default async function StartPage() {
  const db = adminOrNull()
  const [items, excerpts, curriculum, userRes] = await Promise.all([
    db ? loadItems(db) : Promise.resolve([]),
    db ? loadRungExcerpts(db) : Promise.resolve([]),
    db ? loadCurriculum(db) : Promise.resolve(null),
    (async () => {
      try {
        return (await (await createClient()).auth.getUser()).data.user
      } catch {
        return null
      }
    })(),
  ])

  const rungs: StartRung[] = (curriculum?.rungs ?? []).map((r) => ({
    level: r.level,
    name: r.cardName ?? r.capability,
    // 그 칸에서 지금 열린 것 — 발행 수 실측이 있는 자산만, 많은 순 세 가지
    open: r.supply
      ? SUPPLY_ASSETS.map((a) => ({ label: ASSET_LABEL[a], count: r.supply![a].published }))
          .filter((x) => x.count > 0)
          .sort((a, b) => b.count - a.count)
          .slice(0, 3)
      : null,
  }))

  return (
    <main className="min-h-dvh bg-[var(--bg)] text-[var(--t1)]">
      <StartFlow items={items} excerpts={excerpts} rungs={rungs} signedIn={!!userRes} />
    </main>
  )
}
