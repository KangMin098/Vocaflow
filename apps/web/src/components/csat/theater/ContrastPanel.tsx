'use client'

// apps/web/src/components/csat/theater/ContrastPanel.tsx
//
// **대조** (판단 먼저 · 설계서 §3-2). 판단을 확정했거나 건너뛴 뒤 한 화면에서 「내 선택 ↔ 정답 근거」 를 맞대어 본다.
// 순서는 `lib/csat/attempts/contrast-order.ts` 가 정한다(틀림 · 맞힘 · 건너뜀). 이 판은 오른쪽 열이고, 왼쪽 근거 판(문장 지도)과
// 원문 열의 선지 표시는 **여기서 고른 선지**를 따라 바뀐다 — 선지를 누르면 그 선지가 기대는 문장이 강조된다.
// 선택률 숫자는 없다. 「많이 고른 선지」 라는 말과 번호뿐이다(COMMON §6).

import Link from 'next/link'
import { useId, useState } from 'react'

import type { ContrastBlock, ContrastOrder } from '@/lib/csat/attempts/contrast-order'
import type { Criterion } from '@/lib/csat/attempts/criterion'
import type { MapPlacement } from '@/lib/csat/passage-map-model'
import { CIRCLED, type TheaterBlock } from '@/lib/csat/theater'

import styles from './theater.module.css'
import gistStyles from './contrast-gist.module.css'
import learningStyles from './analysis-learning.module.css'

export interface ContrastOutcome {
  isCorrect: boolean
  choice: number
  evidenceSentence: number | null
  evidenceMatch: boolean | null
}

const HEAD: Record<ContrastBlock['kind'], string> = {
  mine: '내가 고른 선지',
  answer: '정답 근거',
  evidence: '내가 짚은 문장과 정답 근거',
  main: '많이 고른 선지',
}

/** 분석 글에 남은 마크다운 굵게 표시(`**…**`)는 기호만 걷어 낸다 — 글자는 그대로 */
const plain = (t: string) => t.replace(/\*\*(.+?)\*\*/g, '$1')

/** 첫 문장 하나와 나머지 — 「끌린 까닭」 등을 굵은 한 문장으로 먼저 보이고 나머지는 「자세히」 로 접는다(3차 ⑧) */
export function splitGist(t: string): { head: string; rest: string } {
  const m = /^(.+?[.!?。])(\s+)(\S[\s\S]*)$/.exec(t.trim())
  return m ? { head: m[1], rest: m[3] } : { head: t.trim(), rest: '' }
}

function Gist({ label, text, part }: { label: string; text: string | null; part: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const { head, rest } = splitGist(text ?? '아직 없음')
  return (
    <div className={gistStyles.gist} data-part={part}>
      <b className={styles.contrastLabel}>{label}</b>
      <p className={`${gistStyles.head} break-keep`}>{head}</p>
      {rest ? (
        <>
          <button type="button" className={gistStyles.more} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} data-testid={`gist-more-${part}`}>
            {open ? '접기' : '자세히'}
          </button>
          <p id={id} className={`${gistStyles.rest} break-keep`} hidden={!open}>{rest}</p>
        </>
      ) : null}
    </div>
  )
}

const sentenceText = (xs: number[]) => (xs.length ? `${xs.map((n) => n + 1).join(' · ')}번째 문장` : null)

