'use client'

// apps/web/src/components/csat/theater/JudgeFirst.tsx
//
// **판단 먼저** (2026-11-14 · docs/csat-learner/DECISIONS.md 「판단 먼저」). 문항을 열면 답 ①~⑤ 와 근거 문장 하나를 먼저 고른다.
// 잠금이 아니다 — 「바로 해설 보기」 는 항상 있고, 그 열람은 `viewed_first`(판정 제외)로 남는다.
// 이 컴포넌트는 고르기만 한다: 채점은 서버(`POST /api/csat/item/[slug]/answer`), 정답은 제출 응답으로만 온다.
// 시험 기록에서 온 진입(`?dx=`)은 시험에서 고른 답이 채워져 있고 근거 문장만 짚는다(답은 바꾸지 않는다 — 시험의 사실).
// 예측 관문(PredictGate · 2026-10-10 제거)과 다르다: 설계 예측을 묻지 않고, 건너뛰어도 아무것도 막지 않는다.
// 확신도(S6 · 2026-11-15)는 **골라도 되고 안 골라도 되는** 칸이다 — 채점 전에 묻는다(결과를 안 뒤의 확신도는 결과에 끌린다).
// 낱말은 종이 응답지 표시와 같다(sure · unsure · guess). 시험 기록에서 온 진입에는 묻지 않는다 — 서버가 응답지의 표시를 그대로 옮긴다(S7 §1).
// 응답지에 남긴 표시(헷갈림 · 찍음 · 시간이 없어 못 풂)는 **사실 그대로 한 줄로** 보여 준다(S8) — 다시 고르게 하지 않는다. 표시가 없으면(sure) 아무 말도 하지 않는다.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

import { CIRCLED } from '@/lib/csat/theater'

import { judgePickMode } from './judge-paper-pick'
import { LureAsks } from './ProcessReveal'
import styles from './theater.module.css'
import learning from './analysis-learning.module.css'
import { TypeClue } from '../browse/TypeClue'

export interface JudgeCommit {
  /** dx 채움이면 null — 서버가 시험 기록에서 읽는다 */
  choice: number | null
  /** 0부터 · 문장을 짚지 않았으면 null */
  evidenceSentence: number | null
  sec: number
  answeredAt: string
  confidence: JudgeConfidence | null
}

export type JudgeConfidence = 'sure' | 'unsure' | 'guess'
const CONFIDENCE: { value: JudgeConfidence; label: string }[] = [
  { value: 'sure', label: '확실해요' },
  { value: 'unsure', label: '헷갈렸어요' },
  { value: 'guess', label: '찍었어요' },
]

export type JudgePhase = 'practice' | 'transfer' | 'delayed'

/** 응답지의 문항 표시(csat_dx_response.confidence) — sure 는 표시 없음과 같다 */
export type ExamMark = 'sure' | 'unsure' | 'guess' | 'timeout'
const EXAM_MARK: Record<Exclude<ExamMark, 'sure'>, string> = { unsure: '헷갈림', guess: '찍음', timeout: '시간이 없어 못 풂' }

const HEADING: Record<JudgePhase, string> = {
  practice: '먼저 판단해 보세요',
  transfer: '같은 기준을 이 문항에 써 보세요',
  delayed: '며칠 지난 지금, 다시 판단해 보세요',
}

/** 입력 순서 번호 — 글자로도 읽히는 순서(1 → 4) */
function StepNo({ n, invert = false }: { n: number; invert?: boolean }) {
  return (
    <span className={styles.stepNo} data-invert={invert} aria-hidden="true">
      {n}
    </span>
  )
}

/**
 * 선지 · 확신을 **라디오 묶음 하나**로 — Tab 정지점은 묶음마다 1개(고른 것, 없으면 첫 칸) · 위아래/좌우 화살표로 옮기며 고르고 Home/End 로 끝으로 간다
 * (실화면 시범 PROCESS_PILOT §8 — 단추마다 Tab 이 서서 판단까지 Tab 25회 이상). 누르기(클릭 · Space · Enter)는 예전처럼 같은 칸을 다시 누르면 풀린다.
 */
