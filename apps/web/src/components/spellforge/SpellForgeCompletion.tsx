// apps/web/src/components/spellforge/SpellForgeCompletion.tsx
// SpellForge 세션 종료 화면 — 통계 + 다음 추천 (§17.3 추천 축 3곳 중 1곳)

'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { SpellForgeWord } from '@/types/spellforge'

import { NextActionCard } from '@/components/recommend/NextActionCard'
import type { ContentRef } from '@/lib/content/content-ref'
import type { RecommendedAction } from '@/lib/recommend/types'
import { useRecordGameScore } from '@/lib/scores/record-score'
import { MissedWordRetype, missedRetypeScope, type MissedRetypeSession } from './MissedWordRetype'
import { MissedMeaningRecall } from './MissedMeaningRecall'
import { StreakBadge } from '@/components/learner/StreakBadge'
import { VsPreviousLine } from '@/components/learner/VsPreviousLine'
import { spellCompletionArt, spellCompletionHeadline } from '@/lib/spellforge/completion-headline'

interface SpellForgeCompletionProps {
  totalWords: number
  correctCount: number
  /** 세션 시작 시각 — 컴포넌트 마운트 시 1회 lazy 계산 */
  startedAt: Date
  /** 세션 종료 시 복귀 경로 — 페이지가 ?from/스코프로 계산. */
  backHref: string
  /** 무엇으로 학습했나 — scores 콘텐츠 귀속(없으면 자료 미상으로 남는다). */
  content?: ContentRef
  /** §17.3 추천 축 — 부모가 주입 */
  recommendation?: RecommendedAction
  /** 이 연습의 주인(서버가 단어를 읽은 사용자) — 주면 저장 시점의 사용자와 다를 때 점수를 적재하지 않는다(record-score expectedUserId) */
  viewerId?: string | null
  /** 이 판에서 놓친 낱말 — 건너뛴 것 · 한 번 이상 틀린 것. 화면 복기용(기록하지 않는다). */
  missedWords?: MissedWord[]
  /** Current parent session capability; absence preserves existing recap-only callers. */
  retypeSession?: MissedRetypeSession
  /** 이 판을 마치면 며칠째 연속인지 — 서버 계산. null·0 이면 배지 없음 */
  streakAfter?: number | null
}

/** skipped = 건너뜀 · retried = 틀린 뒤 다시 입력 */
export type MissKind = 'skipped' | 'retried'
export interface MissedWord {
  word: Pick<SpellForgeWord, 'id' | 'text' | 'meaning'>
  kind: MissKind
  /** T-0238 이번 판에서 처음 틀리게 제출한 입력(없으면 없음 — 건너뜀만 · 확인 전 신원 · 다른 판). 철자 확인 뒤에만 보인다. */
  firstError?: string | null
  /** T-0265 본인 확인된 화면의 내 단어장 검색 경로(없으면 링크 없음). 철자 확인 뒤에만 보인다. */
  vaultSearchHref?: string | null
}

const MISS_LABEL: Record<MissKind, string> = { skipped: '건너뜀', retried: '틀린 뒤 다시 씀' }
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'
const useLifetimeEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** 지금 이 낱말에 복기 권한이 있는가 — 렌더 때 값이 아니라 호출 시점의 세션 권한을 다시 묻는다. */
function canRecallMeaning(session: MissedRetypeSession | undefined, word: MissedWord['word']): boolean {
  return Boolean(session && word.text.trim() && word.meaning.trim() && session.available && session.canRetype(session.key, word))
}

