// apps/web/src/components/practice/ArticlePracticeBridge.tsx
// R0 — 읽은 같은 기사의 발췌문 안내 연습을 기존 DcpPlayer 로 그린다(/practice/article/[articleId]).
// 채점은 서버 제출(submitArticlePractice → submit_article_practice)로만, 복귀는 그 본인 글로.
// DcpPlayer 의 기존 prop 만 쓴다 — grade·doneCopy·backHref·nextChoice(완료 뒤 「다른 글 살펴보기」, opt-in).
//
// ⚠️ 계정 경계: loader 가 확인한 계정(ownerId)과 브라우저 신원이 **같다고 확인된 때만** 문항을 그리고 제출한다(useStoryAuthGuard).
//   확인 중 · 바뀜이면 문항 · 결과를 숨긴다. 그려 둔 채점 콜백을 나중에 불러도, 응답이 늦게 와도 그 사이 신원이 바뀌었으면 결과를 버린다.

'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'

import { ArticleReadingReference } from '@/components/practice/ArticleReadingReference'
import { DcpPlayer } from '@/components/practice/DcpPlayer'
import { useStoryAuthGuard, type StoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import type { DcpGradeResult, DcpItem } from '@/lib/learner/dcp'
import { submitArticlePractice, type ArticlePracticeContext, type ArticlePracticeGradeResult, type ArticleVocabSource } from '@/lib/learner/article-practice-actions'
import type { ArticleGoalSelection, ArticlePresentation } from '@/lib/learner/article-practice-contract'
import { OUTCOME_UNKNOWN_COPY } from '@/lib/learner/article-practice-contract'
import { READING_GOAL_MEANING, readingGoalTemplate } from '@/lib/learner/reading-goals/template'
import type { ReadingGoalLoad, ReadingGoalRevision } from '@/lib/learner/reading-goals/types'
import { articleNextPracticeChoice, NEXT_READING_CHOICE } from '@/lib/learner/next-reading-choice'
import { readerSource, textSourceFilter } from '@/lib/wordvault/source-filter'

/**
 * 「단어를 몰랐어요」 → 이 기사의 내 단어 목록. 출처는 서버 loader 가 정한 것(vocab)으로 Reader 「단어」 와 **같은 결정**(readerSource)을 쓴다:
 *   발행 기사 세트가 있으면 set: (구독 단어는 text_id 가 비어 있어 text: 로는 0 이었다) · 실제로 없으면 본인 글 text:.
 *   조회 실패(unknown)면 단어 목록을 짐작하지 않고 읽던 글로 보낸다 — 그 화면의 「단어」 가 같은 결정으로 다시 고른다.
 * `from` = 이 글 본문 — SessionFrame 이 sanitizeInternalPath 로 검증해 닫기 · Esc 복귀에 쓴다.
 * 복귀 대상은 읽던 글이지 연습 진행 상태가 아니다(이어 풀기 아님). 전체 Flashcard · 전체 단어장으로 보내지 않는다.
 */
export function articleVocabHref(textId: string, vocab: ArticleVocabSource): string {
  if (vocab.kind === 'unknown') return `/text/${textId}`
  const src = readerSource({ textId, libraryBookId: null, currentChapterWordSet: vocab.kind === 'set' ? { id: vocab.setId } : null })
  const filter = src.kind === 'article-set' ? `set:${src.setId}` : textSourceFilter(textId)
  const qs = new URLSearchParams({ filter, from: `/text/${textId}` })
  return `/wordvault/browse?${qs.toString()}`
}

export const ARTICLE_VOCAB_UNKNOWN_LABEL = '읽던 글에서 단어 다시 보기'

/** 조회 실패(unknown)면 목적지가 읽던 글이므로 「복습하기」 대신 그 이동을 말한다. set · text 는 기본 문구. */
export function articleVocabLabel(vocab: ArticleVocabSource): { vocab: string } | undefined {
  return vocab.kind === 'unknown' ? { vocab: ARTICLE_VOCAB_UNKNOWN_LABEL } : undefined
}

/**
 * 플레이어 결속 키 — 기사 · 본인 글 · 계정 · 본문 세대 중 하나라도 바뀌면 플레이어를 새로 시작한다(R0-REVISIT-READ-01).
 * 그래야 이전 판본에서 모은 다시 보기와 새 본문이 한 화면에 함께 보이지 않는다. 문항 객체 결속은 기존 revisitable 이 맡는다.
 * 본문은 해시로 줄이지 않는다 — 32비트 해시는 다른 본문이 같은 값이 될 수 있다(T-0231 리뷰). 세대(readingGeneration)로 넣는다.
 * T-0248 — 문항 목록 세대(itemsGeneration)도 넣는다. 순서 · 문항 객체가 바뀌면 이전 답 · 채점 · 집계 없이 새로 푼다.
 */
export function articlePlayerKey(articleId: string, textId: string, ownerId: string, readingGeneration: number, itemsGeneration = 0): string {
  return `${articleId}|${textId}|${ownerId}|r${readingGeneration}|i${itemsGeneration}`
}

/** 같은 문항 목록인가 — 길이 · 순서 · 각 문항 **객체**가 모두 같을 때만(같은 id 의 새 payload 객체는 다른 문항). 배열 포장만 바뀐 것은 같다 */
export function sameItemList(a: readonly DcpItem[], b: readonly DcpItem[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i])
}