export function RadioRow<T extends string | number>({ label, options, value, disabled, onChange }: {
  label: string
  options: { value: T; text: string; aria?: string; testid: string; className?: string }[]
  value: T | null
  disabled: boolean
  onChange: (v: T | null) => void
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const current = options.findIndex((o) => o.value === value)
  const stop = current >= 0 ? current : 0
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = options.length - 1
    const next = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (i === last ? 0 : i + 1)
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (next == null) return
    e.preventDefault()
    onChange(options[next].value)
    refs.current[next]?.focus()
  }
  return (
    <div className={styles.gateRow} role="radiogroup" aria-label={label} aria-disabled={disabled || undefined}>
      {options.map((o, i) => (
        <button
          key={String(o.value)}
          ref={(el) => { refs.current[i] = el }}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.aria}
          tabIndex={i === stop ? 0 : -1}
          className={o.className}
          disabled={disabled}
          onClick={() => onChange(value === o.value ? null : o.value)}
          onKeyDown={(e) => onKey(e, i)}
          data-testid={o.testid}
        >
          {o.text}
        </button>
      ))}
    </div>
  )
}

/**
 * 단추 묶음 하나 = Tab 한 자리(roving tabindex) — 근거 문장 목록 · 밑줄 다섯(PROCESS_PILOT §9-2 · Tab 줄이기).
 * 화살표 · Home/End 로 초점만 옮기고(고르지 않는다) Space/Enter 로 짚는다. 정지점은 고른 칸, 없으면 마지막 초점 칸.
 */
function useRoving(count: number, selected: number) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const [cursor, setCursor] = useState(0)
  const at = selected >= 0 ? selected : Math.min(cursor, Math.max(0, count - 1))
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const last = count - 1
    const from = refs.current.findIndex((el) => el === document.activeElement)
    const i = from >= 0 ? from : at
    const to = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? Math.min(last, i + 1)
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? Math.max(0, i - 1)
      : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (to == null) return
    e.preventDefault()
    setCursor(to)
    refs.current[to]?.focus()
  }
  const item = (i: number) => ({
    ref: (el: HTMLButtonElement | null) => { refs.current[i] = el },
    tabIndex: i === at ? 0 : -1,
    onFocus: () => setCursor(i),
  })
  return { onKeyDown, item }
}

