// apps/web/src/app/start/page.tsx
// `/start` 입장·배치(지시함 ⑫) — 누가 배우나 → 지금까지 → 칸 찾기 → 확인 토막 → 결과.
// 서버는 읽기만 한다: 기존 /diagnostic 문항 은행(base_v_level) · 칸별 토막(loadRungExcerpts) · 칸별 공급 실측(loadCurriculum).
// 못 읽은 부분은 화면이 「준비 중」으로 정직하게 보인다. 저장은 화면의 「시작」 → actions.ts 에서만.
import type { Metadata } from 'next'

import { StartFlow, type StartRung } from '@/components/start/StartFlow'
import { RUNG_LEVELS } from '@/lib/curriculum/bands'
import { pickExcerpt, tokenize, type RungExcerpt } from '@/lib/curriculum/excerpt'
import { loadCurriculum, loadRungExcerpts } from '@/lib/curriculum/load'
import { ASSET_LABEL, SUPPLY_ASSETS } from '@/lib/curriculum/readiness'
import { openForRungs } from '@/lib/curriculum/start-open'
import type { PlacementItem } from '@/lib/learner/placement'
import { filterPlacementItems, regularStems, type DictInfo } from '@/lib/learner/placementBank'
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

/** 문항 낱말 + 뿌리 후보의 사전 정보. 굴절 주인(inflected_forms 에 그 낱말을 가진 표제어)까지 읽는다. 실패하면 null. */
async function loadItemDict(db: ReturnType<typeof createAdminClient>, words: string[]): Promise<Map<string, DictInfo> | null> {
  const cand = [...new Set(words.flatMap((w) => [w.toLowerCase(), ...regularStems(w)]))]
  if (cand.length === 0) return new Map()
  const toInfo = (r: Record<string, unknown>): DictInfo | null => {
    const word = typeof r['word'] === 'string' ? (r['word'] as string).toLowerCase() : null
    if (!word) return null
    const forms = Array.isArray(r['inflected_forms'])
      ? (r['inflected_forms'] as unknown[]).flatMap((f) => (typeof f === 'string' ? [f.toLowerCase()] : []))
      : []
    const mk = r['meaning_ko']
    return {
      word,
      hasMeaning: typeof mk === 'string' && mk.trim() !== '',
      inflectedForms: forms,
      baseWord: typeof r['base_word'] === 'string' ? (r['base_word'] as string) : null,
    }
  }
  try {
    const cols = 'word, meaning_ko, base_word, inflected_forms'
    const [a, b] = await Promise.all([
      db.from('shared_dictionary').select(cols).in('word', cand),
      db.from('shared_dictionary').select(cols).overlaps('inflected_forms', cand),
    ])
    if (a.error || b.error) return null
    const m = new Map<string, DictInfo>()
    for (const r of [...(a.data ?? []), ...(b.data ?? [])] as Record<string, unknown>[]) {
      const d = toInfo(r)
      if (d) m.set(d.word, d)
    }
    return m
  } catch {
    return null
  }
}

/** 미성년 구간용 토막 — age_band 가 kids·all 인 발행 글에서만 고른다(loadRungExcerpts 와 같은 고르기). */
async function loadKidExcerpts(db: ReturnType<typeof createAdminClient>, perLevel = 4, chars = 4000): Promise<RungExcerpt[]> {
  try {
    const perRung = await Promise.all(
      RUNG_LEVELS.map(async (level) => {
        const { data, error } = await db
          .from('library_articles')
          .select('title, content')
          .eq('status', 'published')
          .eq('readable_from_v', level)
          .in('age_band', ['kids', 'all'])
          .order('id')
          .limit(perLevel)
        if (error) return { level, docs: [] }
        const docs = ((data ?? []) as { title: unknown; content: unknown }[]).flatMap((r) => {
          const title = typeof r.title === 'string' ? r.title.trim() : ''
          const body = typeof r.content === 'string' ? r.content.slice(0, chars) : ''
          return title && body.trim() ? [{ title, body }] : []
        })
        return { level, docs }
      }),
    )
    const withDocs = perRung.filter((p) => p.docs.length > 0)
    if (withDocs.length === 0) return []
    const keys = [...new Set(withDocs.flatMap((p) => p.docs.flatMap((d) => tokenize(d.body).flatMap((t) => (t.key ? [t.key] : [])))))]
    const dict = new Map<string, number>()
    for (let i = 0; i < keys.length; i += 300) {
      const { data, error } = await db
        .from('shared_dictionary')
        .select('word, v_level')
        .in('word', keys.slice(i, i + 300))
        .not('v_level', 'is', null)
      if (error) return []
      for (const d of (data ?? []) as { word: unknown; v_level: unknown }[]) {
        const w = typeof d.word === 'string' ? d.word.toLowerCase() : null
        const v = typeof d.v_level === 'number' ? d.v_level : null
        if (w && v !== null && (!dict.has(w) || v < dict.get(w)!)) dict.set(w, v)
      }
    }
    return withDocs.flatMap((p) => {
      const ex = pickExcerpt(p.level, p.docs, dict)
      return ex ? [ex] : []
    })
  } catch {
    return []
  }
}

export default async function StartPage() {
  const db = adminOrNull()
  const [rawItems, excerpts, kidExcerpts, curriculum, userRes] = await Promise.all([
    db ? loadItems(db) : Promise.resolve([]),
    db ? loadRungExcerpts(db) : Promise.resolve([]),
    db ? loadKidExcerpts(db) : Promise.resolve([]),
    db ? loadCurriculum(db) : Promise.resolve(null),
    (async () => {
      try {
        return (await (await createClient()).auth.getUser()).data.user
      } catch {
        return null
      }
    })(),
  ])

  // 사전으로 확인할 수 없으면 낱말 확인을 하지 않는다(거르지 않은 문항을 보이지 않는다)
  const dict = db && rawItems.length ? await loadItemDict(db, rawItems.map((i) => i.word)) : null
  const items = dict
    ? { minor: filterPlacementItems(rawItems, dict, 'middle'), general: filterPlacementItems(rawItems, dict, 'general') }
    : { minor: [], general: [] }

  // 그 칸에서 지금 열린 것 — 발행 수 실측이 있는 자산만, 많은 순 세 가지.
  //   그 칸이 0이면 바로 위 첫 공급 칸을 「V1 글」처럼 칸을 밝혀 보인다(start-open.ts).
  const openBy = openForRungs(
    (curriculum?.rungs ?? []).map((r) => ({
      level: r.level,
      items: r.supply ? SUPPLY_ASSETS.map((a) => ({ label: ASSET_LABEL[a], count: r.supply![a].published })) : null,
    })),
  )
  const rungs: StartRung[] = (curriculum?.rungs ?? []).map((r) => ({
    level: r.level,
    name: r.cardName ?? r.capability,
    open: openBy.get(r.level) ?? null,
  }))

  return (
    <main className="min-h-dvh bg-[var(--bg)] text-[var(--t1)]">
      <StartFlow items={items} excerpts={excerpts} kidExcerpts={kidExcerpts} rungs={rungs} signedIn={!!userRes} />
    </main>
  )
}
