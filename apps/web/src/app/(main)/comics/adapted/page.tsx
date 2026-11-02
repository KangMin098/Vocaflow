// apps/web/src/app/(main)/comics/adapted/page.tsx
//
// /comics — 만화 (사이드바 Scripts 그룹의 최상위 메뉴).
// 설계: docs/CCP_LIBRARY_INTEGRATION.md — 만화는 새 장르가 아니라 "같은 책의 다른 표현형(Expression)"이라
// 데이터는 library_books 에 앵커된 채, 탐색 UI 에서만 독립 코너로 제시한다.
// 위치는 /library 하위 탭 → 최상위 메뉴로 승격(사용자 결정 2026-08-09). 데이터 축은 그대로.
//
// 진도(comic_read_progress)와 등록(texts)은 축이 다르다:
//   · 등록 = 부모 도서 등록 여부 → 리더 라우트(/text/[id]/comic) 진입 가능 여부
//   · 진도 = 만화 컷 위치 → "이어서 보기". 챕터 완료(texts.status)와 분리 회계(설계서 R1).

import type { SupabaseClient } from '@supabase/supabase-js'

import { AreaHero } from '@/components/layout/AreaHero'
import { MATERIAL_TONE } from '@/lib/design/tone'
import { LibraryBrowseFrame } from '@/components/library/LibraryBrowseFrame'
import { ComicsTabs } from '@/components/comic/ComicsTabs'
import { createClient } from '@/lib/supabase/server'
import { fetchComicCatalogResult } from '@/lib/comic/catalog'
import {
  ComicsBrowser,
  type ComicBrowseItem,
} from '@/components/library/browse/ComicsBrowser'

export const metadata = {
  title: '만화',
  description: '큐레이션된 영어 원서를 만화로 — 같은 책, 그림으로 먼저 만나는 입구',
}

// 등록/진도가 사용자별이라 정적 캐시 불가
export const dynamic = 'force-dynamic'