export function JudgeFirst({
  sentences,
  examChoice = null,
  examMark = null,
  phase = 'practice',
  pending,
  error,
  onSubmit,
  onSkip,
  onSentence,
  paperReady = false,
  sentencesFailed = false,
  onRetrySentences,
  givenFirst = false,
  v2 = false,
  paperStatus = null,
  selectedSentence,
  typeId,
  paperSide = 'left',
  paperPick = false,
  barsHint,
  underlines,
  steps = false,
  lureAsks,
}: {
  /** 오답 거르는 물음(유형 원장 lure_questions 두 줄) — 답을 하나 고른 뒤에 보인다. 어느 선지든 같은 물음이라 정답을 알리지 않는다 */
  lureAsks?: readonly string[]
  /** 기출 묶음 — 입력 칸에 번호(1 답 → 2 문장 → 3 확신 → 4 확정)를 붙인다(지시문 6 §1-8). 문항 화면은 그대로 */
  steps?: boolean
  /** 어법(기출 묶음) — 밑줄 ①~⑤ 가 놓인 문장(0부터). 있으면 근거를 문장 막대 대신 밑줄 다섯에서 고르고, 그 밑줄의 문장으로 제출한다 */
  underlines?: number[] | null
  /** 기출 묶음 — v2 화면 꾸밈 없이 「문제지가 열려 있으면 문제지에서 고른다」 만 켠다(paperStatus 를 따른다) */
  paperPick?: boolean
  /** 막대 아래 안내를 바꾼다(묶음의 「시험지 없이」 · 종이 시험지 번호로 짚기) */
  barsHint?: string
  typeId?: string | null
  /** 원문(문제지) 열이 놓인 쪽 — 안내 문구만 바뀐다(문항 화면은 왼쪽 · 기출 묶음은 오른쪽 곁판) */
  paperSide?: 'left' | 'right'
  /** 2차 ③ — 문제지 상태(v2 에서만 씀). ready 면 문장은 문제지 위에서 고르고 막대를 내보이지 않는다 · loading 이면 기다림 표시 */
  paperStatus?: 'loading' | 'missing' | 'unreadable' | 'ready' | null
  /** 문제지 위에서 고른 문장(0부터) — 화면이 내려 준다. undefined 면 이 칸이 스스로 들고 있다 */
  selectedSentence?: number | null
  /** CSAT_ANALYSIS_V2 — 주 행동(확정)만 크게, 「바로 해설 보기」 는 아래 작은 글 링크로 물러난다 */
  v2?: boolean
  /** 문장 넣기 — 지문의 1번 문장이 종이 문제지에서는 지문 위 상자의 「주어진 문장」 이다(작업 F author 2 · S38). 번호는 그대로 두고 말로 밝힌다 */
  givenFirst?: boolean
  /** 문장 목록(지도)을 읽지 못했나 — 칸을 말없이 빼지 않고 「불러오지 못했어요 · 다시 불러오기」 를 보인다(E2E-A-2) */
  sentencesFailed?: boolean
  /** 다시 불러오기(없으면 페이지를 다시 연다) */
  onRetrySentences?: () => void
  /** 왼쪽 원문 열에 기기 문제지의 글자가 떠 있나 — 떠 있으면 짚은 문장이 원문 위에 표시된다 */
  paperReady?: boolean
  /** 문장 길이들(지도) — 막대 폭만 쓴다. 비어 있으면 근거 문장 칸이 없다 */
  sentences: number[]
  /** 시험 기록에서 고른 답(서버가 본인 회차에서 읽은 값) */
  examChoice?: number | null
  /** 그 문항에 응답지에서 남긴 표시(서버가 본인 회차에서 읽은 값) — 시험 기록에서 온 진입에만 쓴다 */
  examMark?: ExamMark | null
  phase?: JudgePhase
  pending: boolean
  error: string | null
  onSubmit: (commit: JudgeCommit) => void
  onSkip: () => void
  /** 짚은 문장이 바뀔 때 — 화면이 원문 · 지도의 그 자리를 강조한다 */
  onSentence?: (n: number | null) => void
}) {
  const [choice, setChoice] = useState<number | null>(null)
  const [sentence, setSentence] = useState<number | null>(selectedSentence ?? null)
  const [confidence, setConfidence] = useState<JudgeConfidence | null>(null)
  // 판단 소요 시간 — 이 칸이 화면에 선 때부터 확정까지
  const startedAt = useRef<number | null>(null)
  useEffect(() => {
    startedAt.current = Date.now()
  }, [])
  const fromExam = examChoice != null
  const picked = fromExam ? examChoice : choice
  const max = Math.max(1, ...sentences)
  const mode = judgePickMode(v2 || paperPick, paperStatus)
  // 문제지 위에서 고른 문장을 이 칸의 값으로 받는다(제출에 실린다)
  useEffect(() => {
    if (selectedSentence !== undefined) setSentence(selectedSentence)
  }, [selectedSentence])
  const pickSentence = (i: number) => {
    const next = sentence === i ? null : i
    setSentence(next)
    onSentence?.(next)
  }
  const underlineAt = underlines?.length && sentence != null ? underlines.indexOf(sentence) : -1
  const underRove = useRoving(underlines?.length ?? 0, underlineAt)
  const barRove = useRoving(sentences.length, sentence ?? -1)
  const submit = () => {
    if (picked == null || pending) return
    const now = Date.now()
    const sec = Math.min(7200, Math.max(0, Math.round((now - (startedAt.current ?? now)) / 1000)))
    onSubmit({ choice: fromExam ? null : choice, evidenceSentence: sentence, sec, answeredAt: new Date(now).toISOString(), confidence: fromExam ? null : confidence })
  }

  return (
    <section className={`${styles.gate} ${styles.judgeFirst} ${v2 ? learning.judge : ''}`} aria-labelledby="judge-first-title" data-testid="judge-first" data-phase={phase} data-origin={fromExam ? 'exam' : 'app'}>
      <h2 id="judge-first-title" className="break-keep">{HEADING[phase]}</h2>
      {v2 ? <TypeClue typeId={typeId} /> : null}

      <fieldset className={styles.gateField}>
        <legend>{steps ? <StepNo n={1} /> : null}{fromExam ? '시험에서 고른 답' : '답'}</legend>
        <RadioRow
          label={fromExam ? '시험에서 고른 답' : '답 선지'}
          options={[1, 2, 3, 4, 5].map((n) => ({ value: n, text: CIRCLED[n], aria: `${n}번 선지`, testid: `judge-choice-${n}` }))}
          value={picked}
          disabled={fromExam || pending}
          onChange={setChoice}
        />
        {fromExam && examMark && examMark !== 'sure' ? (
          <p className={`${styles.judgeHint} break-keep`} data-testid="judge-exam-mark" data-mark={examMark}>
            응답지에 「{EXAM_MARK[examMark]}」 으로 표시한 문항이에요.
          </p>
        ) : null}
        {lureAsks?.length && picked != null ? <LureAsks asks={lureAsks} choiceLabel={`${CIRCLED[picked]} 선지`} /> : null}
      </fieldset>

      {underlines?.length ? (
        <fieldset className={styles.gateField} data-testid="judge-underline-pick">
          <legend className="break-keep">{steps ? <StepNo n={2} /> : null}그 답을 가른 밑줄 하나{sentence != null && underlines.includes(sentence) ? ` · ${CIRCLED[underlines.indexOf(sentence) + 1]}` : ''}</legend>
          <div className={styles.gateRow} role="group" aria-label="근거 밑줄 — 화살표로 옮기고 Space 로 골라요" onKeyDown={underRove.onKeyDown} data-roving="">
            {underlines.map((s, i) => (
              <button key={i} {...underRove.item(i)} type="button" aria-pressed={sentence === s && underlines.indexOf(s) === i} disabled={pending} onClick={() => pickSentence(s)} aria-label={`근거 밑줄 ${i + 1}번(${s + 1}번째 문장)`} data-testid={`judge-underline-${i + 1}`}>
                {CIRCLED[i + 1]}
              </button>
            ))}
          </div>
          <p className={`${styles.judgeHint} break-keep`} data-testid="judge-hint">
            어법은 밑줄 하나가 판단 단위예요. 구조로 판정한 밑줄을 고르세요.
          </p>
        </fieldset>
      ) : sentences.length && mode === 'paper' ? (
        <fieldset className={styles.gateField} data-testid="judge-paper-pick">
          <legend className="break-keep">{steps ? <StepNo n={2} /> : null}그 답을 정한 문장 하나</legend>
          <p className={`${styles.judgeHint} break-keep`} role="status" data-testid="judge-paper-picked" data-picked={sentence ?? ''}>
            {sentence != null ? `${sentence + 1}번째 문장을 골랐어요. 다른 문장을 누르면 바뀌어요.` : '문제지에서 그 문장을 눌러 고르세요.'}
          </p>
          {sentence != null ? (
            <div className={styles.gateRow}>
              <button type="button" className={styles.gateWord} disabled={pending} onClick={() => pickSentence(sentence)} data-testid="judge-paper-clear">
                고른 문장 풀기
              </button>
            </div>
          ) : null}
          {givenFirst ? (
            <p className={`${styles.judgeHint} break-keep`} data-testid="judge-given-first">
              문제지 맨 위 상자의 「주어진 문장」 도 고를 수 있어요.
            </p>
          ) : null}
        </fieldset>
      ) : sentences.length && mode === 'loading' ? (
        <fieldset className={styles.gateField} data-testid="judge-paper-loading" aria-busy="true">
          <legend className="break-keep">{steps ? <StepNo n={2} /> : null}그 답을 정한 문장 하나</legend>
          <p className={`${styles.judgeHint} break-keep`} role="status">
            문제지를 여는 중이에요. 열리면 지문에서 문장을 직접 눌러 고를 수 있어요.
          </p>
        </fieldset>
      ) : sentences.length ? (
        <fieldset className={styles.gateField}>
          <legend className="break-keep">{steps ? <StepNo n={2} /> : null}그 답을 정한 문장 하나{sentence != null ? ` · ${sentence + 1}번째 문장` : ''}</legend>
          <div className={styles.gateSentences} role="group" aria-label="근거 문장 — 화살표로 옮기고 Space 로 골라요" onKeyDown={barRove.onKeyDown} data-roving="" data-testid="judge-sentences">
            {sentences.map((chars, i) => (
              <button key={i} {...barRove.item(i)} type="button" aria-pressed={sentence === i} disabled={pending} onClick={() => pickSentence(i)} aria-label={givenFirst && i === 0 ? '근거 1번째 문장(주어진 문장)' : `근거 ${i + 1}번째 문장`} data-testid={`judge-sentence-${i}`}>
                {/* 막대만으로는 어느 문장인지 안 보인다(PROCESS_PILOT §8-2 ①) — 보이는 글자로 「n번째 문장」. 원문 글자는 싣지 않는다 */}
                <span className={`${styles.gateNo} ${styles.gateNoLabel}`} aria-hidden>{givenFirst && i === 0 ? '1번째(주어진)' : `${i + 1}번째 문장`}</span>
                <span className={styles.gateBar} style={{ width: `${Math.max(12, Math.round((100 * chars) / max))}%` }} aria-hidden />
              </button>
            ))}
          </div>
          {/* 막대에는 번호와 길이뿐이다 — 어느 문장인지 알 길을 한 줄로 알린다(트랙 B 화면 확인 2026-11-14) */}
          <p className={`${styles.judgeHint} break-keep`} data-testid="judge-hint" data-paper={paperReady}>
            {barsHint ?? (v2 ? '문제지를 열면 문장을 직접 고를 수 있어요.' : paperReady ? `번호를 누르면 ${paperSide === 'right' ? '오른쪽' : '왼쪽'} 원문에서 그 문장이 표시돼요.` : `번호는 지문의 문장 순서예요. ${paperSide === 'right' ? '오른쪽' : '왼쪽'}에 문제지가 열리면 누른 문장이 원문에 표시돼요.`)}
          </p>
          {givenFirst ? (
            <p className={`${styles.judgeHint} break-keep`} data-testid="judge-given-first">
              1번은 문제지에서 지문 위 상자에 따로 있는 「주어진 문장」 이에요. 지문 본문은 2번부터예요.
            </p>
          ) : null}
        </fieldset>
      ) : sentencesFailed ? (
        <fieldset className={styles.gateField} data-testid="judge-sentences-failed">
          <legend className="break-keep">{steps ? <StepNo n={2} /> : null}그 답을 정한 문장 하나</legend>
          <p className={`${styles.judgeHint} break-keep`} role="status">
            문장 목록을 지금 불러오지 못했어요. 이대로 확정하면 근거 문장 없이 답만 저장돼요.
          </p>
          <div className={styles.gateRow}>
            <button type="button" className={styles.gateWord} disabled={pending} onClick={() => (onRetrySentences ? onRetrySentences() : window.location.reload())} data-testid="judge-sentences-retry">
              다시 불러오기
            </button>
          </div>
        </fieldset>
      ) : null}

      {v2 ? <figure className={learning.relation} data-testid="judge-evidence-relation" data-connected={picked != null && sentence != null}>
        <figcaption>내가 연결한 근거</figcaption>
        <div className={learning.relationNodes}>
          <span className={learning.relationNode} data-picked={sentence != null}><small>지문</small><b>{sentence == null ? '근거 선택 전' : `${sentence + 1}번째 문장`}</b></span>
          <svg viewBox="0 0 54 24" aria-hidden="true"><path d="M2 12h46m-7-7 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={picked != null && sentence != null ? undefined : '3 3'} /></svg>
          <span className={learning.relationNode} data-picked={picked != null}><small>{fromExam ? '시험에서 고른 답' : '내가 고른 답'}</small><b>{picked == null ? '선지 선택 전' : `${CIRCLED[picked]} 선지`}</b></span>
        </div>
        <p>내가 고른 연결이에요. 확정한 뒤 정답 근거와 견주어 봐요.</p>
      </figure> : null}

      {!fromExam && phase === 'practice' ? (
        <fieldset className={styles.gateField}>
          <legend className="break-keep">{steps ? <StepNo n={3} /> : null}이 답에 얼마나 확신하나요 (고르지 않아도 돼요)</legend>
          <RadioRow
            label="확신"
            options={CONFIDENCE.map((c) => ({ value: c.value, text: c.label, testid: `judge-confidence-${c.value}`, className: styles.gateWord }))}
            value={confidence}
            disabled={pending}
            onChange={setConfidence}
          />
        </fieldset>
      ) : null}

      {error ? (
        <p className="break-keep text-[13px] text-[var(--t1)]" role="alert" data-testid="judge-error">
          {error}
        </p>
      ) : null}

      <div className={styles.gateActions}>
        <button type="button" className={v2 ? `${styles.gatePrimary} ${styles.gatePrimaryBig}` : styles.gatePrimary} disabled={picked == null || pending} onClick={submit} data-testid="judge-submit">
          {steps && !pending ? <StepNo n={4} invert /> : null}
          {pending ? '채점하는 중…' : '확정하고 대조'}
        </button>
        {v2 ? null : (
          <button type="button" className={styles.gateQuiet} disabled={pending} onClick={onSkip} data-testid="judge-skip">
            바로 해설 보기
          </button>
        )}
      </div>
      {v2 ? (
        <p className={styles.judgeSkipLine}>
          <button type="button" className={styles.gateLink} disabled={pending} onClick={onSkip} data-testid="judge-skip">
            판단 없이 바로 해설 보기
          </button>
        </p>
      ) : null}
    </section>
  )
}
