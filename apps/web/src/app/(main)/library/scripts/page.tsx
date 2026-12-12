// apps/web/src/app/(main)/library/scripts/page.tsx
//
// 스크립트 — ACP(/admin/articles) 게시 짧은 글(아티클) 학습 라이브러리.
// /library 레이아웃의 LibraryTabs(도서 · 스크립트 · 공용 단어장) 하위 페이지.

import type { SupabaseClient } from '@supabase/supabase-js'

import { AreaHero } from '@/components/layout/AreaHero'
import { BandReadingLines } from '@/components/curriculum/BandReadingLines'
import { MATERIAL_TONE } from '@/lib/design/tone'
import { LibraryBrowseFrame } from '@/components/library/LibraryBrowseFrame'
import { createClient } from '@/lib/supabase/server'
import { ScriptsBrowser } from '@/components/library/browse/ScriptsBrowser'
import { SavedReadingGoalsEntry, type ReadingGoalViewer } from '@/components/library/browse/SavedReadingGoalsEntry'
import { SCRIPTS_CHOOSER_ID } from '@/components/library/browse/scripts-chooser'
import { applyArticleCatalogGate } from '@/lib/library/publish-gate'
import { pagedSelect } from '@/lib/supabase/paged-select'
import { readLearnerAudienceBand, shelveForBand } from '@/lib/library/band-shelf-catalog'
import type { PublishedArticle } from '@/lib/articles/types'
import { MATERIAL_LABEL } from '@/lib/learner/plan-activities'
import { loadArticlePracticeAvailability } from '@/lib/learner/article-practice-availability'
import { parseArticlePracticeChoiceMode } from '@/lib/learner/next-reading-choice'

/** 수치 알약 — 1.1만처럼 한국어 단위로 접는다(도서 화면과 같은 규칙). */
const COUNT = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 })

/**
 * 저장한 읽기 목표 패널의 본인 결속 — 쿠키 세션을 한 번 읽는다. 세션이 없을 뿐(AuthSessionMissingError)이면 비로그인,
 * 그 밖의 인증 오류 · 예외는 「누구인지 모름」(unavailable)이다 — 비로그인이나 빈 목표로 접지 않는다.
 * 여기서 정한 id 는 화면의 비교 기준일 뿐이다. 서버 액션은 매 호출 다시 확인한다.
 */
async function readGoalViewer(client: SupabaseClient): Promise<ReadingGoalViewer> {
  try {
    const { data, error } = await client.auth.getUser()
    if (error && error.name !== 'AuthSessionMissingError') return { state: 'unavailable' }
    const id = data?.user?.id
    return typeof id === 'string' && id ? { state: 'own', id } : { state: 'signed_out' }
  } catch {
    return { state: 'unavailable' }
  }
}

export const metadata = {
  title: 'Dispatches',
  description: '큐레이션된 짧은 영어 글',
}

// `?series=` 를 읽으므로 요청마다 렌더한다(만화 서가 `/comics/restored` 와 같은 방식).
// 이전에는 `revalidate = 60` 이었으나, 그때는 시리즈 선택이 **주소가 아니라 상태**였다 —
// 그래서 익명 HTML 에 글로 가는 링크가 하나도 없었다. 주소를 갖는 편이 훨씬 값지다.
export const dynamic = 'force-dynamic'