/** 문항 목록 세대 — 이전 목록과 다르면 다음 세대(같으면 그대로 — 불필요한 재시작 없음) */
export function nextItemsGeneration(prev: { items: readonly DcpItem[]; gen: number }, items: readonly DcpItem[]): { items: readonly DcpItem[]; gen: number } {
  return sameItemList(prev.items, items) ? prev : { items, gen: prev.gen + 1 }
}

/** 본문 세대 — 이전 본문과 **문자열 그대로** 다르면 다음 세대(같으면 그대로). 해시 · 길이 비교 없음 */
export function nextReadingGeneration(prev: { text: string | null; gen: number }, text: string | null): { text: string | null; gen: number } {
  return prev.text === text ? prev : { text, gen: prev.gen + 1 }
}

type Submit = (
  context: ArticlePracticeContext,
  itemId: string,
  answer: { choice?: unknown },
  goal?: ArticleGoalSelection,
  expected?: ArticlePresentation,
) => Promise<ArticlePracticeGradeResult | DcpGradeResult>

const CHANGED: DcpGradeResult = { ok: false, error: '로그인 상태가 바뀌었어요. 글을 다시 열어 주세요.' }
/** 응답을 기다리는 사이 이 연습의 글 · 문항 · 계정 · 고른 목표가 바뀌었다 — 옛 화면의 결과를 새 화면에 보이지 않는다 */
export const SCOPE_CHANGED: DcpGradeResult = { ok: false, error: '그 사이 연습 화면이 바뀌어 이 답의 결과는 보이지 않아요. 지금 화면에서 다시 풀어 주세요.' }

/**
 * DcpPlayer 의 grade(itemId, answer) → 이 문맥(기사 · 본인 글 · 계정)의 제출. 신원이 같을 때만 보내고, 돌아와서도 같을 때만 받는다.
 * Core 1 — goal 이 있으면(학습자가 고른 목표 판) 그대로 실어 보내고, 없으면 기존 4인자 제출 그대로다.
 * isCurrent 가 주어지면 응답이 돌아왔을 때 이 콜백을 만든 화면(글 · 문항 · 계정 · 고른 목표)이 아직 지금 화면인지 본다.
 */
export function makeArticleGrade(
  context: ArticlePracticeContext,
  guard: Pick<StoryAuthGuard, 'getStatus'>,
  submit: Submit = submitArticlePractice,
  goal?: ArticleGoalSelection,
  isCurrent: () => boolean = () => true,
  /** F03 — 그 문항이 화면에 보였던 공개 제시(이 플레이어가 받은 로드 그대로). 있으면 제출에 함께 싣는다 */
  expectedFor: (itemId: string) => ArticlePresentation | undefined = () => undefined,
) {
  return async (itemId: string, answer: Record<string, unknown>): Promise<ArticlePracticeGradeResult | DcpGradeResult> => {
    if (guard.getStatus() !== 'same') return CHANGED
    if (!isCurrent()) return SCOPE_CHANGED
    const expected = expectedFor(itemId)
    let res: ArticlePracticeGradeResult | DcpGradeResult
    try {
      res = expected
        ? await submit(context, itemId, { choice: answer.choice }, goal, expected)
        : goal
          ? await submit(context, itemId, { choice: answer.choice }, goal)
          : await submit(context, itemId, { choice: answer.choice })
    } catch {
      // 전송이 끊겨도 서버가 이미 기록했을 수 있다. 현재 계정 · 화면 검사는 아래에서 그대로 거친다.
      res = { ok: false, error: OUTCOME_UNKNOWN_COPY, outcomeUnknown: true }
    }
    if (guard.getStatus() !== 'same') return CHANGED
    return isCurrent() ? res : SCOPE_CHANGED
  }
}