export function ContrastPanel({
  order,
  outcome,
  blocks,
  placements,
  picked,
  onPick,
  foldedOpen,
  onFoldedOpen,
  v2 = false,
  sentenceCount = 0,
  onPaper = false,
}: {
  /** 지문 위에 정답 근거 · 끌린 구절을 그린다(3차 ⑦) — 자리 띠를 빼고, 카드를 누르면 지문의 그 자리가 깜빡인다 */
  onPaper?: boolean
  /** CSAT_ANALYSIS_V2 — 내 선택 ↔ 정답 한눈 견줌 · 많이 고른 선지도 접음 · 근거 자리 띠 */
  v2?: boolean
  /** 지문 문장 수(근거 자리 띠의 칸 수) — 0 이면 띠를 그리지 않는다 */
  sentenceCount?: number
  order: ContrastOrder
  /** 판단 결과 — 건너뛰었으면 null */
  outcome: ContrastOutcome | null
  /** 공개 자료의 분석 블록 — 정답 근거(`analysis:answer`) · 선지별 오답 설명(`analysis:reject:n`). 표현 규칙(내용은 맞는 선지 등)은 블록이 이미 지켰다 */
  blocks: TheaterBlock[]
  placements: MapPlacement[]
  /** 지금 왼쪽에 근거를 비추고 있는 선지 번호 */
  picked: number | null
  onPick: (n: number | null) => void
  foldedOpen: boolean
  onFoldedOpen: (open: boolean) => void
}) {
  // 4차 ⑤ — 좁은 화면에서 정답 카드는 「정답인 까닭 보기」 한 줄로 접힌다(넓은 화면은 CSS 가 늘 편다)
  const [answerOpen, setAnswerOpen] = useState(false)
  const answerNo = order.open.find((b) => b.kind === 'answer' || b.kind === 'evidence')?.n ?? null
  const blockOf = (n: number) => blocks.find((x) => x.key === (n === answerNo ? 'analysis:answer' : `analysis:reject:${n}`)) ?? null
  const sentencesOf = (n: number) => placements.find((p) => p.id === (n === answerNo ? 'answer' : `reject:${n}`))?.sentences ?? []

  const body = (n: number, kind: ContrastBlock['kind'] | 'rest') => {
    const src = blockOf(n)
    const where = sentenceText(sentencesOf(n))
    const isAnswer = kind === 'answer' || kind === 'evidence'
    return (
      <>
        {kind === 'evidence' && outcome ? (
          <p className="break-keep" data-testid="contrast-evidence-match" data-match={outcome.evidenceMatch ?? 'none'}>
            {outcome.evidenceSentence == null
              ? '근거 문장은 짚지 않았어요.'
              : outcome.evidenceMatch == null
                ? `${outcome.evidenceSentence + 1}번째 문장을 짚었어요. 이 문항은 정답 근거의 위치를 찾지 못해 견줄 수 없어요.`
                : outcome.evidenceMatch
                  ? `${outcome.evidenceSentence + 1}번째 문장을 짚었고, 정답 근거도 그 문장이에요.`
                  : `${outcome.evidenceSentence + 1}번째 문장을 짚었는데, 정답 근거는 ${where ? `${where}이에요` : '다른 자리예요'}.`}
          </p>
        ) : null}
        {src?.body.length ? (
          src.body.map((t, i) => {
            // 오답 블록은 앞쪽이 「왜 끌리나」, 뒤쪽이 「어떻게 걸러내나」 — 각 묶음의 첫 문단에만 라벨을 단다
            const n = !isAnswer ? src.temptingCount ?? 0 : 0
            const label = isAnswer ? null : n > 0 && i === 0 ? '왜 끌리나' : n > 0 && i === n && src.body.length > n ? '어떻게 걸러내나' : null
            return (
              <p key={i} className="break-keep" data-part={isAnswer ? undefined : i < n ? 'tempting' : 'reject'}>
                {label ? <b className={styles.contrastLabel}>{label}</b> : null}
                {plain(t)}
              </p>
            )
          })
        ) : (
          <p className="break-keep">{isAnswer ? '이 문항은 정답 근거 설명이 아직 없어요.' : '이 선지는 검수된 설명이 아직 없어요.'}</p>
        )}
        {src?.quote ? <blockquote>{plain(src.quote)}</blockquote> : null}
        {where ? <p className={styles.contrastWhere}>{isAnswer ? '근거 자리' : '지문에서 걸리는 자리'} · {where}</p> : null}
      </>
    )
  }

  const block = (n: number, kind: ContrastBlock['kind'] | 'rest') => {
    const on = picked === n
    const can = sentencesOf(n).length > 0
    return (
      <article key={`${kind}:${n}`} className={styles.block} data-kind={n === answerNo ? 'answer' : 'reject'} data-contrast={kind} data-live={on} data-testid={`contrast-${kind}-${n}`}>
        <h3 className={styles.contrastHead}>
          <span>{kind === 'rest' ? '다른 선지' : HEAD[kind]}</span>
          <b>{CIRCLED[n]}</b>
          {kind === 'mine' && answerNo != null ? <span className={styles.contrastSub}>정답은 {CIRCLED[answerNo]}</span> : null}
        </h3>
        {body(n, kind)}
        <button type="button" className={styles.contrastPick} aria-pressed={on} disabled={!can} onClick={() => onPick(on ? null : n)} data-testid={`contrast-pick-${n}`}>
          {!can ? '지문에서 자리를 찾지 못한 선지예요' : on ? '왼쪽에 비추는 중 — 끄기' : '왼쪽에서 이 선지의 자리 보기'}
        </button>
      </article>
    )
  }

  /** 오답 블록의 「왜 끌리나」 · 「어떻게 걸러내나」 첫 문단 한 줄 */
  const firstOf = (n: number, part: 'tempting' | 'reject'): string | null => {
    const src = blockOf(n)
    if (!src?.body.length) return null
    const k = src.temptingCount ?? 0
    if (part === 'tempting') return k > 0 ? plain(src.body[0]) : null
    const t = k > 0 ? src.body[k] : src.body[0]
    return t != null ? plain(t) : null
  }

  if (v2 && order.open.length && answerNo != null) {
    const ans = answerNo
    const mine = order.open.find((b) => b.kind === 'mine')?.n ?? null
    const rest = [...order.open.filter((b) => b.kind === 'main').map((b) => b.n), ...order.folded].sort((a, b) => a - b)
    const ansS = sentencesOf(ans)
    const myS = outcome?.evidenceSentence ?? null
    const answerText = blockOf(ans)?.body[0]
    const side = (n: number, role: 'mine' | 'answer') => {
      const can = sentencesOf(n).length > 0
      const on = picked === n
      // 4차 ② — 카드 자체가 지문의 그 자리를 비춘다(따로 단추 없음). 머리 단추가 키보드 진입점, 카드 빈 곳 클릭도 같은 동작.
      //   안쪽 「자세히」 등 단추를 누른 것은 비추기로 치지 않는다
      const show = () => { if (can) onPick(n) }
      const folded = role === 'answer' && mine != null && !answerOpen
      return (
        <article className={styles.versusSide} data-role={role} data-live={on} data-can={can} data-folded={folded || undefined} data-testid={`contrast-${role}-${n}`}
          onClick={(e) => { if (!(e.target as HTMLElement).closest('button, a')) show() }}>
          <h3 className={styles.contrastHead}>
            <button type="button" className={gistStyles.cardHead} disabled={!can} aria-pressed={on} onClick={show} data-testid={`contrast-pick-${n}`}
              aria-label={`${role === 'mine' ? '내가 고른 선지' : '정답 선지'} ${CIRCLED[n]} — ${can ? '지문에서 이 자리 보기' : '지문에서 자리를 찾지 못한 선지'}`}>
              <span>{role === 'mine' ? '내가 고른 선지' : '정답 선지'}</span>
              <b>{CIRCLED[n]}</b>
              <span className={gistStyles.cardTag} aria-hidden>{role === 'mine' ? '빨간 점선 · 끌린 자리' : '초록 밑줄 · 근거'}</span>
            </button>
          </h3>
          {role === 'answer' && mine != null ? (
            <button type="button" className={gistStyles.unfold} aria-expanded={answerOpen} onClick={() => setAnswerOpen(!answerOpen)} data-testid="contrast-answer-unfold">
              {answerOpen ? '정답인 까닭 접기' : '정답인 까닭 보기'}
            </button>
          ) : null}
          <div className={gistStyles.sideBody}>
          {role === 'mine' ? (
            <>
              {/* ⑮ 끌린 까닭이 없는 유형(어휘 · 어법 등)이나 자료가 빠진 칸은 빈 칸을 보이지 않는다 */}
              {firstOf(n, 'tempting') ? <Gist label="끌린 까닭" text={firstOf(n, 'tempting')} part="tempting" /> : null}
              {firstOf(n, 'reject') ? <Gist label="걸러내는 법" text={firstOf(n, 'reject')} part="reject" /> : null}
            </>
          ) : (
            <Gist label="정답인 까닭" text={answerText ? plain(answerText) : '이 문항은 정답 근거 설명이 아직 없어요.'} part="answer" />
          )}
          </div>
          {!can ? <p className={styles.contrastWhere}>지문에서 자리를 찾지 못한 선지예요</p> : null}
        </article>
      )
    }
    return (
      <div className={`${styles.contrast} ${gistStyles.roomForNext} ${learningStyles.contrast}`} data-testid="contrast-panel" data-v2="true" data-case={outcome ? (outcome.isCorrect ? 'correct' : 'wrong') : 'skipped'}>
        {sentenceCount > 0 && !onPaper ? (
          <figure className={styles.evidenceStrip} data-testid="contrast-strip">
            <ol aria-label="지문의 문장 자리">
              {Array.from({ length: sentenceCount }, (_, i) => {
                const isAns = ansS.includes(i)
                const isMine = myS === i
                return (
                  <li key={i} data-answer={isAns || undefined} data-mine={isMine || undefined} data-testid={`strip-${i}`}>
                    <span>{i + 1}</span>
                    {isAns || isMine ? <em className="break-keep">{isAns && isMine ? '짚음 · 근거' : isAns ? '근거' : '짚음'}</em> : null}
                  </li>
                )
              })}
            </ol>
            <figcaption className="break-keep">
              {myS == null ? '근거 문장은 짚지 않았어요' : `내가 짚은 문장 ${myS + 1}번째`} · 정답 근거 {sentenceText(ansS) ?? '자리를 찾지 못함'}
            </figcaption>
          </figure>
        ) : null}
        {mine != null ? (
          <div className={styles.versus} data-testid="contrast-versus">
            {side(mine, 'mine')}
            {side(ans, 'answer')}
          </div>
        ) : (
          <>
            {outcome?.isCorrect ? (
              <p className="break-keep" data-testid="contrast-evidence-match" data-match={outcome.evidenceMatch ?? 'none'}>
                {outcome.evidenceMatch ? '답도 근거 문장도 맞았어요.' : '답은 맞았어요. 짚은 문장과 정답 근거를 견주어 보세요.'}
              </p>
            ) : null}
            {side(ans, 'answer')}
          </>
        )}
        {rest.length ? (
          <section data-testid="contrast-folded">
            <button type="button" className={styles.contrastFold} aria-expanded={foldedOpen} onClick={() => onFoldedOpen(!foldedOpen)} data-testid="contrast-folded-toggle">
              {foldedOpen ? '나머지 선지 접기' : `나머지 선지 ${rest.map((n) => CIRCLED[n]).join(' ')} 보기`}
            </button>
            {foldedOpen ? <div className={styles.contrast}>{rest.map((n) => block(n, 'rest'))}</div> : null}
          </section>
        ) : null}
      </div>
    )
  }

  if (!order.open.length) {
    return (
      <p className="break-keep text-[13px] text-[var(--t2)]" data-testid="contrast-empty">
        이 문항은 정답이 확정되지 않아 대조할 수 없어요. 아래 「더 깊이」 의 분석은 그대로 볼 수 있어요.
      </p>
    )
  }

  return (
    <div className={styles.contrast} data-testid="contrast-panel" data-case={outcome ? (outcome.isCorrect ? 'correct' : 'wrong') : 'skipped'}>
      {order.open.map((b) => block(b.n, b.kind))}
      {order.folded.length ? (
        <section data-testid="contrast-folded">
          <button type="button" className={styles.contrastFold} aria-expanded={foldedOpen} onClick={() => onFoldedOpen(!foldedOpen)} data-testid="contrast-folded-toggle">
            {foldedOpen ? '나머지 선지 접기' : `나머지 선지 ${order.folded.map((n) => CIRCLED[n]).join(' ')} 보기`}
          </button>
          {foldedOpen ? <div className={styles.contrast}>{order.folded.map((n) => block(n, 'rest'))}</div> : null}
        </section>
      ) : null}
    </div>
  )
}