export default async function LibraryScriptsPage({
  searchParams,
}: {
  searchParams: { series?: string | string[]; practice?: string | string[]; exclude?: string | string[] }
}) {
  const practiceMode = parseArticlePracticeChoiceMode(searchParams.practice, searchParams.exclude)
  const client = (await createClient()) as unknown as SupabaseClient

  // published + copyright_safe 아티클 (RLS anyone_read_published_safe_articles 기준 일치)
  // 조건은 lib/library/publish-gate.ts 단일 출처 — 도서/만화 게이트와 함께 관리.
  //
  // ⚠️ 두 가지를 예전에는 안 하고 있었다(실측 2026-09-05) — 도서 카탈로그와 같은 결로 맞춘다:
  //   ① `error` 를 아예 꺼내지 않았다. RLS 변경·컬럼 누락·타임아웃 어느 것이든 조회가
  //      실패하면 `data` 가 `null` 이라 화면이 「아직 게시된 글이 없어요」를 말했다.
  //      재고는 293편 그대로인데 0을 말하는 것이고, 오류 로그도 화면 신호도 없어
  //      **아무도 못 잡는다.** `ScriptsBrowser` 는 이미 `loadError` 를 받을 줄 안다.
  //   ② 상한이 없었다. PostgREST 는 한 응답에 1,000행까지만 주고 **오류 없이** 자른다
  //      (`lib/supabase/paged-select.ts`). `library_articles` 는 ready 19,050 ·
  //      queued 50,262 가 대기 중이라, 발행이 1,000을 넘는 순간 카탈로그가 조용히 잘린다.
  let loadError = false;
  let articles: PublishedArticle[] = [];
  let audience: Awaited<ReturnType<typeof readLearnerAudienceBand>> = null;
  try {
    articles = await pagedSelect<PublishedArticle>(
      (from, to) =>
        applyArticleCatalogGate(
          client
            .from('library_articles')
            .select(
              'id, title, author, source, source_url, cefr_level, word_count, reading_minutes, category_tags, published_at, article_v_level, register, audio_url, adapted_from_id, readable_from_v, shelf_age:age_band',
            ),
        )
          .order('published_at', { ascending: false, nullsFirst: false })
          .range(from, to),
      '스크립트 카탈로그',
    );
    // 구간 서가(지시함 ⑩-2) — 이 화면에는 검색이 없으므로 기본 서가에서 빠지는 글(shelf_hidden)도 뺀다.
    audience = await readLearnerAudienceBand(client)
    articles = shelveForBand(
      audience,
      articles,
      (a) => (a as PublishedArticle & { shelf_age?: unknown }).shelf_age,
      (a) => (a as PublishedArticle & { readable_from_v?: unknown }).readable_from_v,
    ).filter((a) => !a.shelf_hidden)
  } catch {
    // 실패를 빈 목록으로 뭉개지 않는다 — 화면이 「아직 없어요」 대신 「못 불러왔어요」를 말한다.
    loadError = true;
    articles = [];
  }

  // T-0215 — 「연습 있음」: 목록 요청당 한 번(로그인 확인 · RPC 1회). 실패 · 로그아웃이면 카드에 표시하지 않는다.
  const practice = await loadArticlePracticeAvailability(client)
  const goalViewer = await readGoalViewer(client)

  const totalWords = articles.reduce((s, a) => s + (a.word_count ?? 0), 0)

  return (
    <LibraryBrowseFrame>
      <div className="flex flex-col gap-5 py-6 md:py-8">
        {/* DD-68 — 참조 도서관 머리(tines-mapping §24): 기사 범주 색 진한 판 · 오른쪽 tile-articles. 수치는 방금 받은 카탈로그에서 센다. */}
        <AreaHero
          kicker={`서가 · ${MATERIAL_LABEL.article}`}
          title={MATERIAL_LABEL.article}
          sub="큐레이션된 짧은 영어 글 — 당신 수준에 맞는 추천부터 편하게 시작해요."
          tile="tile-articles"
          desktopScene="scene-dispatch-news-v1"
          desktopSub="관심 있는 주제로 짧게 읽어보세요."
          tint={MATERIAL_TONE.article.tint}
          stats={
            articles.length > 0
              ? [
                  { label: MATERIAL_LABEL.article, value: `${articles.length}` },
                  ...(totalWords > 0 ? [{ label: '단어', value: COUNT.format(totalWords) }] : []),
                ]
              : undefined
          }
        />

        {/* 미취학·초등 학습자 — 이 구간의 「두 가지 읽기」 실측 두 줄 */}
        <BandReadingLines band={audience} />

        {/* 저장한 읽기 목표(R0 C-RD1) — 글 목록 바로 위. 아무것도 막지 않는다(저장 전 · 멈춤 · 비로그인이어도 아래 목록 그대로) */}
        <SavedReadingGoalsEntry viewer={goalViewer} />

        <div id={SCRIPTS_CHOOSER_ID} className="scroll-mt-6">
          <ScriptsBrowser articles={articles} series={typeof searchParams.series === 'string' ? searchParams.series : null} loadError={loadError} practice={practice} practiceMode={practiceMode} />
        </div>
      </div>
    </LibraryBrowseFrame>
  )
}
