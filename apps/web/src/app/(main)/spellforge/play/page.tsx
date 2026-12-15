// apps/web/src/app/(main)/spellforge/play/page.tsx
// SpellForge 학습 세션 — hub(/spellforge) 또는 계획 launch 에서 진입.
//
// ?set={단어장 id} | ?text={스크립트 texts.id} 가 있으면 그 자료의 단어를 실제로 fetch
// (lib/spellforge/scoped-words). 없으면 사용자 SRS 큐의 due 단어(lib/spellforge/hub-words).
// 영속화는 SpellForge 컴포넌트가 pushPendingResult → flushPendingSession 으로 처리.
// 자료 조회 불가(null)와 계정 확인 실패는 「단어 없음 · 로그인 필요」가 아니다 — 중립 안내 + 같은 범위 다시 열기(T-0401 · Flashcard 7fb1128e 와 같은 규칙).

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { ResourceContext } from '@/components/layout/ResourceContext'
import { GameViewerGate } from '@/components/game/GameViewerGate'
import { SpellForge } from '@/components/spellforge/SpellForge'
import { contentRefFromScope } from '@/lib/content/content-ref'
import { resolveSessionReturnHref, sanitizeInternalPath } from '@/lib/layout/session-return'
import { fetchStreakAfter } from '@/lib/learner/streak-after'
import { fetchDueSpellForgeWords } from '@/lib/spellforge/hub-words'
import { fetchScopedSpellForgeWords } from '@/lib/spellforge/scoped-words'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'SpellForge 학습',
}

interface PageProps {
  searchParams?: { set?: string; text?: string; chapter?: string; from?: string; limit?: string }
}

export default async function SpellForgePlayPage({ searchParams }: PageProps) {
  const set = searchParams?.set
  const text = searchParams?.text
  const chapterNum = searchParams?.chapter ? parseInt(searchParams.chapter, 10) : NaN
  const chapter = Number.isInteger(chapterNum) && chapterNum > 0 ? chapterNum : null
  // 세션 길이 (?limit=N) — 허브의 길이 선택. 허브가 보여준 분포는 "앞에서 N개" 이므로
  // 여기서도 앞에서 자른다(session-queue.bucketsOf 와 같은 규칙).
  const limitNum = searchParams?.limit ? parseInt(searchParams.limit, 10) : NaN
  const limit = Number.isInteger(limitNum) && limitNum > 0 ? limitNum : null
  const applyLimit = <T,>(words: T[]): T[] => (limit == null ? words : words.slice(0, limit))
  // 닫기/완료 복귀: ?from 우선 → 스코프 텍스트 → hub
  const backHref = resolveSessionReturnHref(searchParams?.from, text, '/spellforge')
  // 같은 범위로 다시 여는 주소 — 원 쿼리를 통째로 반사하지 않고 범위 값과 검증한 from 만 싣는다
  const reopenQs = new URLSearchParams()
  for (const k of ['set', 'text', 'chapter', 'limit'] as const) {
    const v = searchParams?.[k]
    if (v) reopenQs.set(k, v)
  }
  const safeFrom = sanitizeInternalPath(searchParams?.from)
  if (safeFrom) reopenQs.set('from', safeFrom)
  const reopenHref = reopenQs.size ? `/spellforge/play?${reopenQs.toString()}` : '/spellforge/play'

  const client = (await createClient()) as unknown as SupabaseClient<Database>
  // 계정 확인 — 세션 없음(진짜 로그아웃)만 게스트로 확정한다. 그 밖의 오류 · 거절은 「모름」(로그인 요구로 바꾸지 않는다)
  let user: { id: string } | null = null
  let identityUnknown = false
  try {
    const { data, error } = await client.auth.getUser()
    // 세션 없음이 아닌 오류는 함께 온 user 가 있어도 「모름」 — user 를 믿기 전에 판정하고 다른 조회를 하지 않는다(T-0486)
    identityUnknown = !!error && error.name !== 'AuthSessionMissingError'
    user = identityUnknown ? null : (data.user ?? null)
  } catch {
    identityUnknown = true
  }

  // 스코프 진입 (계획 launch) — 그 자료의 실제 단어
  if (set || text) {
    if (identityUnknown) return <ScopeUnavailable retryHref={reopenHref} backHref={backHref} />
    const scoped = await fetchScopedSpellForgeWords(client as unknown as SupabaseClient, {
      set,
      text,
      chapter,
      userId: user?.id ?? null,
    })
    if (scoped && scoped.words.length > 0) {
      const words = applyLimit(scoped.words)
      const streakAfter = user ? await fetchStreakAfter() : null
      // 자료 제목(본인 글 제목일 수 있다) · 단어 · 입력은 서버가 단어를 읽은 사람의 것 — 같은 사람일 때만(GameViewerGate)
      return (
        <GameViewerGate viewerId={user?.id ?? null}>
          <ResourceContext
            resource={{
              type: set ? 'vocab' : 'script',
              label: scoped.title,
              position: `${words.length}개 단어`,
              href: '/text',
            }}
            total={words.length}
          />
          <SpellForge
            textId={set ? 'vocab' : 'script'}
            textTitle={scoped.title}
            words={words}
            backHref={backHref}
            content={contentRefFromScope({ set, text, chapter })}
            viewerId={user?.id ?? null}
            streakAfter={streakAfter}
          />
        </GameViewerGate>
      )
    }
    // null = 자료를 불러오지 못함(조회 오류 · 안 보임 — 원인은 단정하지 않는다). 확인된 0개와 구분해 「비어 있다」고 말하지 않는다
    if (!scoped) return <ScopeUnavailable retryHref={reopenHref} backHref={backHref} />
    return <HubEmpty reason="empty" />
  }

  // 일반 진입 (hub) — 사용자 SRS 큐의 due 단어
  if (identityUnknown) return <IdentityUnavailable retryHref={reopenHref} />
  if (!user) return <HubEmpty reason="auth" />

  const all = await fetchDueSpellForgeWords(client, user.id)
  if (all.length === 0) return <HubEmpty reason="empty" />
  const words = applyLimit(all)
  const streakAfter = await fetchStreakAfter()

  return (
    <GameViewerGate viewerId={user.id}>
      <ResourceContext
        resource={{
          type: 'vocab',
          label: '내 단어 · 오늘 복습할 차례',
          position: `${words.length}개 단어`,
          href: '/wordvault',
        }}
        total={words.length}
      />
      {/* 스코프 없는 진입 = 내 복습 큐 — 가리킬 자료가 없어 'mine' */}
      <SpellForge
        textId="all"
        textTitle="내 단어장"
        words={words}
        backHref={backHref}
        content={{ type: 'mine' }}
        viewerId={user.id}
        streakAfter={streakAfter}
      />
    </GameViewerGate>
  )
}

