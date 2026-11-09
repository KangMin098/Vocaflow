// apps/web/src/components/wordvault/WordVaultStudyClient.tsx
// /wordvault/study RSC → StudyMode 연결 client wrapper.
// 빈 상태(보유 단어 0)는 차분한 안내 + 둘러보기 CTA.

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { Gwonjeom } from '@/components/ui/press/Gwonjeom'
import { Illustration } from '@/components/illustrations/Illustration'
import { ILLO_30_NO_REVIEW_TODAY } from '@/components/illustrations/generated/illo-30-no-review-today'

import { StudyMode, type StudyCompletion } from '@/components/wordvault/StudyMode'
import { useStoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import { flushScopedPending } from '@/lib/srs/flush-session'
import type { ScopedFlushOutcome } from '@/lib/srs/flush-types'
import { getSrsQueueOwner } from '@/lib/srs/session-storage'
import type { WordItem } from '@/components/wordvault/types'
import { vocabMapLink } from '@/lib/csat/map-return'
import { articleNextPracticeChoice, NEXT_READING_CHOICE } from '@/lib/learner/next-reading-choice'
import { articleRecallMaterialScope, resolveArticleRecallContext, studyMaterialScope, type ArticleRecallContext } from './study-material-scope'

const useLifetimeEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

interface WordVaultStudyClientProps {
  words: WordItem[]
  /** 빈 상태 카피 프레이밍 — 'study'(학습) | 'review'(복습). 기본 study. */
  mode?: 'study' | 'review'
  /**
   * 나갈 때 돌아갈 곳. `?from` 을 페이지가 풀어 넘긴다.
   *
   * 없으면 허브다. 예전에는 **언제나** 허브였고, 목록(`/wordvault/browse`)에서
   * "이 단어로 학습 시작" 을 눌러 들어온 사람도 끝나면 목록을 잃었다.
   */
  backHref?: string
  /**
   * T-0069 — 학습 지도(V1 기본 의미)에서 왔을 때 돌아갈 지도 주소(페이지가 map-return 으로 검증해 넘긴다).
   * 있으면 화면 위에 「학습 지도로」 를 늘 둔다 — 복습 도중 · 끝난 뒤 · 빈 상태 · 실패 모두.
   */
  mapBack?: string | null
  /** 지도에서 온 화면에서 단어 조회가 실패했다 — 「0개」 로 보이지 않게 따로 알린다 */
  loadFailed?: boolean
  /** 단어 조회 실패 화면의 「다시 열기」 주소 — 페이지가 같은 범위로 다시 여는 주소를 넘긴다. 없으면 이 화면의 기본 경로(/wordvault/study · /wordvault/review — 이 구성 요소를 쓰는 두 라우트). 누를 때만 다시 연다(자동 재시도 없음). */
  reopenHref?: string
  /** 서버가 단어를 읽은 사용자 — 평가 · 키보드 · 발음의 실행 시점 경계(StudyMode). 화면 경계는 페이지의 WordVaultViewerGate. */
  viewerId?: string | null
  /**
   * 출처 목록(text:/set:)에서 온 세션 — 페이지가 범위를 고른 결과. 있으면 빈 상태 · 실패 · 끝 · 중단이 모두 backHref(그 목록)로 돌아간다.
   * error: invalid(잘못된 주소) · load(단어 조회 실패) · membership(기사 단어장 낱말 확인 실패) — 「0개」 와 구별한다.
   */
  source?: { total: number; conditions: string; error?: 'invalid' | 'load' | 'membership' } | null
  /** RSC verified this article belongs to the exact successfully loaded article-set session; never inferred from a return URL. */
  articleContext?: { setId: string; articleId: string } | null
  /** Same successful article-set payload, restricted to this session's exact selected words. */
  articleRecallContext?: ArticleRecallContext | null
}

/** 지도에서 온 어휘 학습의 위치 안내 — 이 복습은 학습 활동이지 지도 근거가 아니다(V1 직접 확인 도구 없음) */
export function MapReturnBar({ href, note, next }: { href: string; note?: string; next?: { href: string; label: string } }) {
  return (
    <div className="mx-auto mt-s-4 flex max-w-[680px] flex-wrap items-center justify-between gap-s-3 rounded-xl border border-bd bg-bg px-s-5 py-s-3" data-testid="vocab-map-bar">
      <p className="break-keep font-body text-[13px] text-t2">
        {note ?? '학습 지도 · 기본 의미(V1) 복습 — 스스로 매긴 기억 정도는 학습 기록이에요. 지도의 확인 · 해소 근거로 세지 않아요.'}
      </p>
      <div className="flex flex-wrap gap-s-2">
      {next && (
        <Link
          href={next.href}
          data-testid="vocab-map-next"
          className="inline-flex min-h-[44px] items-center rounded-md px-s-4 font-display text-[13px] font-semibold text-t2 no-underline transition-colors duration-normal hover:bg-bg2 hover:text-t1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {next.label}
        </Link>
      )}
      <Link
        href={href}
        data-testid="vocab-map-return"
        className="inline-flex min-h-[44px] items-center rounded-md bg-bg2 px-s-4 font-display text-[13px] font-semibold text-t1 no-underline transition-colors duration-normal hover:bg-bg3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        학습 지도로
      </Link>
      </div>
    </div>
  )
}

export function WordVaultStudyClient(props: WordVaultStudyClientProps) {
  const articleRecallContext = props.source && !props.source.error && !props.loadFailed && props.articleContext?.setId === props.articleRecallContext?.setId && props.articleContext?.articleId === props.articleRecallContext?.articleId
    ? resolveArticleRecallContext(props.words, props.articleRecallContext) : null
  const scope = studyMaterialScope(props.words, [props.viewerId === undefined ? 'unbound' : 'bound', props.viewerId ?? null, props.mode ?? 'study', props.backHref ?? '/wordvault', props.mapBack ?? null, props.source ? [props.source.conditions, props.source.error ?? null] : null, props.loadFailed ?? false, props.articleContext ? [props.articleContext.setId, props.articleContext.articleId] : null, articleRecallMaterialScope(props.words, articleRecallContext)])
  if (!props.mapBack) return <StudyBody key={scope} {...props} articleRecallContext={articleRecallContext} />
  return (
    <>
      <MapReturnBar href={props.mapBack} />
      <StudyBody key={scope} {...props} articleRecallContext={articleRecallContext} />
    </>
  )
}

function StudyBody({
  words,
  mode = 'study',
  backHref = '/wordvault',
  mapBack = null,
  loadFailed = false,
  reopenHref,
  viewerId,
  source = null,
  articleContext = null,
  articleRecallContext = null,
}: WordVaultStudyClientProps) {
  const router = useRouter()
  const [done, setDone] = useState(false)
  const activeRef = useRef(true)
  useLifetimeEffect(() => {
    activeRef.current = true
    return () => { activeRef.current = false }
  }, [])
  const completionAck = useCompletionAck(viewerId, activeRef)

  const screenName = mode === 'review' ? '복습' : '학습'

  if (source?.error) {
    const msg =
      source.error === 'invalid'
        ? { title: '이 목록 주소를 읽지 못했어요', body: '다른 단어로 대신 시작하지 않았어요. 목록으로 돌아가 다시 시작해 주세요.' }
        : source.error === 'membership'
          ? { title: '이 단어장의 낱말을 확인하지 못했어요', body: '연습할 단어가 없다는 뜻이 아니에요. 범위를 확인할 수 없어 시작하지 않았어요 — 잠시 뒤 다시 열어 주세요.' }
          : { title: '단어를 불러오지 못했어요', body: '연습할 단어가 없다는 뜻이 아니에요. 잠시 뒤 다시 열어 주세요.' }
    return (
      <div className="mx-auto flex max-w-[480px] flex-col items-center px-s-4 py-s-16 text-center" data-testid="vocab-source-study-failed" data-reason={source.error}>
        <h1 className="sr-only">{screenName}</h1>
        <h2 role="alert" className="mb-s-2 break-keep font-editorial text-[24px] font-[500] leading-snug tracking-[-0.015em] text-t1">{msg.title}</h2>
        <p className="mb-s-6 break-keep font-body text-sm text-t2">{msg.body}</p>
        <SourceBackLink href={backHref} />
      </div>
    )
  }

  if (source && words.length === 0) {
    return (
      <div className="mx-auto flex max-w-[480px] flex-col items-center px-s-4 py-s-16 text-center" data-testid="vocab-source-study-empty">
        <h1 className="sr-only">{screenName}</h1>
        <h2 className="mb-s-2 break-keep font-editorial text-[24px] font-[500] leading-snug tracking-[-0.015em] text-t1">이 목록에 떠올릴 내 단어가 없어요</h2>
        <p className="mb-s-6 break-keep font-body text-sm text-t2">{source.conditions} 조건에 맞는 내 단어가 0개예요.</p>
        <SourceBackLink href={backHref} />
      </div>
    )
  }

  if (loadFailed) {
    return (
      <div className="mx-auto flex max-w-[480px] flex-col items-center px-s-4 py-s-16 text-center" data-testid="vocab-load-failed">
        <h1 className="sr-only">{screenName}</h1>
        <h2 role="alert" className="mb-s-2 break-keep font-editorial text-[24px] font-[500] leading-snug tracking-[-0.015em] text-t1">
          단어를 불러오지 못했어요
        </h2>
        <p className="mb-s-6 break-keep font-body text-sm text-t2">{screenName}할 단어가 없다는 뜻이 아니에요. 잠시 뒤 다시 열어 주세요.</p>
        <Link
          href={reopenHref ?? (mode === 'review' ? '/wordvault/review' : '/wordvault/study')}
          prefetch={false}
          data-testid="vocab-load-failed-reopen"
          className="inline-flex min-h-[44px] items-center rounded-md bg-bg2 px-s-5 font-display text-[13px] font-semibold text-t1 no-underline transition-colors duration-normal hover:bg-bg3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
        >
          {screenName} 다시 열기
        </Link>
      </div>
    )
  }

  if (words.length === 0 && mapBack) {
    // 지도에서 온 화면 — 복습 대상 조회는 내 단어 전체(복습 시점 순)라 0 은 「모은 단어가 아직 없다」 는 뜻이다
    return (
      <div className="mx-auto flex max-w-[480px] flex-col items-center px-s-4 py-s-16 text-center" data-testid="vocab-empty">
        <h1 className="sr-only">{screenName}</h1>
        <h2 className="mb-s-2 break-keep font-editorial text-[24px] font-[500] leading-snug tracking-[-0.015em] text-t1">아직 복습할 내 단어가 없어요</h2>
        <p className="mb-s-6 break-keep font-body text-sm text-t2">내 단어장에서 먼저 단어를 모으면, 여기서 기본 뜻을 떠올리는 복습을 할 수 있어요.</p>
        <Link
          href={vocabMapLink('/wordvault/browse', mapBack)}
          className="inline-flex min-h-[44px] items-center rounded-md bg-bg2 px-s-5 font-display text-[13px] font-semibold text-t1 no-underline transition-colors duration-normal hover:bg-bg3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          내 단어장에서 단어 모으기 →
        </Link>
      </div>
    )
  }

  if (words.length === 0) {
    return (
      <div className="mx-auto flex max-w-[480px] flex-col items-center px-s-4 py-s-16 text-center">
        {/* ⚠️ 이 화면에는 보이는 제목이 없다 — Calm UI 라 그렇게 설계했다. 그래도 이름은 있어야 한다:
            h1 이 없으면 스크린리더로 "여기가 어디" 를 물을 방법이 없다(실측 2026-08-23).
            아래 h2 는 **상태 안내**지 화면 이름이 아니다 — 둘은 다른 것이다. */}
        <h1 className="sr-only">{screenName}</h1>
        {mode === 'review' ? (
          // 삽화(사전 #30) — 「오늘 복습할 것이 없다 → 기다린다」(03-system §3-9). 학습 모드 빈 상태는 권점 그대로
          <Illustration asset={ILLO_30_NO_REVIEW_TODAY} decorative className="mb-s-4" />
        ) : (
          <div className="mb-s-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg2 text-t3">
            <Gwonjeom size={22} aria-hidden />
          </div>
        )}
        <h2 className="mb-s-2 font-editorial text-[24px] font-[500] leading-snug tracking-[-0.015em] text-t1">
          {mode === 'review' ? '지금 복습할 단어가 없어요' : '오늘 학습할 단어가 아직 없어요'}
        </h2>
        <p className="mb-s-6 font-body text-sm text-t2">
          {mode === 'review'
            ? '잘 따라가고 있어요 — 복습할 단어가 쌓이면 여기에 나타나요.'
            : '텍스트에서 단어를 모으거나 단어장을 구독하면 여기서 차분히 익힐 수 있어요.'}
        </p>
        <Link
          href="/wordvault/browse"
          className="min-h-[44px] rounded-md bg-bg2 px-s-5 py-s-3 font-display text-[13px] font-semibold text-t1 no-underline transition-colors duration-normal hover:bg-bg3"
        >
          단어 둘러보기 →
        </Link>
      </div>
    )
  }

  /**
   * 다 끝냈을 때 보여 줄 화면.
   *
   * ⚠️ 2026-09-05 전까지는 **마지막 단어를 평가하는 순간 곧바로 허브로 튕겼다.**
   *    방금 무엇을 했는지 확인할 자리도, 다음 한 걸음도 없었다(D4). 여기서 멈춰 세운다 —
   *    폭죽·트로피는 쓰지 않는다(CLAUDE.md: 차분한 "오늘 잘 마쳤어요" 를 선호).
   */
  if (done) {
    return <StudyDoneScreen count={words.length} screenName={screenName} backHref={backHref} mapBack={mapBack} source={source} articleContext={articleContext} ack={completionAck.view} onRetry={completionAck.retry} />
  }

  return (
    <>
      {/* 위와 같은 이유 — 보이는 제목 없이도 화면에는 이름이 있어야 한다. */}
      <h1 className="sr-only">{screenName}</h1>
      {source && (
        <p data-testid="vocab-source-study-scope" className="mx-auto mt-s-4 max-w-[680px] break-keep px-s-4 text-center font-body text-[13px] text-t2">
          {source.conditions} · 내 단어 {source.total.toLocaleString()}개{source.total > words.length ? ` 중 복습이 급한 앞 ${words.length}개` : ''} — 기본 뜻을 떠올리고 스스로 매기는 연습이에요. 정답 · 숙달 · 혼자 푼 기록으로 세지 않아요.
        </p>
      )}
      <StudyMode
        words={words}
        viewerId={viewerId}
        articleRecallContext={articleRecallContext}
        onExit={(reason, completion) => {
          if (!activeRef.current) return
          if (reason === 'completed') {
            if (completion) completionAck.begin(completion)
            setDone(true)
            return
          }
          router.push(backHref)
        }}
      />
    </>
  )
}

/**
 * 완료 화면의 저장 확인 상태(T-0433).
 * - checking — 확인 전송의 응답을 기다린다(학습 활동의 완료는 이미 보인다)
 * - acknowledged — 이 학습이 만든 평가 키 **모두**에 서버의 명시적 ACK 가 있다
 * - unconfirmed — 일부 · 전부 미확인(실패 · ACK 없음 · 큐에 없음). `remaining` = 아직 확인되지 않은 수
 * - identity-unavailable — 계정을 확인하지 못했거나 바뀌었다(이 화면에서는 보내지 않는다)
 */
export type StudyAckView =
  | { phase: 'checking'; total: number; acked: number }
  | { phase: 'acknowledged'; total: number; acked: number }
  | { phase: 'unconfirmed'; total: number; acked: number; remaining: number; skipped?: number; retrying: boolean; canRetry: boolean; captureIncomplete?: boolean }
  | { phase: 'identity-unavailable'; total: number; acked: number }

// skipped — 서버가 큐에서 내렸지만 적용하지 않은 키(단어장에 없음 등). 저장이 아니고 다시 보낼 것도 없다(큐에 없다).
interface AckScope { owner: string | null; keys: readonly string[]; acked: Set<string>; skipped: Set<string>; token: number; captureIncomplete: boolean }

/**
 * 완주 범위(주인 · 이 학습이 만든 평가 키)에 묶인 저장 확인 상태와 「남은 평가만 다시 보내기」.
 * - 다시 보내기는 큐에 남은 **원래 평가**만 보낸다 — 새 평가 · 새 시각 · 새 대기열 항목을 만들지 않는다(flushScopedPending).
 * - 동기 진행 가드 하나가 click · Enter · Space 를 모두 맡는다. 자동 재시도 · 폴링 없음.
 * - 응답은 이 화면이 살아 있고, 그 사이 이 화면의 세대가 바뀌지 않았고, 계정 경계가 같은 사람(same)이고, 큐 주인이 그 주인일 때만 반영한다.
 *   A→B · 로그아웃 · 범위 교체(StudyBody key) · 언마운트 뒤 늦게 온 응답은 화면을 바꾸지 않는다.
 */
function useCompletionAck(viewerId: string | null | undefined, activeRef: { current: boolean }) {
  const { guard, status: authStatus } = useStoryAuthGuard(viewerId ?? null)
  const guardRef = useRef(guard)
  guardRef.current = guard
  const scopeRef = useRef<AckScope | null>(null)
  const generationRef = useRef(0)
  const inFlightRef = useRef(false)
  const [view, setView] = useState<StudyAckView | null>(null)

  useLifetimeEffect(() => () => { generationRef.current += 1 }, [])

  const identityHolds = useCallback((owner: string | null, token: number): boolean => {
    if (!owner) return false
    if (viewerId !== undefined && !guardRef.current.isCurrent(token)) return false
    return getSrsQueueOwner() === owner
  }, [viewerId])

  const publish = useCallback((scope: AckScope, outcome: ScopedFlushOutcome) => {
    const total = scope.keys.length
    if (outcome.status === 'identity-unavailable' || !identityHolds(scope.owner, scope.token)) {
      setView({ phase: 'identity-unavailable', total, acked: scope.acked.size })
      return
    }
    if (outcome.status === 'sent') {
      for (const k of outcome.acked) if (scope.keys.includes(k)) scope.acked.add(k)
      for (const k of outcome.skipped) if (scope.keys.includes(k) && !scope.acked.has(k)) scope.skipped.add(k)
    }
    const acked = scope.acked.size
    // 적용 없이 내려진(skipped) 키는 저장으로 세지 않는다 → 「모두 저장」이 아니라 미확인 문구. 다시 보낼 것은 아니다.
    const retryable = total - acked - scope.skipped.size
    // 대기열에 넣지 못한(확인 못 한) 평가가 있으면 범위 키를 모두 ACK 받아도 모두 저장이 아니다(F02).
    if (total > 0 && acked === total && !scope.captureIncomplete) setView({ phase: 'acknowledged', total, acked })
    else setView({ phase: 'unconfirmed', total, acked, remaining: total - acked, skipped: scope.skipped.size, retrying: false, canRetry: retryable > 0, captureIncomplete: scope.captureIncomplete })
  }, [identityHolds])

  const settle = useCallback((scope: AckScope, generation: number, pending: Promise<ScopedFlushOutcome>) => {
    inFlightRef.current = true
    pending
      .catch((): ScopedFlushOutcome => ({ status: 'failed', acked: [], missing: [] }))
      .then((outcome) => {
        if (!activeRef.current || generationRef.current !== generation || scopeRef.current !== scope) return
        inFlightRef.current = false
        publish(scope, outcome)
      })
  }, [activeRef, publish])

  const begin = useCallback((completion: StudyCompletion) => {
    if (scopeRef.current) return
    const scope: AckScope = { owner: completion.owner, keys: [...completion.keys], acked: new Set<string>(), skipped: new Set<string>(), token: guardRef.current.token(), captureIncomplete: completion.captureIncomplete === true }
    scopeRef.current = scope
    if (!scope.owner) {
      setView({ phase: 'identity-unavailable', total: scope.keys.length, acked: 0 })
      return
    }
    setView({ phase: 'checking', total: scope.keys.length, acked: 0 })
    settle(scope, generationRef.current, completion.initial)
  }, [settle])

  const retry = useCallback(() => {
    const scope = scopeRef.current
    if (!scope || inFlightRef.current || !activeRef.current) return
    const remaining = scope.keys.filter((k) => !scope.acked.has(k) && !scope.skipped.has(k))
    if (remaining.length === 0) return
    // 보내기 직전 계정을 다시 확인한다 — 다른 사람 · 로그아웃이면 보내지 않는다.
    if (!scope.owner || !identityHolds(scope.owner, scope.token)) {
      generationRef.current += 1
      setView({ phase: 'identity-unavailable', total: scope.keys.length, acked: scope.acked.size })
      return
    }
    inFlightRef.current = true
    setView({ phase: 'unconfirmed', total: scope.keys.length, acked: scope.acked.size, remaining: scope.keys.length - scope.acked.size, skipped: scope.skipped.size, retrying: true, canRetry: true, captureIncomplete: scope.captureIncomplete })
    settle(scope, generationRef.current, flushScopedPending(scope.owner, remaining))
  }, [activeRef, identityHolds, settle])

  // 완료 화면이 떠 있는 동안 계정이 바뀌면(A→B · 로그아웃) 이 화면의 상태 · 다시 보내기를 거둔다. 진행 중 응답도 낡은 것이 된다.
  useEffect(() => {
    const scope = scopeRef.current
    if (!scope || viewerId === undefined || authStatus !== 'changed') return
    generationRef.current += 1
    setView((prev) => (prev?.phase === 'identity-unavailable' ? prev : { phase: 'identity-unavailable', total: scope.keys.length, acked: scope.acked.size }))
  }, [authStatus, viewerId, view])

  return { view, begin, retry }
}

/** 출처 세션의 「목록으로」 — 끝 · 빈 상태 · 실패에서 같은 목록으로 */
function SourceBackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      data-testid="vocab-source-study-back"
      className="inline-flex min-h-[44px] items-center rounded-md bg-bg2 px-s-5 font-display text-[13px] font-semibold text-t1 no-underline transition-colors duration-normal hover:bg-bg3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
    >
      이 목록으로 돌아가기
    </Link>
  )
}