// ── Core 1 — 고른 목표 ─────────────────────────────────────────────

/** 고를 수 있는 목표 — 서버가 확인한 이 계정의 목록에서 지금 진행 중이고 문구를 아는 판만(최신 판 그대로). 다른 계정 응답 · 실패면 없음 */
export function activeGoalChoices(load: ReadingGoalLoad | { state: 'loading' } | null | undefined, ownerId: string): ReadingGoalRevision[] {
  if (!load || load.state !== 'own' || load.ownerId !== ownerId) return []
  return load.goals.filter((g) => g.lifecycle === 'active' && readingGoalTemplate(g.templateId, g.templateVersion) !== null)
}

/** 목표 판 문구 — 그 판본의 검토 문구(모르는 판본은 고를 수 없다) */
export function goalWording(g: Pick<ReadingGoalRevision, 'templateId' | 'templateVersion'>): string {
  return readingGoalTemplate(g.templateId, g.templateVersion)?.wording ?? ''
}

/**
 * 목표를 처음 저장한 날 — 이미 받은 load.history 의 그 목표 create 개정에서(새 조회 없음). 없으면 null(지어내지 않는다).
 * 같은 템플릿 문구의 목표가 여럿일 때 학습자가 구별할 단서다.
 */
export function goalCreatedAt(load: ReadingGoalLoad | { state: 'loading' } | null | undefined, goalId: string): string | null {
  if (!load || load.state !== 'own') return null
  const created = load.history.find((h) => h.goalId === goalId && h.action === 'create' && h.revision === 1)
  return created ? created.recordedAt : null
}

/** 서울 날짜(예: 2026년 11월 1일) — 표시만 */
export function goalDateLabel(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' }).format(d)
}

/** 목표 한 줄 아래 보조 — 처음 저장한 날 · 이 목표의 몇 번째 상태 기록(판)인지. 목표 순번처럼 읽히지 않게 쓴다 */
export function goalCue(load: ReadingGoalLoad | { state: 'loading' } | null | undefined, g: Pick<ReadingGoalRevision, 'goalId' | 'revision'>): string {
  const created = goalCreatedAt(load, g.goalId)
  const date = created ? goalDateLabel(created) : ''
  const rev = `이 목표의 상태 기록 ${g.revision}번째 판`
  return date ? `${date}에 처음 저장 · ${rev}` : rev
}

/** 학습자의 선택 — 'none' = 목표 없이(기존 제출) · 목표 판 하나. 고르기 전에는 없음 */
export type ArticleGoalChoice = 'none' | ArticleGoalSelection

function choiceId(c: ArticleGoalChoice): string {
  return c === 'none' ? 'none' : `${c.goalId}#${c.revision}`
}

type GoalLoadView = ReadingGoalLoad | { state: 'loading' }

/** 고른 목표로 묶였는지 — 같은 시도 영수증으로 확인된 것만 「묶어 기록」 이라고 말한다 */
function GoalAttribution({ state, wording }: { state: 'confirmed' | 'unconfirmed'; wording: string }) {
  return (
    <p className="break-keep font-body text-[12.5px] leading-relaxed text-[var(--t2)]" data-testid="article-goal-attribution" data-state={state}>
      {state === 'confirmed'
        ? `이 답은 고른 목표 「${wording}」에 묶어 기록했어요. 목표를 이뤘다는 뜻은 아니에요.`
        : '이 답은 채점해 기록했지만, 고른 목표에 묶였는지는 확인하지 못했어요.'}
    </p>
  )
}

const RADIO_ROW =
  'flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3 has-[:checked]:border-[var(--p)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--p)]'
const BTN =
  'inline-flex min-h-[44px] items-center self-start rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] transition-colors hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:cursor-not-allowed disabled:opacity-60'
const STATUS = 'break-keep font-body text-[13px] leading-relaxed text-[var(--t2)]'

