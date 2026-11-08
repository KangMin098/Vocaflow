// apps/web/src/components/flashcard/DifficultWordRecall.tsx

'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import type { SessionStats } from '@/types/flashcard'

type DifficultWord = SessionStats['difficultWords'][number]

/** 직접 쓴 짧은 초안의 최대 길이 — 채점하지 않는 회상 메모라 한 줄이면 충분하다. */
export const RECALL_DRAFT_MAX = 60

interface DifficultWordRecallProps {
  /** 실제 세션 결과 — 이 객체가 바뀌면 진행 중이던 회상 상태를 첫 표시 전에 버린다. */
  stats: SessionStats
  /** 기존 낱말 조회 링크(T-0318 안전 복귀 포함) — 부모가 계산해 그대로 넘긴다. */
  lookupHref: (word: DifficultWord['word']) => string
}

interface RecallState {
  source: SessionStats
  signature: string
  /** 진행 중인 단어 id — null 이면 기본 목록. */
  activeId: string | null
  /** 회상을 시작한 버튼의 단어 id — 닫으면 그 버튼으로 초점을 돌린다. */
  triggerId: string | null
  draft: string
  revealed: boolean
}

function hasMeaning(dw: DifficultWord): boolean {
  return typeof dw.word.meaning === 'string' && dw.word.meaning.trim().length > 0
}

function signatureOf(words: DifficultWord[]): string {
  return JSON.stringify(words.map((dw) => [dw.word.id, dw.word.text, dw.word.meaning, dw.word.exampleSentence, dw.word.exampleTranslation]))
}