/** 놓친 낱말 한 줄 — 뜻을 보고 철자를 먼저 떠올린 뒤 「철자 확인」으로 대조한다. 확인은 기록하지 않는다. */
export function MissedWordRow({ miss, retypeSession }: { miss: MissedWord; retypeSession?: MissedRetypeSession }) {
  const [shown, setShown] = useState(false)
  const id = useId()
  // 뜻 떠올리기는 연 낱말 신원(scope)에만 묶인다 — 신원이 바뀌면 렌더 중에 닫힌 것으로 계산돼 첫 화면부터 초기화된다.
  const scope = retypeSession ? missedRetypeScope(retypeSession.key, miss.word, miss.kind, retypeSession.available) : null
  const [meaningScope, setMeaningScope] = useState<string | null>(null)
  const openRef = useRef<string | null>(null)
  const scopeRef = useRef(scope)
  const live = useRef(true)
  const pendingFocus = useRef(false)
  const openerRef = useRef<HTMLButtonElement>(null)
  useLifetimeEffect(() => { scopeRef.current = scope })
  useLifetimeEffect(() => { live.current = true; return () => { live.current = false } }, [])
  useEffect(() => {
    if (!pendingFocus.current) return
    pendingFocus.current = false
    openerRef.current?.focus()
  })
  const capable = canRecallMeaning(retypeSession, miss.word)
  // 신원 · 권한이 바뀐 것을 보면 연 주인을 버린다 — A→B→A · 권한 회복 뒤에도 다시 열 때까지 닫혀 있다.
  const observed = `${scope}|${capable}`
  const [seen, setSeen] = useState(observed)
  if (seen !== observed) {
    setSeen(observed)
    setMeaningScope(null)
    openRef.current = null
  }
  const meaningOpen = seen === observed && capable && scope !== null && meaningScope === scope
  const allowedFor = (s: string | null) => () => live.current && s !== null && scopeRef.current === s && canRecallMeaning(retypeSession, miss.word)
  const openMeaning = () => {
    if (!allowedFor(scope)()) return
    openRef.current = scope
    setShown(false)
    setMeaningScope(scope)
  }
  const closeMeaning = (s: string | null) => () => {
    // 낡은 닫기(이전 낱말·이전 세션)는 지금 열린 초안을 버리지 못한다.
    if (!live.current || s === null || openRef.current !== s || scopeRef.current !== s) return
    openRef.current = null
    setMeaningScope(null)
    pendingFocus.current = true
  }
  if (meaningOpen) {
    return (
      <li className="flex flex-col gap-1 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-left" data-testid="sf-miss">
        <span className="self-end break-keep font-display text-[11px] font-[700] text-[var(--t2)]">{MISS_LABEL[miss.kind]}</span>
        <MissedMeaningRecall key={scope} word={miss.word} allowed={allowedFor(scope)} onClose={closeMeaning(scope)} />
      </li>
    )
  }
  return (
    <li className="flex flex-col gap-1 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-left" data-testid="sf-miss">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 break-keep font-body text-[14px] text-[var(--t1)]">{miss.word.meaning}</span>
        <span className="shrink-0 break-keep font-display text-[11px] font-[700] text-[var(--t2)]">{MISS_LABEL[miss.kind]}</span>
        <button
          type="button"
          aria-expanded={shown}
          aria-controls={id}
          onClick={() => setShown((v) => !v)}
          className={`inline-flex min-h-[44px] shrink-0 items-center rounded-[var(--r-md)] border border-[var(--bd)] px-3 font-display text-[12px] font-[700] text-[var(--t1)] hover:border-[var(--p)] ${FOCUS}`}
        >
          {shown ? '철자 가리기' : '철자 확인'}
        </button>
      </div>
      <p id={id} className="font-english text-[16px] font-[600] tracking-[0.02em] text-[var(--t1)]" data-testid="sf-miss-spelling">
        {shown ? miss.word.text : <span className="text-[13px] font-[500] text-[var(--t2)] font-body">뜻을 보고 철자를 먼저 떠올려 보세요</span>}
      </p>
      {shown && miss.firstError ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1" data-testid="sf-miss-compare">
          <dt className="break-keep font-display text-[11px] font-[700] text-[var(--t2)]">처음 틀리게 제출한 입력</dt>
          <dd className="m-0 break-all font-english text-[15px] text-[var(--t1)]" data-testid="sf-miss-first-error">
            {miss.firstError}
          </dd>
          <dt className="break-keep font-display text-[11px] font-[700] text-[var(--t2)]">정답 철자</dt>
          <dd className="m-0 break-all font-english text-[15px] font-[600] text-[var(--t1)]">{miss.word.text}</dd>
        </dl>
      ) : null}
      {shown && miss.vaultSearchHref ? (
        <Link
          href={miss.vaultSearchHref}
          prefetch={false}
          data-testid="sf-miss-vault-search"
          className={`inline-flex min-h-[44px] items-center self-start rounded-[var(--r-md)] px-1 font-display text-[12px] font-[700] text-[var(--t2)] underline-offset-2 hover:text-[var(--p)] hover:underline ${FOCUS}`}
        >
          내 단어장에서 이 낱말 찾기
        </Link>
      ) : null}
      {retypeSession && (
        <MissedWordRetype key={missedRetypeScope(retypeSession.key, miss.word, miss.kind, retypeSession.available)} word={miss.word} session={retypeSession} hideSpelling={() => setShown(false)} />
      )}
      {capable && (
        <button ref={openerRef} type="button" data-testid="sf-miss-meaning-open" onClick={openMeaning}
          className={`inline-flex min-h-[44px] items-center self-start rounded-[var(--r-md)] px-2 font-display text-[13px] font-[700] text-[var(--p)] hover:bg-[var(--bg2)] ${FOCUS}`}>
          영어 보고 뜻 떠올리기
        </button>
      )}
    </li>
  )
}

/** 돌아갈 곳의 이름 — 경로가 실제로 무엇인지에 맞춘다(글이 아니면 「스크립트」라고 부르지 않는다). */
export function backLabel(href: string): string {
  return href.startsWith('/text/') ? '읽던 글로 돌아가기' : '돌아가기'
}