/**
 * Core 2 — 이 답의 지난 기록 링크. 같은 성공 응답의 receipt.attemptId 가 그 응답의 attemptId 와 정확히 같을 때만 단다
 * (서버 action 이 이미 확인한 값을 화면에서 한 번 더 대조한다). 영수증 없는 기존 제출에는 링크 · 「기록됨」 이 없다.
 */
export function receiptHrefFor(res: { ok: boolean; attemptId?: string | null; receipt?: { attemptId?: unknown } } | null | undefined): string | null {
  if (!res || !res.ok || typeof res.attemptId !== 'string' || !res.attemptId) return null
  const id = res.receipt?.attemptId
  return typeof id === 'string' && id === res.attemptId ? `/practice/receipt/${encodeURIComponent(id)}` : null
}

/** Core 2 — 보인 문항이 바뀌어 거부됨: 플레이어 대신 이 안내로 초점을 한 번 옮기고(body 로 빠지지 않게) 다시 열기만 둔다 */
function PresentationChangedNotice({ articleId }: { articleId: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div ref={ref} tabIndex={-1} className="flex flex-col gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5 focus:outline-none" role="alert" data-testid="article-presentation-changed">
      <p className="break-keep font-body text-[13.5px] leading-relaxed text-[var(--t1)]">
        문항이 그 사이 바뀌었어요. 이 답은 저장되지 않았어요. 글을 다시 열어 바뀐 문항으로 풀어 주세요.
      </p>
      <a href={`/practice/article/${encodeURIComponent(articleId)}`} className={BTN} data-testid="article-presentation-reload">
        연습 다시 열기
      </a>
    </div>
  )
}

function ReceiptLink({ href }: { href: string }) {
  return (
    <Link href={href} prefetch={false} className={BTN} data-testid="article-receipt-link">
      이 답의 기록 보기
    </Link>
  )
}

function GoalPicker({
  load,
  ownerId,
  notice,
  goalsOff,
  onStart,
  onReload,
}: {
  load: GoalLoadView
  ownerId: string
  notice: string | null
  /** 「설치 전」 을 한 번 받은 뒤 — 이 화면이 살아 있는 동안 목표 선택지를 내놓지 않는다(같은 거부로 다시 보내지 않게) */
  goalsOff: boolean
  onStart: (c: ArticleGoalChoice) => void
  onReload?: () => void
}) {
  const id = useId()
  const [picked, setPicked] = useState<string | null>(null)
  // 거부로 다시 열린 고르기 — 사라진 플레이어 대신 안내로 초점을 한 번 옮긴다(초점이 body 로 빠지지 않게)
  const noticeRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (notice) noticeRef.current?.focus({ preventScroll: true })
    // 처음 마운트(거부 직후)에만 — 안내 문구가 바뀌었다고 다시 끌어오지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const choices = goalsOff ? [] : activeGoalChoices(load, ownerId)
  const options: { value: string; choice: ArticleGoalChoice; label: ReactNode }[] = [
    ...choices.map((g) => ({
      value: choiceId({ goalId: g.goalId, revision: g.revision }),
      choice: { goalId: g.goalId, revision: g.revision } as ArticleGoalChoice,
      label: (
        <span className="flex flex-col gap-0.5">
          <span className="break-keep font-body text-[13.5px] text-[var(--t1)]">{goalWording(g)}</span>
          <span className="font-body text-[12px] text-[var(--t2)]">{goalCue(load, g)}</span>
        </span>
      ),
    })),
    { value: 'none', choice: 'none', label: <span className="break-keep font-body text-[13.5px] text-[var(--t1)]">목표 없이 연습하기</span> },
  ]
  const selected = options.find((o) => o.value === picked) ?? null
  const foreign = load.state === 'own' && load.ownerId !== ownerId
  let status: ReactNode = null
  if (goalsOff) status = <p className={STATUS}>목표에 묶어 기록하는 기능이 아직 준비되지 않아, 이번에는 목표 없이 연습할 수 있어요.</p>
  else if (load.state === 'loading') status = <p className={STATUS}>저장한 목표를 불러오는 중이에요. 목표 없이 바로 시작할 수도 있어요.</p>
  else if (load.state === 'unavailable' || foreign)
    status = <p className={STATUS}>저장한 목표를 불러오지 못했어요. 목표가 없다는 뜻은 아니에요. 목표 없이 연습할 수 있어요.</p>
  else if (load.state === 'signed_out') status = <p className={STATUS}>로그인 상태를 확인하지 못해 목표를 보이지 않아요. 목표 없이 연습할 수 있어요.</p>
  else if (choices.length === 0) status = <p className={STATUS}>지금 진행 중인 저장 목표가 없어요. 목표 없이 연습할 수 있어요.</p>
  return (
    <section aria-labelledby={`${id}-h`} className="flex flex-col gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5" data-testid="article-goal-picker" data-goals={load.state}>
      <h2 id={`${id}-h`} className="break-keep font-display text-[15px] font-[800] text-[var(--t1)]">
        이 연습을 어느 목표로 할까요?
      </h2>
      <p className="break-keep font-body text-[12.5px] leading-relaxed text-[var(--t2)]">
        고른 목표에 이번 답을 묶어 기록해요. {READING_GOAL_MEANING}. 시작한 뒤에는 이 연습 동안 바뀌지 않아요.
      </p>
      {notice && (
        <p ref={noticeRef} tabIndex={-1} role="alert" className="break-keep font-body text-[13px] leading-relaxed text-[var(--error-ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]" data-testid="article-goal-notice">
          {notice}
        </p>
      )}
      {status}
      {onReload && !goalsOff && load.state !== 'loading' && (load.state !== 'own' || foreign) && (
        <button type="button" onClick={onReload} className={BTN} data-testid="article-goal-reload">
          목표 다시 불러오기
        </button>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">연습할 목표</legend>
        {options.map((o) => (
          <label key={o.value} className={RADIO_ROW}>
            <input
              type="radio"
              name={`${id}-goal`}
              value={o.value}
              checked={picked === o.value}
              onChange={() => setPicked(o.value)}
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--p)]"
            />
            {o.label}
          </label>
        ))}
      </fieldset>
      <button type="button" disabled={!selected} onClick={() => selected && onStart(selected.choice)} className={BTN} data-testid="article-goal-start">
        이대로 연습 시작
      </button>
    </section>
  )
}