function initialState(stats: SessionStats): RecallState {
  return {
    source: stats,
    signature: signatureOf(stats.difficultWords),
    activeId: null,
    triggerId: null,
    draft: '',
    revealed: false,
  }
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'

const SECONDARY_BUTTON = `inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors hover:border-[var(--p)] hover:text-[var(--p)] ${FOCUS_RING}`

/**
 * 「어려웠던 단어」 안의 채점 없는 다시 떠올리기.
 * 단어 하나를 골라 뜻을 먼저 떠올려 보고(초안은 선택), 직접 「뜻 확인」을 눌러 등록된 뜻과 비교한다.
 * 점수·복습 일정·학습 기록·요청·저장을 만들지 않는다. 이 화면에서 이미 본 뜻이므로 독립 평가가 아니다.
 */
export function DifficultWordRecall({ stats, lookupHref }: DifficultWordRecallProps) {
  const [state, setState] = useState<RecallState>(() => initialState(stats))

  // 결과 객체나 단어 id·철자·뜻·예문·번역이 바뀌면 첫 표시 전에 초기화한다(렌더 중 파생 — effect 로 미루면 한 프레임 낡은 회상이 보인다).
  const signature = signatureOf(stats.difficultWords)
  let current = state
  if (state.source !== stats || state.signature !== signature) {
    current = initialState(stats)
    setState(current)
  }

  const triggerRefs = useRef(new Map<string, HTMLButtonElement>())
  const draftRef = useRef<HTMLInputElement>(null)
  const pendingFocus = useRef<'draft' | { trigger: string } | null>(null)

  useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    if (target === 'draft') draftRef.current?.focus()
    else triggerRefs.current.get(target.trigger)?.focus()
  })

  const words = stats.difficultWords
  const recallable = words.filter(hasMeaning)
  const activeIndex = current.activeId === null ? -1 : recallable.findIndex((dw) => dw.word.id === current.activeId)
  const active = activeIndex >= 0 ? recallable[activeIndex] : null

  // 갱신은 모두 이 결과 객체에 묶는다 — 결과가 바뀐 뒤 늦게 불린 낡은 콜백은 새 상태를 건드리지 못한다.
  const owned = (update: (prev: RecallState) => RecallState) => {
    const source = stats
    setState((prev) => (prev.source === source && prev.signature === signatureOf(source.difficultWords) ? update(prev) : prev))
  }

  // 초점 의도는 갱신이 받아들여진 뒤에만 남긴다 — 거부된 낡은 콜백이 초점을 끌어가지 않게.
  const start = (id: string) => {
    owned((prev) => {
      if (prev.activeId !== null) return prev
      pendingFocus.current = 'draft'
      return { ...prev, activeId: id, triggerId: id, draft: '', revealed: false }
    })
  }
  const close = () => {
    // 이 화면이 그린 단어를 닫을 때만 — 다음 단어로 넘어간 뒤 남은 이전 단어의 닫기는 무효다.
    const expected = current.activeId
    owned((prev) => {
      if (expected === null || prev.activeId !== expected) return prev
      if (prev.triggerId) pendingFocus.current = { trigger: prev.triggerId }
      return { ...prev, activeId: null, draft: '', revealed: false }
    })
  }
  const move = (direction: -1 | 1) => {
    const following = recallable[activeIndex + direction]
    if (!following || current.activeId === null) return
    const expected = current.activeId
    owned((prev) => {
      if (prev.activeId !== expected) return prev
      pendingFocus.current = 'draft'
      return { ...prev, activeId: following.word.id, draft: '', revealed: false }
    })
  }
  const toggleReveal = () => {
    const expected = current.activeId
    owned((prev) => (prev.activeId === expected ? { ...prev, revealed: !prev.revealed } : prev))
  }
  const editDraft = (value: string) => {
    const expected = current.activeId
    owned((prev) => (prev.activeId === expected ? { ...prev, draft: value.slice(0, RECALL_DRAFT_MAX) } : prev))
  }

  if (active) {
    const isLast = activeIndex === recallable.length - 1
    const draft = current.draft.trim()
    const example = active.word.exampleSentence.trim()
    const translation = active.word.exampleTranslation?.trim()
    return (
      <div
        data-testid="difficult-recall-panel"
        className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 text-left"
      >
        <p className="mb-1 font-display text-[12px] font-[700] text-[var(--t2)] [word-break:keep-all]">
          채점하지 않는 추가 연습 · {activeIndex + 1}/{recallable.length}
        </p>
        <p className="mb-4 font-body text-[13px] text-[var(--t2)] [word-break:keep-all]">
          점수·복습 일정에 반영되지 않아요. 방금 목록에서 본 뜻이라 실력 평가가 아니라 다시 떠올려 보는 연습이에요.
        </p>
        <p lang="en" className="mb-4 font-english text-[24px] font-[700] text-[var(--t1)]">
          {active.word.text}
        </p>

        <label htmlFor="difficult-recall-draft" className="mb-1 block font-display text-[13px] font-[700] text-[var(--t1)] [word-break:keep-all]">
          떠오르는 뜻 (선택 · {RECALL_DRAFT_MAX}자 이내)
        </label>
        <input
          id="difficult-recall-draft"
          ref={draftRef}
          type="text"
          value={current.draft}
          maxLength={RECALL_DRAFT_MAX}
          autoComplete="off"
          onChange={(event) => editDraft(event.target.value)}
          className={`mb-4 min-h-[44px] w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-body text-[15px] text-[var(--t1)] ${FOCUS_RING}`}
        />

        {current.revealed && (
          <dl data-testid="difficult-recall-compare" className="mb-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--r-md)] border border-[var(--bd)] p-3">
              <dt className="mb-1 font-display text-[12px] font-[700] text-[var(--t2)]">내가 떠올린 뜻</dt>
              <dd className="font-body text-[15px] text-[var(--t1)] [overflow-wrap:anywhere] [word-break:keep-all]">
                {draft.length > 0 ? draft : <span className="text-[var(--t2)]">입력하지 않음</span>}
              </dd>
            </div>
            <div className="rounded-[var(--r-md)] border border-[var(--p)] p-3">
              <dt className="mb-1 font-display text-[12px] font-[700] text-[var(--t2)]">등록된 뜻</dt>
              <dd className="font-body text-[15px] text-[var(--t1)] [overflow-wrap:anywhere] [word-break:keep-all]">{active.word.meaning}</dd>
            </div>
          </dl>
        )}

        {current.revealed && example && (
          <details key={active.word.id} data-testid="difficult-recall-example" className="mb-4 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3">
            <summary className={`min-h-[44px] cursor-pointer rounded-[var(--r-md)] py-3 font-display text-[13px] font-[700] text-[var(--t1)] [word-break:keep-all] ${FOCUS_RING}`}>
              학습 카드의 예문 보기
            </summary>
            <div className="pb-3">
              <p lang="en" className="font-english text-[15px] leading-relaxed text-[var(--t1)] [overflow-wrap:anywhere]">{example}</p>
              {translation && <p className="mt-2 font-body text-[13px] leading-relaxed text-[var(--t2)] [word-break:keep-all] [overflow-wrap:anywhere]">{translation}</p>}
            </div>
          </details>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={toggleReveal} aria-expanded={current.revealed} className={SECONDARY_BUTTON}>
            {current.revealed ? '뜻 다시 가리기' : '뜻 확인하고 비교'}
          </button>
          {activeIndex > 0 && (
            <button type="button" onClick={() => move(-1)} className={SECONDARY_BUTTON}>
              이전 단어
            </button>
          )}
          {!isLast && (
            <button type="button" onClick={() => move(1)} className={SECONDARY_BUTTON}>
              다음 단어
            </button>
          )}
          <button type="button" onClick={close} className={SECONDARY_BUTTON}>
            {isLast ? '목록으로 돌아가기' : '연습 닫기'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {words.map((dw) => {
        const canRecall = hasMeaning(dw)
        return (
          <div key={dw.word.id} className="flex items-stretch gap-2">
            <Link
              // ⚠️ `/flashcard?word=<id>` 는 searchParams 를 읽지 않는다(실측 2026-08-30) — 실제로 그 낱말을
              //    보여 줄 수 있는 WordVault 조회로 보낸다(`?q=` 는 `lib/wordvault/list-params` 가 읽는다).
              href={lookupHref(dw.word)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3 text-left no-underline transition-all duration-[var(--dur-normal)] hover:translate-x-0.5 hover:border-[var(--p)] hover:shadow-[var(--sh-sm)]"
            >
              <span // 「어려웠던 단어」의 시도 횟수다 — **오류가 아니라 주의**다(DESIGN_SYSTEM §🎯 D6).
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[var(--warning-light)] font-display text-[11px] font-[800] text-[var(--warning-ink)]">
                {dw.attemptCount}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-english text-[16px] font-[600] text-[var(--t1)]">{dw.word.text}</span>
                <span className="block font-body text-[12px] text-[var(--t2)]">{dw.word.meaning}</span>
              </span>
              <span aria-hidden="true" className="text-[var(--t2)]">
                →
              </span>
            </Link>
            {canRecall ? (
              <button
                type="button"
                ref={(node) => {
                  if (node) triggerRefs.current.set(dw.word.id, node)
                  else triggerRefs.current.delete(dw.word.id)
                }}
                onClick={() => start(dw.word.id)}
                aria-label={`${dw.word.text} 뜻 다시 떠올리기 (채점 없음)`}
                className={`${SECONDARY_BUTTON} flex-shrink-0 [word-break:keep-all]`}
              >
                다시 떠올리기
              </button>
            ) : (
              <span className="flex max-w-[120px] flex-shrink-0 items-center font-body text-[12px] text-[var(--t2)] [word-break:keep-all]">
                등록된 뜻이 없어 연습할 수 없어요
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