export default async function LibraryComicsPage() {
  const client = (await createClient()) as unknown as SupabaseClient

  // 빈 목록의 두 원인(아직 없다 / 못 읽었다)을 갈라 화면에 전한다.
  const { items: catalog, failed: catalogFailed } = await fetchComicCatalogResult(client)

  const {
    data: { user },
  } = await client.auth.getUser()

  // 등록 상태 — 부모 도서의 texts(챕터) 행. 첫 미완료 챕터가 만화 재개 지점.
  const enrollment = new Map<string, { firstTextId: string; resumeTextId: string | null }>()
  // 만화 진도 — 컷 위치 (기기 간 이어보기)
  const progress = new Map<string, { lastIndex: number; total: number; completed: boolean }>()
  // T-0445 — 내 등록 · 진도 조회 실패(오류 · 예외). 실패를 「미등록 · 0%」로 접지 않고, 카탈로그는 그대로 그리며 따로 알린다.
  let progressUnavailable = false

  if (user && catalog.length > 0) {
    const ids = catalog.map((c) => c.bookId)
    const [textsSettled, progSettled] = await Promise.allSettled([
      client
        .from('texts')
        .select('id, library_book_id, chapter_idx, status')
        .eq('user_id', user.id)
        .in('library_book_id', ids)
        .order('chapter_idx', { ascending: true }),
      client
        .from('comic_read_progress')
        .select('library_book_id, last_index, panels_total, completed_at')
        .in('library_book_id', ids),
    ])
    const textsRes = textsSettled.status === 'fulfilled' && !textsSettled.value.error ? textsSettled.value : null
    const progRes = progSettled.status === 'fulfilled' && !progSettled.value.error ? progSettled.value : null
    if (!textsRes || !progRes) progressUnavailable = true

    for (const r of (textsRes?.data ?? []) as Array<{
      id: string
      library_book_id: string
      status: string
    }>) {
      const cur = enrollment.get(r.library_book_id) ?? {
        firstTextId: r.id,
        resumeTextId: null as string | null,
      }
      if (r.status !== 'completed' && cur.resumeTextId == null) cur.resumeTextId = r.id
      enrollment.set(r.library_book_id, cur)
    }

    for (const r of (progRes?.data ?? []) as Array<{
      library_book_id: string
      last_index: number | null
      panels_total: number | null
      completed_at: string | null
    }>) {
      progress.set(r.library_book_id, {
        lastIndex: r.last_index ?? 0,
        total: r.panels_total ?? 0,
        completed: r.completed_at != null,
      })
    }
  }

  const items: ComicBrowseItem[] = catalog.map((c) => {
    const e = enrollment.get(c.bookId) ?? null
    const p = progress.get(c.bookId) ?? null
    // 컷 총량은 카탈로그(발행 시점 확정)를 우선 — 진도 행의 panels_total 은 이전 발행분일 수 있음
    const total = c.panelsTotal > 0 ? c.panelsTotal : (p?.total ?? 0)
    const completed = p?.completed ?? false
    const progressPct =
      completed || !p || total <= 0
        ? completed
          ? 100
          : 0
        : Math.min(100, Math.round((p.lastIndex / total) * 100))

    // 미등록 학습자는 리더에 바로 들어갈 수 없다(라우트가 texts.id 요구) →
    // 프리뷰 + 포맷 선택(등록 후 진입)을 거친다 (설계서 D4).
    const href = e
      ? `/text/${e.resumeTextId ?? e.firstTextId}/comic`
      : `/comics/adapted/${c.bookId}`

    const ctaLabel = !e
      ? '만화 미리보기'
      : completed
        ? '다시 보기'
        : progressPct > 0
          ? '이어서 보기'
          : '만화로 읽기'

    return {
      bookId: c.bookId,
      title: c.title,
      author: c.author,
      vLevel: c.vLevel,
      panelsTotal: total,
      coverArt: c.coverArt,
      href,
      ctaLabel,
      enrolled: !!e,
      progressPct,
      completed,
    }
  })

  const totalPanels = items.reduce((s, i) => s + i.panelsTotal, 0)
  const readingCount = items.filter((i) => i.progressPct > 0 && !i.completed).length

  return (
    <LibraryBrowseFrame rail={<ComicsTabs variant="rail" />}>
      <div className="comics-reference flex flex-col gap-5 py-6 md:py-8">
        {/* DD-68 — 서가와 같은 구역 머리. 타일은 tile-comics, 수치 알약은 만화 범주 색(MATERIAL_TONE.comic). */}
        <AreaHero
          kicker="만화 · Book Comics"
          title="책 만화"
          sub="같은 책, 그림으로 먼저 만나는 입구 — 줄거리를 잡고 나면 본문이 한결 수월해져요."
          tile="tile-comics"
          desktopScene="scene-comics-v1"
          desktopSub="그림으로 이야기를 잡고, 원문으로 이어가세요."
          tint={MATERIAL_TONE.comic.tint}
          stats={
            items.length > 0
              ? [
                  { label: '만화', value: `${items.length}편` },
                  ...(totalPanels > 0 ? [{ label: '컷', value: `${totalPanels}` }] : []),
                  ...(readingCount > 0 && !progressUnavailable ? [{ label: '보는 중', value: `${readingCount}편` }] : []),
                ]
              : undefined
          }
        />

        {progressUnavailable && (
          <div
            role="status"
            data-testid="comics-progress-unavailable"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3"
          >
            <p className="m-0 break-keep font-body text-[13px] text-[var(--t2)]">
              내 진행을 불러오지 못했어요 — 진행이 사라진 게 아니에요. 지금 보이는 진행 표시는 정확하지 않아요.
            </p>
            <a
              href="/comics/adapted"
              data-testid="comics-progress-reload"
              className="inline-flex min-h-[44px] items-center rounded-[var(--r-sm)] border border-[var(--bd)] px-4 font-display text-[13px] font-[600] text-[var(--t1)] transition-colors duration-[var(--dur-quick)] hover:border-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
            >
              다시 불러오기
            </a>
          </div>
        )}

        <ComicsBrowser items={items} loadError={catalogFailed} />
      </div>
    </LibraryBrowseFrame>
  )
}
