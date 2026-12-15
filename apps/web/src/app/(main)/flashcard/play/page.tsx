// apps/web/src/app/(main)/flashcard/play/page.tsx
// Flashcard 학습 세션 — hub(/flashcard) 또는 워크스페이스 "카드" pill 에서 진입.
//
// ?set={챕터 단어장 id} | ?text={스크립트 texts.id} 가 있으면 그 자료의 단어를
// 실제로 fetch (lib/flashcard/scoped-words). 없으면 사용자 SRS 큐의 due 단어(lib/flashcard/hub-words).
// ?owned=1&set=… 은 게시된 세트의 정본 표제어와 본인 단어의 교집합만 개인 FSRS 카드로 연다.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { FlashcardSession } from '@/components/flashcard/FlashcardSession'
import { FlashcardViewerGate } from '@/components/flashcard/FlashcardViewerGate'
import { contentRefFromScope } from '@/lib/content/content-ref'
import { ResourceContext } from '@/components/layout/ResourceContext'
import { fetchDueFlashcardWords } from '@/lib/flashcard/hub-words'
import { fetchScopedFlashcardWords } from '@/lib/flashcard/scoped-words'
import { fetchOwnedSetFlashcardWords, ownedSetSessionLinks, parseOwnedSetScope } from '@/lib/flashcard/owned-set-words'
import { resolveSessionReturnHref, sanitizeInternalPath } from '@/lib/layout/session-return'
import { loginUrlWithReturn } from '@/lib/auth/redirect'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'Flashcard 학습',
}

interface PageProps {
  searchParams?: { set?: string; text?: string; chapter?: string; from?: string; limit?: string; owned?: string | string[] }
}