/**
 * 기준 한 줄(설계서 §3-3) — 대조 아래에 선다. 문항에서 얻은 기준인지 유형 공통 문장인지 라벨로 가른다.
 * 「내 기준에 담기」 가 저장하는 문장은 여기 보인 문장 그대로다(`lib/csat/attempts/criterion.ts`).
 * 담은 문장은 「내 기준」(/csat/formulas)에 쌓인다 — 담은 뒤 그곳으로 가는 길을 한 줄로 보인다(작업 F E2E-A-1 · S38).
 */
export function CriterionLine({ criterion, kept, onKeep }: { criterion: Criterion; kept: boolean; onKeep: () => void }) {
  return (
    <section className={styles.criterion} aria-labelledby="criterion-title" data-testid="criterion-line" data-source={criterion.source}>
      <h3 id="criterion-title" className={styles.contrastHead}>
        <span>{criterion.label}</span>
      </h3>
      <p className={`${styles.criterionText} break-keep`}>{criterion.statement}</p>
      {criterion.when.length || criterion.whenNot.length ? (
        <dl className={styles.criterionWhen}>
          {criterion.when.length ? (
            <div>
              <dt>통하는 조건</dt>
              <dd className="break-keep">{criterion.when.join(' · ')}</dd>
            </div>
          ) : null}
          {criterion.whenNot.length ? (
            <div>
              <dt>안 통하는 조건</dt>
              <dd className="break-keep">{criterion.whenNot.join(' · ')}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      <button type="button" className={styles.contrastPick} onClick={onKeep} disabled={kept} data-testid="criterion-keep">
        {kept ? '내 기준에 담았어요' : '내 기준에 담기'}
      </button>
      {kept ? (
        <p className={`${styles.criterionText} break-keep`} data-testid="criterion-kept-where">
          담은 기준은{' '}
          <Link href="/csat/formulas" className="underline underline-offset-4" data-testid="criterion-kept-link">
            내 기준
          </Link>
          에서 다시 볼 수 있어요.
        </p>
      ) : null}
    </section>
  )
}

export interface ApplyNextView {
  slug: string
  label: string
  kind: 'pair' | 'type'
}

/**
 * 적용(설계서 §3-4) — 대조와 기준 한 줄 아래. 처음 판단 뒤에는 서버가 고른 「처음 보는 문항」 하나로 가는 링크,
 * 적용 · 재확인 문항에서는 출발한 원 문항으로 돌아가는 링크. 같은 유형에서 고른 문항은 「같은 원리」 라고 부르지 않는다.
 * carry = 문항 사이를 옮길 때 이어 갈 문맥 조각(`&…` · 문항 페이지가 검증한 값).
 */
export function ApplyNextLink({ phase, next, selfSlug, srcSlug, carry, primary = false, criterionLine = null }: { phase: 'practice' | 'transfer' | 'delayed'; next: ApplyNextView | null; selfSlug: string; srcSlug: string | null; carry: string; primary?: boolean; criterionLine?: string | null }) {
  if (phase !== 'practice') {
    if (!srcSlug) return null
    return (
      <p className={styles.applyNext} data-testid="apply-back">
        <Link href={`/csat/item/${srcSlug}${carry ? `?${carry.replace(/^&/, '')}` : ''}`}>처음 문항으로 돌아가기</Link>
      </p>
    )
  }
  if (!next) return null
  return (
    <div className={primary ? styles.applyLead : undefined}>
      {primary && criterionLine ? (
        <div className={`${styles.applyCriterion} break-keep`} data-testid="apply-criterion">
          <span>이 기준을 처음 보는 문항에 써 봐요</span>
          <p>{criterionLine}</p>
        </div>
      ) : null}
      <p className={`${styles.applyNext} ${primary ? styles.applyNextPrimary : ''}`} data-testid="apply-next" data-kind={next.kind} data-primary={primary || undefined}>
        <Link href={`/csat/item/${next.slug}?phase=transfer&src=${selfSlug}${carry}`}>
          {next.kind === 'pair' ? '같은 원리가 걸린 문항에 써 보기' : '같은 유형의 다른 문항에 써 보기'} · {next.label}{primary ? ' →' : ''}
        </Link>
      </p>
    </div>
  )
}

/**
 * 더 깊이(설계서 §3-5) — 대조 · 기준 한 줄 · 적용 아래의 접힌 영역. 이 문항에 자료가 있는 장면과 한눈에 분석 · 강의로 가는 길만 둔다.
 * 처음에는 접혀 있다. 고르면 기존 장면 화면으로 나간다(대조로는 판 머리의 「대조로 돌아가기」).
 */
export function DeeperMenu({ open, onOpen, scenes, onScene, onOverview, onLecture }: {
  open: boolean
  onOpen: (open: boolean) => void
  scenes: readonly { id: string; label: string }[]
  onScene: (id: string) => void
  onOverview: () => void
  /** 강의가 없는 문항이면 null */
  onLecture: (() => void) | null
}) {
  if (!scenes.length && !onLecture) return null
  return (
    <section className={styles.deeper} data-testid="deeper-menu">
      <button type="button" className={styles.contrastFold} aria-expanded={open} onClick={() => onOpen(!open)} data-testid="deeper-toggle">
        {open ? '더 깊이 접기' : '더 깊이'}
      </button>
      {open ? (
        <ul className={styles.deeperList}>
          {scenes.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => onScene(s.id)} data-testid="deeper-scene" data-scene={s.id}>
                {s.label}
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={onOverview} data-testid="deeper-overview">
              한눈에 분석
            </button>
          </li>
          {onLecture ? (
            <li>
              <button type="button" onClick={onLecture} data-testid="deeper-lecture">
                강의
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  )
}