function HubEmpty({ reason }: { reason: 'auth' | 'empty' }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
      <div className="select-none text-4xl" aria-hidden>
        ⌨️
      </div>
      <h1 className="font-editorial text-[16px] font-[700] text-[var(--t1)]">
        {reason === 'auth' ? '로그인이 필요해요' : '연습할 단어가 아직 없어요'}
      </h1>
      <p className="font-body text-[13px] leading-relaxed text-[var(--t2)]">
        {reason === 'auth'
          ? '로그인하면 내 단어장의 철자 연습 단어를 학습할 수 있어요.'
          : '단어장에 단어를 추가하면 복습할 차례가 된 단어로 연습이 채워져요. 본문에서 단어를 모으거나 단어장을 살펴보세요.'}
      </p>
      <a
        href={reason === 'auth' ? '/login' : '/wordvault'}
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

/** hub(/spellforge…)로 돌아가는 단추는 이 화면의 출발점과 같아 보이지 않는다 */
const returnable = (backHref: string) => !/^\/spellforge(?:[/?#]|$)/.test(backHref)

/** 자료를 불러오지 못함 — 비공개 · 없는 자료의 존재를 드러내지 않는 중립 안내 + 같은 범위 다시 열기 · 읽던 곳 */
function ScopeUnavailable({ retryHref, backHref }: { retryHref: string; backHref: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center" data-testid="spellforge-scope-unavailable">
      <h1 role="alert" className="break-keep font-editorial text-[16px] font-[700] text-[var(--t1)]">
        이 자료의 단어를 지금 불러오지 못했어요
      </h1>
      <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
        단어가 없다는 뜻은 아니에요. 같은 자료로 다시 열어 보거나 읽던 곳으로 돌아가세요.
      </p>
      <a href={retryHref} data-testid="spellforge-scope-retry" className={PRIMARY_BTN}>
        다시 열기
      </a>
      {returnable(backHref) && (
        <a href={backHref} data-testid="spellforge-scope-return" className={SECONDARY_BTN}>
          읽던 곳으로 돌아가기
        </a>
      )}
    </div>
  )
}

/** 일반 진입에서 계정을 확인하지 못함 — 로그인 요구가 아니다(로그인돼 있을 수 있다). 같은 진입을 다시 연다 */
function IdentityUnavailable({ retryHref }: { retryHref: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center" data-testid="spellforge-identity-unavailable">
      <h1 role="alert" className="break-keep font-editorial text-[16px] font-[700] text-[var(--t1)]">
        계정 정보를 지금 확인하지 못했어요
      </h1>
      <p className="break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]">
        연습할 단어가 없다는 뜻은 아니에요. 잠시 뒤 다시 열어 주세요.
      </p>
      <a href={retryHref} data-testid="spellforge-identity-retry" className={PRIMARY_BTN}>
        다시 열기
      </a>
    </div>
  )
}