export default async function FlashcardPlayPage({ searchParams }: PageProps) {
  const owned = parseOwnedSetScope(searchParams)
  if (owned.kind !== 'none') {
    const { reopenHref, backHref } = ownedSetSessionLinks(searchParams)
    if (owned.kind === 'invalid') return <ScopedUnavailable retryHref={reopenHref} backHref={backHref} />
    try {
      const client = (await createClient()) as unknown as SupabaseClient<Database>
      const { data: { user }, error } = await client.auth.getUser()
      if (error) return <ScopedUnavailable retryHref={reopenHref} backHref={backHref} />
      if (!user) return <HubEmpty reason="auth" loginHref={loginUrlWithReturn(reopenHref)} />
      const scoped = await fetchOwnedSetFlashcardWords(client, user.id, owned.setId, owned.limit)
      if (!scoped) return <ScopedUnavailable retryHref={reopenHref} backHref={backHref} />
      return (
        <FlashcardViewerGate viewerId={user.id} reopenHref={reopenHref}>
          {scoped.words.length > 0 ? <>
            <ResourceContext resource={{ type: 'vocab', label: scoped.title, position: '이 단어장의 내 단어', href: '/wordvault' }} total={scoped.words.length} />
            <FlashcardSession initialWords={scoped.words} backHref={backHref} content={contentRefFromScope({ set: owned.setId })} viewerId={user.id} />
          </> : <ScopedEmpty title={scoped.title} backHref={backHref} owned />}
        </FlashcardViewerGate>
      )
    } catch {
      return <ScopedUnavailable retryHref={reopenHref} backHref={backHref} />
    }
  }
  const set = searchParams?.set
  const text = searchParams?.text
  // 세트 내 특정 챕터만 학습 (?set=…&chapter=N) — 유효 양수만
  const chapterNum = searchParams?.chapter ? parseInt(searchParams.chapter, 10) : NaN
  const chapter = Number.isInteger(chapterNum) && chapterNum > 0 ? chapterNum : null
  // 세션 길이 (?limit=N) — 허브의 길이 선택. 유효 양수만 받고 없으면 전체.
  // 허브가 보여준 분포는 "앞에서 N개" 를 센 것이므로(session-queue.bucketsOf) 여기서도
  // **앞에서** 자른다. 뒤에서 자르거나 섞으면 허브가 미리 보여준 단어와 달라진다.
  const limitNum = searchParams?.limit ? parseInt(searchParams.limit, 10) : NaN
  const limit = Number.isInteger(limitNum) && limitNum > 0 ? limitNum : null
  const applyLimit = <T,>(words: T[]): T[] => (limit == null ? words : words.slice(0, limit))
  // 닫기 복귀: ?from 우선 → 스코프 텍스트 → hub (스코프 단어 id 오용 방지)
  const backHref = resolveSessionReturnHref(searchParams?.from, text, '/flashcard')
  // 같은 범위로 다시 여는 주소 — 원 쿼리를 통째로 반사하지 않고 범위 값과 검증한 from 만 싣는다(조회 불가 · 계정 바뀜 공용)
  const reopenQs = new URLSearchParams()
  for (const k of ['set', 'text', 'chapter', 'limit'] as const) {
    const v = searchParams?.[k]
    if (v) reopenQs.set(k, v)
  }
  const safeFrom = sanitizeInternalPath(searchParams?.from)
  if (safeFrom) reopenQs.set('from', safeFrom)
  const reopenHref = reopenQs.size ? `/flashcard/play?${reopenQs.toString()}` : '/flashcard/play'

  // 스코프 진입 (워크스페이스 "카드" pill) — 자료의 실제 단어 fetch
  if (set || text) {
    const client = (await createClient()) as unknown as SupabaseClient
    // 로그인 조회 **실패**(세션 없음 아닌 오류 · 예외)는 비로그인이 아니다 — user=null 로 읽으면 로그인한 학습자에게
    // 계정 경계 화면(「로그인 상태가 바뀌었어요」)이 뜨고, 예외는 페이지째 터진다. 같은 범위로 다시 여는 안내만 준다(단어 조회 0).
    let user: { id: string } | null = null
    try {
      const { data, error } = await client.auth.getUser()
      if (error && error.name !== 'AuthSessionMissingError') return <ScopedUnavailable retryHref={reopenHref} backHref={backHref} />
      user = data.user
    } catch {
      return <ScopedUnavailable retryHref={reopenHref} backHref={backHref} />
    }
    const scoped = await fetchScopedFlashcardWords(client, {
      set,
      text,
      chapter,
      userId: user?.id ?? null,
    })

    if (scoped && scoped.words.length > 0) {
      const words = applyLimit(scoped.words)
      // 카드·평가는 서버가 확인한 사람(로그인 전이면 null)의 것 — 브라우저 신원이 같을 때만 그린다(FlashcardViewerGate)
      return (
        <FlashcardViewerGate viewerId={user?.id ?? null} reopenHref={reopenHref}>
          <ResourceContext
            resource={{
              type: set ? 'vocab' : 'script',
              label: scoped.title,
              position: scoped.subtitle,
              href: '/text',
            }}
            total={words.length}
          />
          <FlashcardSession initialWords={words} backHref={backHref} content={contentRefFromScope({ set, text, chapter })} viewerId={user?.id ?? null} />
        </FlashcardViewerGate>
      )
    }

    // null = 자료를 불러오지 못함(안 보이거나 조회 실패 — 원인은 단정하지 않는다). 성공한 0개(확인된 빈 목록)와 구분해
    // 「비어 있다」고 말하지 않고, 같은 범위를 다시 여는 길을 준다(다른 단어·SRS 큐로 바꾸지 않는다).
    if (!scoped) return <ScopedUnavailable retryHref={reopenHref} backHref={backHref} />

    // 스코프는 유효하나 단어 0개 — mock 대신 빈 상태 안내
    // 빈 상태도 본인 글 제목을 보일 수 있다(fetchByText) — 같은 계정 경계 안에 둔다. 조회 불가 안내는 개인 내용이 없어 경계 밖.
    return (
      <FlashcardViewerGate viewerId={user?.id ?? null} reopenHref={reopenHref}>
        <ScopedEmpty title={scoped.title} backHref={backHref} />
      </FlashcardViewerGate>
    )
  }

  // 일반 진입 (hub) — 사용자 SRS 큐의 due 단어 (실데이터)
  const client = (await createClient()) as unknown as SupabaseClient<Database>
  // 로그인 조회 **실패**는 「로그인 안 됨」이 아니다 — 로그인 안내로 내보내면 로그인한 학습자가 이유 없이 쫓겨난다.
  // 같은 범위(limit · from)로 다시 여는 길만 준다. 조회가 실패했으면 함께 온 user 도 믿지 않고 단어를 읽지 않는다.
  // 세션이 없을 뿐(AuthSessionMissingError)이면 기존 비로그인 흐름이다(저장소 공통 판정 — scriptquiz/hub-state · record-score 와 같다).
  let identity: Awaited<ReturnType<typeof client.auth.getUser>>
  try {
    identity = await client.auth.getUser()
  } catch {
    return <HubUnavailable retryHref={reopenHref} backHref={backHref} />
  }
  const {
    data: { user },
    error: authError,
  } = identity
  if (authError && authError.name !== 'AuthSessionMissingError') return <HubUnavailable retryHref={reopenHref} backHref={backHref} />
  if (!user) return <HubEmpty reason="auth" />

  const all = await fetchDueFlashcardWords(client, user.id)
  if (all.length === 0) return <HubEmpty reason="empty" />
  const words = applyLimit(all)
  // 완료 화면의 연속일 — 성장 화면과 같은 계산(growth-stats). 읽기 실패면 null(표시 안 함). 오늘 활동이 아직 없으면 이 세션이 오늘을 채운다.
  // 늦은 import — 단어 경로의 모듈 그래프(테스트 포함)에 성장 통계를 끌어들이지 않는다
  const growth = await import('@/lib/learner/growth-stats').then((m) => m.fetchGrowthStats()).catch(() => null)
  const today = growth?.days28.at(-1)
  const streakAfter = growth && !growth.activityUnavailable && today ? (today.minutes > 0 || today.words > 0 || today.reviews > 0 ? growth.streak : growth.streak + 1) : null

  return (
    <FlashcardViewerGate viewerId={user.id} reopenHref={reopenHref}>
      <ResourceContext
        resource={{
          type: 'vocab',
          label: '내 단어 · 오늘 복습할 차례',
          // 큐: due 복습 → 새 카드(상한) → 둘 다 없을 때만 미래 카드 (lib/flashcard/hub-words).
          // 문구를 동작에 맞춘다.
          position: `급한 순 ${words.length}개`,
          href: '/wordvault',
        }}
        total={words.length}
      />
      <FlashcardSession initialWords={words} backHref={backHref} content={contentRefFromScope({ set, text, chapter })} viewerId={user.id} streakAfter={streakAfter} />
    </FlashcardViewerGate>
  )
}