export function SpellForgeCompletion({
  totalWords,
  correctCount,
  startedAt,
  backHref,
  content,
  recommendation,
  viewerId,
  missedWords = [],
  retypeSession,
  streakAfter = null,
}: SpellForgeCompletionProps) {
  // 마운트 시점에 durationMs 1회 캡처 — 이후 리렌더에 영향 없음
  const [durationMs] = useState(() => Date.now() - startedAt.getTime())

  const minutes = Math.max(1, Math.round(durationMs / 60000))
  const accuracy = totalWords > 0 ? Math.round((correctCount / totalWords) * 100) : 0

  // 게임 세션 점수 적재 (scores) — 완료 화면 1회.
  useRecordGameScore({
    module: 'spellforge',
    score: correctCount,
    totalQuestions: totalWords,
    correctCount,
    accuracy,
    durationSeconds: Math.round(durationMs / 1000),
    content,
    metadata: { totalWords, correctCount },
    ...(viewerId !== undefined ? { expectedUserId: viewerId } : {}),
  })

  return (
    <section className="flex flex-1 items-center justify-center bg-[var(--reading-bg)] p-8">
      {/* PC lg: 왼쪽 = 결과 요약(sticky) · 오른쪽 = 틀린 낱말·다음 행동 */}
      <div className="w-full max-w-[600px] text-center lg:grid lg:max-w-[1080px] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-12">
        <div data-slot="summary" className="lg:sticky lg:top-20">
        {/* 플래시카드 완료와 같은 인물 원화(2026-12-15) — 장식이라 alt="" */}
        <Image
          src={spellCompletionArt(correctCount, totalWords)}
          alt=""
          width={480}
          height={480}
          priority
          className="mx-auto mb-6 h-[168px] w-[168px] select-none rounded-full object-cover [mask-image:radial-gradient(circle,black_62%,transparent_72%)] motion-safe:animate-[celebrate_1s_var(--ease-spring)]"
        />

        <h1 className="mb-2 font-editorial text-[32px] font-[800] text-[var(--t1)]">
          {spellCompletionHeadline(correctCount, totalWords)}
        </h1>
        <p className="mb-8 font-english text-[16px] italic text-[var(--t2)]">
          {totalWords}개의 단어와 함께한 {minutes}분의 깊은 시간
        </p>
        <StreakBadge days={streakAfter} className="-mt-5 mb-8" />

        <div className="mb-8 grid grid-cols-3 gap-3">
          <Stat value={totalWords} label="학습한 단어" order={0} />
          <Stat value={`${minutes}m`} label="학습 시간" order={1} />
          <Stat value={`${accuracy}%`} label="정확도" order={2} />
        </div>
        <VsPreviousLine module="spellforge" accuracy={totalWords > 0 ? accuracy : null} downHint={missedWords.length > 0 ? '틀린 낱말을 아래에서 한 번 더 써 보면 다음에 남아요' : undefined} className="-mt-4 mb-8" />
        </div>
        <div data-slot="detail" className="min-w-0 lg:text-left">

        {missedWords.length > 0 && (
          <section className="mb-8 text-left" aria-labelledby="sf-miss-h">
            <h2 id="sf-miss-h" className="mb-3 break-keep font-display text-[14px] font-[700] text-[var(--t1)]">
              놓친 낱말 다시 떠올리기
              <span className="ml-2 font-mono text-[11px] font-[500] text-[var(--t2)]">{missedWords.length}개</span>
            </h2>
            <ul className="flex flex-col gap-2">
              {missedWords.map((m) => (
                <MissedWordRow key={`${m.word.id}|${m.word.text}`} miss={m} retypeSession={retypeSession} />
              ))}
            </ul>
          </section>
        )}

        {/* §17.3 추천 축 (3곳 중 1곳: 세션 종료 직후) */}
        {recommendation && (
          <div className="mb-8 text-left">
            <NextActionCard
              recommendation={recommendation}
              prelude="잘 마쳤어요. 다음으로 무엇을 해볼까요?"
            />
          </div>
        )}

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
          <Link
            href={backHref}
            data-testid="sf-back"
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--t2)] no-underline transition-colors hover:border-[var(--p)] hover:text-[var(--p)] ${FOCUS}`}
          >
            {backLabel(backHref)}
          </Link>
          {/* 놓친 낱말만 모은 묶음은 없다 — 목적지를 사실대로 「전체 단어장」이라 부른다. */}
          <Link
            href="/wordvault"
            data-testid="sf-wordvault"
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-5 py-3 font-display text-[13px] font-[700] text-[var(--t2)] no-underline transition-colors hover:border-[var(--p)] hover:text-[var(--p)] ${FOCUS}`}
          >
            전체 단어장으로
          </Link>
        </div>
        </div>
      </div>
    </section>
  )
}

function Stat({ value, label, order = 0 }: { value: string | number; label: string; order?: number }) {
  // 완료 순간을 한 장씩 차례로 드러낸다(2026-12-15 독립 채점 감성 6.3 — 「보상 순간이 정적」). 줄인 모션은 페이드만
  return (
    <div
      data-completion-stat
      style={{ animationDelay: `${300 + order * 140}ms` }}
      className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 motion-safe:animate-[vf-rise_var(--dur-slow,480ms)_var(--ease-spring)_both] motion-reduce:animate-[vf-fade_240ms_ease-out_both]"
    >
      <p className="mb-1.5 font-display text-[32px] font-[800] tabular-nums leading-none text-[var(--t1)]">
        {value}
      </p>
      <p className="font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
        {label}
      </p>
    </div>
  )
}