/** 완료 문구 — 관측한 결과만. 원문을 읽은 뒤 발췌문으로 하는 안내 연습이라 이해 · 실력 향상을 말하지 않는다. */
export function articlePracticeDoneCopy({ total, correct }: { total: number; correct: number }) {
  return {
    title: `${total}문제 중 ${correct}문제를 맞혔어요`,
    body: '읽은 글의 발췌문으로 선택지를 고르는 안내 연습이었어요. 글로 돌아가 근거를 다시 확인할 수 있어요.',
  }
}

/** T-0212 — 완료 뒤 같은 글의 단어 목록(선택). 출처는 「단어를 몰랐어요」 와 같은 결정(articleVocabHref · from=/text/<검증 textId>).
 *  set → 그 세트 · text → 본인 글 필터 · unknown(조회 실패) → 생략(전체 단어장 · 추정 출처로 보내지 않는다 — 「읽던 글로」 가 이미 있다). 정오와 무관. */
export const ARTICLE_VOCAB_DONE_LABEL = '이 글의 단어 살펴보기'
export function articleVocabDoneChoice(textId: string, vocab: ArticleVocabSource): { href: string; label: string } | undefined {
  return vocab.kind === 'unknown' ? undefined : { href: articleVocabHref(textId, vocab), label: ARTICLE_VOCAB_DONE_LABEL }
}

/** 완료 뒤 자율 선택 — 기존 내부 서가로 고정. 특정 글 · 샘플로 자동 전환하지 않는다(다른 글에 연습이 있다고 말하지 않는다). */
export const ARTICLE_NEXT_CHOICE = NEXT_READING_CHOICE