function HubEmpty({ reason, loginHref = '/login' }: { reason: 'auth' | 'empty'; loginHref?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
      <div className="select-none text-4xl" aria-hidden>
        🃏
      </div>
      <h1 className="break-keep font-editorial text-[16px] font-[700] text-[var(--t1)]">
        {reason === 'auth' ? '로그인이 필요해요' : '복습할 단어가 아직 없어요'}
      </h1>
      <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
        {reason === 'auth'
          ? '로그인하면 내 단어장의 복습 카드를 학습할 수 있어요.'
          : '단어장에 단어를 추가하면 복습할 차례가 된 단어로 카드가 채워져요. 본문에서 단어를 모으거나 단어장을 살펴보세요.'}
      </p>
      <a
        href={reason === 'auth' ? loginHref : '/wordvault'}
        className="rounded-[var(--r-md)] bg-[var(--ju)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--on-ju)] transition-colors hover:bg-[var(--ju-ink)]"
      >
        {reason === 'auth' ? '로그인' : '내 단어장으로'}
      </a>
    </div>
  )
}

const PRIMARY_BTN =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--on-ju)] transition-colors hover:bg-[var(--ju-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)] focus-visible:ring-offset-2'
const SECONDARY_BTN =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)] focus-visible:ring-offset-2'

