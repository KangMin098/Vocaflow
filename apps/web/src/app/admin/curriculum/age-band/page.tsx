// apps/web/src/app/admin/curriculum/age-band/page.tsx
// 커리큘럼 — 연령 적합성 판정 대기열(구간 설계 ⑦-1 · ③-7). 자산별 탭에서 `age_band IS NULL` 인 행 수와 앞 50건을 본다.
// 조회 전용(판정 쓰기는 이번 범위 밖 — 대량 판정은 별도 작업). 열을 못 읽으면 「컬럼 적용 대기」.

import type { SupabaseClient } from '@supabase/supabase-js'
import { Baby } from 'lucide-react'
import Link from 'next/link'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { PlayAgeBandQueue } from '@/components/admin/PlayAgeBandQueue'
import { loadAdminPlayPipeline } from '@/lib/admin/play-pipeline'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata = { title: '연령 적합성 판정 — everyEn Admin' }
export const dynamic = 'force-dynamic'

const TABS = [
  { key: 'book', label: '도서', table: 'library_books', published: (q: Q) => q.eq('status', 'published'), level: 'readable_from_v' },
  { key: 'article', label: '짧은 글', table: 'library_articles', published: (q: Q) => q.eq('status', 'published'), level: 'readable_from_v' },
  { key: 'word_set', label: '단어장', table: 'shared_word_sets', published: (q: Q) => q.eq('is_published', true), level: 'set_learn_v' },
  { key: 'comic', label: '만화', table: 'pd_comic_issues', published: (q: Q) => q.eq('status', 'published'), level: 'readable_from_v' },
] as const

// PostgREST 빌더 — 여기서는 eq/is/order/limit 만 쓴다.
type Q = ReturnType<ReturnType<SupabaseClient['from']>['select']>

const CHIP =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border px-4 font-display text-[12px] font-[600] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

function AgeBandTabs({ active }: { active: string }) {
  return <nav aria-label="자산" className="mb-6 flex flex-wrap gap-2">{[...TABS, { key: 'play', label: 'Play 자산' }].map(tab => <Link key={tab.key} href={`/admin/curriculum/age-band?asset=${tab.key}`} aria-current={tab.key === active ? 'page' : undefined} className={`${CHIP} ${tab.key === active ? 'border-[var(--p)] bg-[var(--p-light)] text-[var(--t1)]' : 'border-[var(--bd)] text-[var(--t2)] hover:bg-[var(--bg2)]'}`}>{tab.label}</Link>)}</nav>
}

export default async function AdminCurriculumAgeBandPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
} = {}) {
  await requireAdmin('/admin/curriculum/age-band')
  const raw = Array.isArray(searchParams?.asset) ? searchParams?.asset[0] : searchParams?.asset
  if (raw === 'play') {
    const play = await loadAdminPlayPipeline(createAdminClient() as unknown as SupabaseClient)
    return <><AdminPageHeader icon={Baby} title="연령 적합성 판정" description="Play 명세·그림·음성·활동 맥락의 아이 적합성" /><AdminScreenHelp screen="curriculum-age-band" tab="Play 자산" className="-mt-3 mb-6"/><AgeBandTabs active="play"/><PlayAgeBandQueue drafts={play.drafts} available={play.draftsAvailable}/></>
  }
  const tab = TABS.find((t) => t.key === raw) ?? TABS[0]
  const db = createAdminClient() as unknown as SupabaseClient

  let state: { kind: 'ok'; total: number; publishedTotal: number | null; rows: { id: string; title: string; level: number | null }[] } | { kind: 'missing' }
  try {
    const all = await db.from(tab.table).select('id', { count: 'exact' }).is('age_band', null).limit(0)
    if (all.error || typeof all.count !== 'number') throw all.error ?? new Error('count 없음')
    const pub = await tab.published(db.from(tab.table).select('id', { count: 'exact' })).is('age_band', null).limit(0)
    const list = await tab
      .published(db.from(tab.table).select(`id, title, ${tab.level}`))
      .is('age_band', null)
      .order(tab.level, { ascending: true, nullsFirst: false })
      .limit(50)
    if (list.error) throw list.error
    state = {
      kind: 'ok',
      total: all.count,
      publishedTotal: typeof pub.count === 'number' && !pub.error ? pub.count : null,
      rows: ((list.data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
        id: String(r['id']),
        title: typeof r['title'] === 'string' ? r['title'] : '(제목 없음)',
        level: typeof r[tab.level] === 'number' ? (r[tab.level] as number) : null,
      })),
    }
  } catch {
    state = { kind: 'missing' }
  }

  return (
    <>
      <AdminPageHeader icon={Baby} title="연령 적합성 판정" description="age_band 미판정(NULL) 대기열 — 자산별 · 조회 전용" />
      <AdminScreenHelp screen="curriculum-age-band" className="-mt-3 mb-6" />
      <AgeBandTabs active={tab.key}/>

      {state.kind === 'missing' ? (
        <p className="rounded-[var(--r-md)] border border-dashed border-[var(--bd)] p-5 font-body text-[14px] text-[var(--t2)]">
          컬럼 적용 대기 — <code>{tab.table}.age_band</code> 를 읽지 못했습니다.
        </p>
      ) : (
        <>
          <p className="mb-4 font-body text-[13px] text-[var(--t1)]">
            미판정 {state.total.toLocaleString('ko-KR')}건 · 그중 발행분 {state.publishedTotal === null ? '—' : state.publishedTotal.toLocaleString('ko-KR')}건. 아래는 발행분 앞 50건(낮은 칸부터).
          </p>
          {state.rows.length === 0 ? (
            <p className="font-body text-[14px] text-[var(--t2)]">발행분 중 미판정이 없습니다.</p>
          ) : (
            <ul className="divide-y divide-[var(--bd)] rounded-[var(--r-md)] border border-[var(--bd)]">
              {state.rows.map((r) => (
                <li key={r.id} className="flex gap-3 px-3 py-2 font-body text-[13px]">
                  <span className="w-10 shrink-0 font-mono text-[var(--t2)]">{r.level === null ? '—' : `V${r.level}`}</span>
                  <span className="break-keep text-[var(--t1)]">{r.title}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