export function ArticlePracticeBridge({
  articleId,
  textId,
  ownerId,
  items,
  vocab,
  submit,
  readingText = null,
  goals,
  reloadGoals,
  presentations,
}: {
  articleId: string
  textId: string
  ownerId: string
  items: DcpItem[]
  /** 단어 출처 — 서버 loader 가 정한 값만(set · text · unknown) */
  vocab: ArticleVocabSource
  /** 개발 확인 화면만 바꾼다(기본 = 실제 서버 제출) */
  submit?: Submit
  /** 「읽은 글 참고」 본문 — loader 가 관문에서 검증한 본인 글만(없으면 참고 영역 없음) */
  readingText?: string | null
  /**
   * Core 1 — 이 계정의 저장 목표(서버 loader 가 읽은 값). 주면 첫 답 전에 목표 · 「목표 없이」 를 직접 고르게 한다.
   * 주지 않으면 예전과 같다(고르기 없이 기존 제출).
   */
  goals?: ReadingGoalLoad
  /** 목표 다시 불러오기(서버 액션) — 실패 · 거부 뒤에만 */
  reloadGoals?: (expectedOwnerId: string) => Promise<ReadingGoalLoad>
  /** F03 — 문항별로 이 로드가 보인 공개 제시. 제출 때 그대로 돌려보낸다(없으면 영수증 없이 기존 제출) */
  presentations?: Record<string, ArticlePresentation>
}) {
  const { guard, status } = useStoryAuthGuard(ownerId)
  // 렌더 중 prop 변화 반영(React 권장 패턴) — 본문이 정확히 다르면 세대를 올려 플레이어를 새로 시작한다
  const [reading, setReading] = useState<{ text: string | null; gen: number }>({ text: readingText, gen: 0 })
  const nextReading = nextReadingGeneration(reading, readingText)
  if (nextReading !== reading) setReading(nextReading)
  // 문항 목록도 같은 방식 — 순서 · 문항 객체가 달라지면 세대를 올려 플레이어를 새로 시작한다(이전 인스턴스의 늦은 응답은 버려진다)
  const [itemGen, setItemGen] = useState<{ items: readonly DcpItem[]; gen: number }>({ items, gen: 0 })
  const nextItems = nextItemsGeneration(itemGen, items)
  if (nextItems !== itemGen) setItemGen(nextItems)
  const materialKey = articlePlayerKey(articleId, textId, ownerId, nextReading.gen, nextItems.gen)
  const goalMode = goals !== undefined

  // 목표 목록 — 서버 값이 바뀌면 그 값으로. 다시 불러오기 응답은 그 요청 때의 화면(계정 · 글 · 문항 · 선택)과 차례가 그대로일 때만 받는다
  const [goalProp, setGoalProp] = useState(goals)
  const [goalLoad, setGoalLoad] = useState<GoalLoadView>(goals ?? { state: 'unavailable' })
  if (goalProp !== goals) {
    setGoalProp(goals)
    setGoalLoad(goals ?? { state: 'unavailable' })
  }
  // 고른 목표 · 거부 안내 · 확인된 묶음 — 모두 이 연습 화면(materialKey)에 묶인다. 화면이 바뀌면 저절로 버려진다
  const [choice, setChoice] = useState<{ key: string; value: ArticleGoalChoice } | null>(null)
  const [notice, setNotice] = useState<{ key: string; text: string } | null>(null)
  // 「설치 전」 을 받으면 이 Bridge 가 살아 있는 동안 목표 선택지를 내지 않는다(P3b)
  const [goalsOff, setGoalsOff] = useState(false)
  // 이 연습(고른 선택 하나)에서 이미 채점 · 저장된 답 수 — 거부 안내에서 앞선 답이 저장됐음을 말한다(P3d)
  const savedCount = useRef<{ token: string; n: number }>({ token: '', n: 0 })
  const [binding, setBinding] = useState<{ key: string; attemptId: string | null; state: 'confirmed' | 'unconfirmed' } | null>(null)
  // Core 2 — 지금 피드백 중인 답의 기록 링크 · 보인 문항이 바뀌어 거부된 상태(같은 답을 다시 보내지 않고 다시 열게 한다)
  const [receiptLink, setReceiptLink] = useState<{ key: string; attemptId: string | null; href: string | null } | null>(null)
  const [presentationChanged, setPresentationChanged] = useState<string | null>(null)
  // F02 — 결과 모름(전송 실패 등): 성공도 저장 안 됨도 아니다. 플레이어 · 고른 목표는 그대로 두고 이 안내만 얹는다(다음 성공이 지운다)
  const [outcomeUnknown, setOutcomeUnknown] = useState<{ token: string; text: string } | null>(null)
  const effective = choice && choice.key === materialKey ? choice.value : null
  const scopeToken = goalMode ? `${materialKey}@${effective ? choiceId(effective) : '-'}` : materialKey
  const current = useRef(scopeToken)
  current.current = scopeToken
  const reloadSeq = useRef(0)
  useEffect(() => {
    reloadSeq.current++ // 화면이 바뀌면 진행 중인 다시 불러오기 응답을 버린다
  }, [materialKey])

  const reload = reloadGoals
    ? () => {
        const my = ++reloadSeq.current
        const key = materialKey
        setGoalLoad({ state: 'loading' })
        reloadGoals(ownerId)
          .then((load) => {
            if (my === reloadSeq.current && current.current.startsWith(`${key}@`)) setGoalLoad(load)
          })
          .catch(() => {
            if (my === reloadSeq.current && current.current.startsWith(`${key}@`)) setGoalLoad({ state: 'unavailable' })
          })
      }
    : undefined

  if (status !== 'same') {
    return (
      <div className="flex flex-col gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-5" data-testid="article-practice-identity" role="status">
        <p className="break-keep font-body text-[13.5px] leading-relaxed text-[var(--t1)]">
          {status === 'checking' ? '로그인 상태를 확인하고 있어요.' : '로그인 상태가 바뀌었어요. 지금 계정으로 글을 다시 열어 주세요.'}
        </p>
        {status === 'changed' && (
          <Link
            href="/library/scripts"
            className="inline-flex min-h-[44px] items-center self-start rounded-[var(--r-md)] border border-[var(--bd)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
          >
            글 목록으로
          </Link>
        )}
      </div>
    )
  }
  if (presentationChanged === materialKey) return <PresentationChangedNotice articleId={articleId} />

  if (goalMode && effective === null) {
    return (
      <GoalPicker
        key={materialKey}
        load={goalLoad}
        ownerId={ownerId}
        notice={notice && notice.key === materialKey ? notice.text : null}
        goalsOff={goalsOff}
        onReload={reload}
        onStart={(c) => {
          setNotice(null)
          setBinding(null)
          setChoice({ key: materialKey, value: c })
        }}
      />
    )
  }

  const goal = goalMode && effective && effective !== 'none' ? effective : undefined
  const myToken = scopeToken
  // F03 — 이 플레이어를 만든 렌더의 제시만(문항 · 본문 · 계정이 바뀌면 플레이어가 새로 시작하고 이 값도 그 렌더 것으로 바뀐다)
  const shown = presentations
  const baseGrade = makeArticleGrade({ articleId, textId, ownerId }, guard, submit, goal, () => current.current === myToken, (id) =>
    shown && Object.prototype.hasOwnProperty.call(shown, id) ? shown[id] : undefined,
  )
  const grade = async (itemId: string, answer: Record<string, unknown>) => {
    const res = await baseGrade(itemId, answer)
    // Core 2 — 보인 문항이 바뀌어 거부됨: 같은 답을 다시 보내지 않게 플레이어를 내리고 다시 열기만 둔다
    if (!res.ok && 'presentationChanged' in res && res.presentationChanged && current.current === myToken) setPresentationChanged(materialKey)
    if (!res.ok && 'outcomeUnknown' in res && res.outcomeUnknown && current.current === myToken) setOutcomeUnknown({ token: myToken, text: res.error })
    // 목표 쪽 거부 · 설치 전 — 이 답은 저장되지 않았다. 묶지 않고 다시 보내지 않고, 학습자가 목표를 다시 고르게 한다
    if (!res.ok && 'goalRejected' in res && res.goalRejected && current.current === myToken) {
      const earlier = savedCount.current.token === myToken ? savedCount.current.n : 0
      // 답마다 따로 기록된다(append-per-call) — 앞서 낸 답은 이미 저장됐고, 다시 고르면 1번 문항부터 새로 시작한다
      const tail = earlier > 0 ? ` 이 연습에서 앞서 낸 답 ${earlier}개는 이미 저장됐어요. 다시 시작하면 처음 문항부터예요.` : ''
      setNotice({ key: materialKey, text: res.error + tail })
      if (res.goalRejected === 'not_installed') setGoalsOff(true)
      setChoice(null)
      if (res.goalRejected !== 'not_installed' && res.goalRejected !== 'invalid' && reload) reload()
    }
    return res
  }
  const goalRevision = goal && goalLoad.state === 'own' ? goalLoad.goals.find((g) => g.goalId === goal.goalId && g.revision === goal.revision) : undefined
  const goalText = goalRevision ? goalWording(goalRevision) : '고른 목표'
  const attribution = goal && binding && binding.key === materialKey ? <GoalAttribution state={binding.state} wording={goalText} /> : null
  const reference = readingText ? <ArticleReadingReference text={readingText} /> : null
  const receiptNode = receiptLink && receiptLink.key === materialKey && receiptLink.href ? <ReceiptLink href={receiptLink.href} /> : null
  const after = attribution || reference || receiptNode ? <>{attribution}{receiptNode}{reference}</> : undefined

  const player = (
    <DcpPlayer
      key={articlePlayerKey(articleId, textId, ownerId, nextReading.gen, nextItems.gen)}
      revisit
      items={items}
      grade={grade}
      // F02 — 결과 모름 안내는 이 다리가 플레이어 위에 따로 낸다(unknownNote). 플레이어의 기본 안내까지 켜면 같은 말이 두 번 보인다
      outcomeUnknownNotice={false}
      onGraded={(_item, res) => {
        if (current.current === myToken) savedCount.current = { token: myToken, n: (savedCount.current.token === myToken ? savedCount.current.n : 0) + 1 }
        if (current.current !== myToken) return
        setOutcomeUnknown(null)
        const b = (res as { goalBinding?: { state: 'confirmed' | 'unconfirmed' } }).goalBinding
        if (goal && b) setBinding({ key: materialKey, attemptId: res.attemptId, state: b.state })
        // 문항마다 새로 정한다 — 앞 문항의 링크가 다음 피드백에 남지 않는다
        setReceiptLink({ key: materialKey, attemptId: res.attemptId, href: receiptHrefFor(res as { ok: true; attemptId: string | null; receipt?: { attemptId?: unknown } }) })
      }}
      backHref={`/text/${textId}`}
      backCta="읽던 글로"
      causeHref={{ vocab: articleVocabHref(textId, vocab) }}
      causeLabel={articleVocabLabel(vocab)}
      doneCopy={articlePracticeDoneCopy}
      nextChoice={articleNextPracticeChoice(articleId)}
      doneChoice={articleVocabDoneChoice(textId, vocab)}
      answeringReference={readingText ? <ArticleReadingReference text={readingText} /> : undefined}
      afterFeedback={after}
      // R0-REVISIT-READ-01 — 완료 뒤 다시 보기에도 같은 검증 본문(새 조회 없음 · 접힌 채 시작)
      revisitExtra={readingText ? <ArticleReadingReference text={readingText} /> : undefined}
      // T-0259 — 제출 성공 뒤 피드백 제목으로 초점 한 번(기사 연습만 opt-in)
      feedbackFocus
      // R0-PRE-EVIDENCE-01 — 제목 · 주제 + 빈칸 · 내용 일치(T-0399) 문항의 제출 전 선택적 본문 짚기(서버에는 그대로 {choice} 만)
      preEvidence
      // 같은 성공 영수증으로만 빈칸의 제출 표현과 등록된 정답 표현을 문맥에서 비교한다.
      blankContextCompare
    />
  )
  const unknownNote =
    outcomeUnknown && outcomeUnknown.token === myToken ? (
      <p role="status" className="break-keep rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-3 font-body text-[13px] leading-relaxed text-[var(--t1)]" data-testid="article-outcome-unknown">
        {outcomeUnknown.text}
      </p>
    ) : null
  // 안내가 생겨도 플레이어의 자리(트리 위치)는 그대로 — 감싸는 틀을 바꾸면 플레이어가 새로 시작해 고른 답이 사라진다
  if (!goalMode)
    return (
      <div className="flex flex-col gap-3">
        {unknownNote}
        {player}
      </div>
    )
  return (
    // 고른 목표가 바뀌면(다시 고르기) 플레이어를 새로 시작한다 — 옛 선택의 답 · 결과를 새 선택과 섞지 않는다
    <div key={scopeToken} className="flex flex-col gap-3">
      <p className="break-keep font-body text-[12.5px] text-[var(--t2)]" data-testid="article-goal-current" data-goal={goal ? 'goal' : 'none'}>
        {goal ? `고른 목표: ${goalText} · 이 연습 동안 바뀌지 않아요` : '목표 없이 연습하고 있어요'}
      </p>
      {unknownNote}
      {player}
    </div>
  )
}