/** hub 거나 카드 자신(/flashcard…)이면 같은 화면으로 되돌아오는 단추가 되므로 복귀 단추를 보이지 않는다 */
const returnable = (backHref: string) => !/^\/flashcard(?:[/?#]|$)/.test(backHref)

/** 일반 진입에서 로그인 조회 실패 — 로그인 필요와 구별한다. 자동으로 다시 시도하지 않고 학습자가 다시 연다 */
function HubUnavailable({ retryHref, backHref }: { retryHref: string; backHref: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center" data-testid="flashcard-hub-unavailable">
      <h1 role="alert" className="break-keep font-editorial text-[16px] font-[700] text-[var(--t1)]">
        복습 카드를 지금 불러오지 못했어요
      </h1>
      <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
        로그인 정보를 지금 확인하지 못했어요 — 단어가 사라진 건 아니에요. 같은 길이로 다시 열어 보거나 돌아가세요.
      </p>
      <a href={retryHref} data-testid="flashcard-hub-retry" className={PRIMARY_BTN}>
        다시 열기
      </a>
      <a href={backHref} data-testid="flashcard-hub-return" className={SECONDARY_BTN}>
        {returnable(backHref) ? '읽던 곳으로 돌아가기' : '복습 카드 허브로'}
      </a>
    </div>
  )
}

/** 자료를 불러오지 못함 — 비공개·없는 자료의 존재를 드러내지 않는 중립 안내 + 같은 범위 다시 열기 · 읽던 곳 */
function ScopedUnavailable({ retryHref, backHref }: { retryHref: string; backHref: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center" data-testid="flashcard-scope-unavailable">
      <h1 role="alert" className="break-keep font-editorial text-[16px] font-[700] text-[var(--t1)]">
        이 자료의 단어를 지금 불러오지 못했어요
      </h1>
      <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
        단어가 없다는 뜻은 아니에요. 같은 자료로 다시 열어 보거나 읽던 곳으로 돌아가세요.
      </p>
      <a href={retryHref} data-testid="flashcard-scope-retry" className={PRIMARY_BTN}>
        다시 열기
      </a>
      {returnable(backHref) && (
        <a href={backHref} data-testid="flashcard-empty-return" className={SECONDARY_BTN}>
          읽던 곳으로 돌아가기
        </a>
      )}
    </div>
  )
}

// 읽던 글 등 출처(?from · ?text)가 있으면 그곳으로 먼저 돌려보낸다 — 비어 있다고 hub·단어장으로만 내보내지 않는다(검증은 resolveSessionReturnHref).
function ScopedEmpty({ title, backHref = '/flashcard', owned = false }: { title: string | null; backHref?: string; owned?: boolean }) {
  const hasReturn = returnable(backHref)
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
      <div className="select-none text-4xl" aria-hidden>
        🃏
      </div>
      <h1 className="break-keep font-editorial text-[16px] font-[700] text-[var(--t1)]">
        {owned ? `"${title}" 에서 학습할 내 단어가 아직 없어요` : title ? `"${title}" 에 학습할 단어가 아직 없어요` : '학습할 단어가 없어요'}
      </h1>
      <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
        {owned ? '이 단어장에서 담은 단어가 내 단어장에 없어요. 단어장을 살펴보거나 진단으로 돌아가세요.' : '이 자료의 단어장이 비어 있어요. 본문에서 단어를 추가하거나 단어장을 먼저 살펴보세요.'}
      </p>
      {hasReturn && (
        <a
          href={backHref}
          data-testid="flashcard-empty-return"
          className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--on-ju)] transition-colors hover:bg-[var(--ju-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)] focus-visible:ring-offset-2"
        >
          읽던 곳으로 돌아가기
        </a>
      )}
      <a
        href="/wordvault"
        className={hasReturn
          ? 'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)] focus-visible:ring-offset-2'
          : 'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] bg-[var(--ju)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--on-ju)] transition-colors hover:bg-[var(--ju-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)] focus-visible:ring-offset-2'}
      >
        내 단어장으로
      </a>
    </div>
  )
}