/** 학습 · 복습 완료 화면 — 출처 범위가 있으면 그 목록으로만 돌아간다. */
export function StudyDoneScreen({
  count,
  screenName,
  backHref,
  mapBack,
  source,
  articleContext = null,
  ack = null,
  onRetry,
}: {
  /** 저장 확인 상태(T-0433). 없으면 저장 여부를 말하지 않는다 — 일정 반영을 약속하지 않는다. */
  ack?: StudyAckView | null
  onRetry?: () => void
  count: number
  screenName: string
  backHref: string
  mapBack: WordVaultStudyClientProps['mapBack']
  source: WordVaultStudyClientProps['source']
  articleContext?: WordVaultStudyClientProps['articleContext']
}) {
  const nextChoice = !mapBack && count > 0 && source && !source.error && articleContext
    ? articleNextPracticeChoice(articleContext.articleId)
    : NEXT_READING_CHOICE
  return (
      <div className="mx-auto flex max-w-[480px] flex-col items-center px-s-4 py-s-16 text-center">
        <h1 className="sr-only">{screenName} 완료</h1>
        <div className="mb-s-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg2 text-t2">
          <Check size={22} aria-hidden />
        </div>
        <h2 className="mb-s-2 break-keep font-editorial text-[24px] font-[500] leading-snug tracking-[-0.015em] text-t1">
          오늘 잘 마쳤어요
        </h2>
        <p className="mb-s-3 break-keep font-body text-sm text-t2">
          {count}개를 {screenName}했어요.
        </p>
        <StudyAckStatus ack={ack} onRetry={onRetry} />
        <div className="flex flex-col items-stretch gap-s-2 sm:flex-row">
          <Link
            href={backHref}
            className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-bg2 px-s-5 font-display text-[13px] font-semibold text-t1 no-underline transition-colors duration-normal hover:bg-bg3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
          >
            {mapBack ? '학습 지도로 돌아가기' : source ? '이 목록으로 돌아가기' : '돌아가기'}
          </Link>
          {/* 출처 목록(text:/set:)에서 왔으면 두 번째 길을 두지 않는다 — 필터 없는 전체 목록은 읽던 자료와의 연결을 끊는다.
              첫 버튼이 이미 그 목록으로 돌아간다. */}
          {!source && (
          <>
          {/* 복습 화면은 "지금 복습할 것" 만 담으므로, 방금 학습한 뒤에도 비어 있을 수 있다.
              그래서 목록을 두 번째 길로 함께 둔다 — 막다른 화면을 만들지 않는다. */}
          <Link
            href={vocabMapLink('/wordvault/browse', mapBack)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-md px-s-5 font-display text-[13px] font-semibold text-t2 no-underline transition-colors duration-normal hover:bg-bg2 hover:text-t1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
          >
            내 단어 보기 →
          </Link>
          </>
          )}
          {/* R0 — 어휘 복습 뒤 다음에 읽을 글을 스스로 고르는 보조 선택(기사 연습 완료와 같은 서가 · 같은 문구).
              지도에서 온 복습은 지도가 다음 단계를 정하므로 넣지 않는다. 처방 · 평가 · 기록이 아니다. */}
          {!mapBack && (
          <Link href={nextChoice.href} data-testid="study-done-next-reading" className="inline-flex min-h-[44px] items-center justify-center rounded-md px-s-5 font-display text-[13px] font-semibold text-t2 no-underline transition-colors duration-normal hover:bg-bg2 hover:text-t1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]">
            {nextChoice.label}
          </Link>
          )}
        </div>
      </div>
  )
}

/**
 * 저장 확인 상태 한 줄 + (미확인일 때만) 남은 원래 평가 다시 보내기 단추 하나.
 * 「간격에 맞춰 다시 만난다」는 모든 평가의 명시적 ACK 가 있을 때만 말한다. 서버 오류 원문은 보이지 않는다.
 */
function StudyAckStatus({ ack, onRetry }: { ack: StudyAckView | null; onRetry?: () => void }) {
  const statusRef = useRef<HTMLParagraphElement>(null)
  const hadFocusRef = useRef(false)
  const showButton = ack?.phase === 'unconfirmed' && ack.canRetry && !!onRetry
  // 단추에 초점이 있던 채 단추가 사라지면(모두 확인 · 계정 확인 불가) 초점을 상태 문장으로 옮긴다 — 초점이 body 로 떨어지지 않게.
  useEffect(() => {
    if (!showButton && hadFocusRef.current) {
      hadFocusRef.current = false
      statusRef.current?.focus()
    }
  }, [showButton])
  const message = !ack
    ? `이번 평가의 저장 여부는 이 화면에서 확인하지 않았어요.`
    : ack.phase === 'checking'
      ? `평가 ${ack.total}개의 저장을 확인하고 있어요.`
      : ack.phase === 'acknowledged'
        ? `평가 ${ack.total}개가 모두 저장됐어요. 방금 평가한 간격에 맞춰 다시 만나게 돼요.`
        : ack.phase === 'identity-unavailable'
          ? '로그인 상태를 확인하지 못해 이 화면에서는 저장을 확인할 수 없어요. 확인되지 않은 평가는 같은 계정으로 다시 들어오면 그때 보내져요.'
          : ack.captureIncomplete && ack.remaining === 0 && !ack.skipped
            ? `보낸 평가 ${ack.total}개는 저장됐어요. 다만 이 기기에 남기지 못한 평가가 있어 모든 평가의 저장을 확인할 수는 없어요.`
            : ack.total === 0
              ? '이번 평가의 저장을 확인하지 못했어요.'
              : `평가 ${ack.total}개 중 ${ack.remaining}개의 저장을 아직 확인하지 못했어요.${ack.canRetry ? ' 다시 매기지 않고 원래 평가 그대로 보낼 수 있어요.' : ''}${ack.skipped ? ` 그중 ${ack.skipped}개는 단어장에 없는 단어라 복습 일정에 저장되지 않았어요(연습으로만 남아요).` : ''}${ack.captureIncomplete ? ' 이 기기에 남기지 못한 평가는 확인할 수 없어요.' : ''}`
  return (
    <div className="mb-s-6 flex w-full flex-col items-center gap-s-3">
      <p
        ref={statusRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        data-testid="study-done-ack"
        data-phase={ack?.phase ?? 'none'}
        className="break-keep font-body text-sm text-t2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
      >
        {message}
      </p>
      {showButton && ack?.phase === 'unconfirmed' && (
        <button
          type="button"
          data-testid="study-done-ack-retry"
          aria-disabled={ack.retrying || undefined}
          onFocus={() => { hadFocusRef.current = true }}
          onBlur={() => { hadFocusRef.current = false }}
          onClick={() => { if (!ack.retrying) onRetry?.() }}
          className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-bd bg-bg px-s-5 font-display text-[13px] font-semibold text-t1 transition-colors duration-normal hover:bg-bg2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] aria-disabled:cursor-wait aria-disabled:text-t2 break-keep"
        >
          {ack.retrying ? '보내는 중…' : `남은 평가 ${ack.remaining - (ack.skipped ?? 0)}개 다시 보내기`}
        </button>
      )}
    </div>
  )
}
