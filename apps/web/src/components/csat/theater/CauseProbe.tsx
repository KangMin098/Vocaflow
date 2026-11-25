// apps/web/src/components/csat/theater/CauseProbe.tsx
'use client'
//
// **놓친 곳 따라가 보기**(S6 · S7). 틀린 판단(주로 시험 응답지에서 온 오답) 뒤, 정답을 받기 **전에** 선다 — 짧은 물음 몇 개 → 단서를 한 단계씩 받으며 선지를 다시 고른다.
// 채점하는 시험이 아니라 분석의 사고 단계다: 점수 · 정답률 · 맞은 개수를 보이지 않는다.
// 잠금이 아니다: 「건너뛰고 대조 보기」 가 항상 있고, 건너뛰면 기록이 남지 않을 뿐이다.
// 이 컴포넌트는 고르기만 한다 — 채점 · 기록 · 다음 힌트는 서버(`POST /api/csat/item/[slug]/probe`)가 준다. 확인 문항의 정답 · 힌트 글 · 본 문항 정답은 처음부터 갖고 있지 않다.
// 문구는 이 문항에서 있었던 일만 말한다(맞았다 · 틀렸다 · 몇 번째 힌트). 학습자가 어떤 사람인지는 말하지 않는다.

import { useEffect, useRef, useState } from 'react'

import type { ProbeMiniView, ProbeView } from '@/lib/csat/cause-probe/availability'
import { CIRCLED } from '@/lib/csat/theater'

import styles from './theater.module.css'
import learning from './analysis-learning.module.css'

export interface ProbeCall {
  action: 'mini' | 'retry'
  probeId?: string
  choice: number
  sec: number
}
export interface ProbeReply {
  ok: boolean
  correct?: boolean
  /** mini — 그 확인 문항의 정답 번호 */
  answer?: number
  /** retry */
  step?: number
  done?: boolean
  nextHint?: { n: number; text: string } | null
  error?: string
}

const KIND_LABEL: Record<ProbeMiniView['kind'], string> = { stem: '발문이 묻는 것', vocab: '낱말의 뜻', sentence: '문장의 뜻', evidence: '근거', ref: '가리키는 말', contrast: '고른 선지' }

export function CauseProbe({
  probe,
  wrongChoice,
  fromExam = false,
  send,
  onFinish,
  finishing,
  finishError,
  onSentence,
}: {
  probe: ProbeView
  /** 본 문항에서 고른 답(틀린 답) */
  wrongChoice: number
  /** 시험 응답지에서 온 오답인가 — 머리말만 달라진다 */
  fromExam?: boolean
  send: (call: ProbeCall) => Promise<ProbeReply>
  /** 정답 · 해설을 연다. skipped = 확인 문항 · 다시 풀기를 하나도 하지 않고 넘어감 */
  onFinish: (how: { skipped: boolean; minis: number; retries: number; solved: boolean }) => void
  finishing: boolean
  finishError: string | null
  /** 원문에서 비출 문장(0부터) */
  onSentence?: (n: number | null) => void
}) {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 방금 답한 확인 문항의 결과(다음으로 넘어가기 전까지 보인다)
  const [marked, setMarked] = useState<{ correct: boolean; answer: number } | null>(null)
  const [miniDone, setMiniDone] = useState(0)
  // 다시 풀기 — 받은 힌트(2단계부터) · 지금 단계 · 끝났나
  const [hints, setHints] = useState<{ n: number; text: string }[]>([])
  const [step, setStep] = useState(1)
  const [retries, setRetries] = useState(0)
  const [retryEnd, setRetryEnd] = useState<null | 'solved' | 'exhausted'>(null)
  const [lastWrong, setLastWrong] = useState<number | null>(null)
  const startedAt = useRef<number>(0)
  const headRef = useRef<HTMLHeadingElement>(null)

  const mini = i < probe.minis.length ? probe.minis[i] : null
  const inRetry = mini == null && probe.hintSteps > 0
  const allDone = mini == null && (!inRetry || retryEnd != null)

  useEffect(() => {
    startedAt.current = Date.now()
    onSentence?.(mini?.sentence != null ? mini.sentence - 1 : mini?.seam?.before != null ? mini.seam.before - 1 : mini?.seam?.after != null ? mini.seam.after - 1 : null)
    headRef.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, step])

  const secNow = () => Math.min(7200, Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)))
  const call = async (c: ProbeCall) => {
    setBusy(true)
    setError(null)
    try {
      const r = await send(c)
      if (!r.ok) setError(r.error ?? '지금은 확인할 수 없어요. 다시 눌러 주세요')
      return r.ok ? r : null
    } catch {
      setError('연결이 끊겼어요. 다시 눌러 주세요')
      return null
    } finally {
      setBusy(false)
    }
  }
  const submitMini = async () => {
    if (!mini || pick == null || busy || marked) return
    const r = await call({ action: 'mini', probeId: mini.probeId, choice: pick, sec: secNow() })
    if (!r || typeof r.answer !== 'number') return
    setMarked({ correct: r.correct === true, answer: r.answer })
    setMiniDone((n) => n + 1)
  }
  const nextMini = () => {
    setMarked(null)
    setPick(null)
    setI((n) => n + 1)
  }
  const submitRetry = async () => {
    if (pick == null || busy || retryEnd) return
    const r = await call({ action: 'retry', choice: pick, sec: secNow() })
    if (!r) return
    setRetries((n) => n + 1)
    if (r.correct) return setRetryEnd('solved')
    setLastWrong(pick)
    setPick(null)
    if (r.done || !r.nextHint) return setRetryEnd('exhausted')
    setHints((h) => [...h, r.nextHint as { n: number; text: string }])
    setStep(r.nextHint.n)
  }
  const finish = () => onFinish({ skipped: miniDone === 0 && retries === 0, minis: miniDone, retries, solved: retryEnd === 'solved' })

  return (
    <section className={`${styles.gate} ${styles.judgeFirst} ${learning.judge}`} aria-labelledby="cause-probe-title" data-testid="cause-probe" data-stage={mini ? 'mini' : allDone ? 'done' : 'retry'}>
      <p className={styles.gateEyebrow}>
        {fromExam ? '시험에서' : '방금'} 고른 {CIRCLED[wrongChoice]} 은 정답이 아니에요 · 대조 전에, 어디서 놓쳤는지 따라가 봐요
      </p>

      {mini ? (
        <>
          <h2 id="cause-probe-title" ref={headRef} tabIndex={-1} className="break-keep">
            <span className={styles.gateEyebrow}>{i + 1} / {probe.minis.length} · {mini.seam ? '앞뒤 문장 이음' : KIND_LABEL[mini.kind]}</span>
            <br />
            {mini.stem}
          </h2>
          {mini.seam ? (
            <div className={`${styles.probeSeam} break-keep`} data-testid="probe-seam" aria-label="내가 고른 자리의 앞뒤 문장">
              <button type="button" disabled={mini.seam.before == null} onClick={() => mini.seam?.before != null && onSentence?.(mini.seam.before - 1)}>{mini.seam.before != null ? `앞 문장 ${mini.seam.before}번` : '글의 처음'}</button>
              <span className={styles.probeSeamGap} aria-hidden="true">내가 고른 자리</span>
              <button type="button" disabled={mini.seam.after == null} onClick={() => mini.seam?.after != null && onSentence?.(mini.seam.after - 1)}>{mini.seam.after != null ? `뒤 문장 ${mini.seam.after}번` : '글의 끝'}</button>
            </div>
          ) : null}
          <fieldset className={styles.gateField}>
            <legend className="sr-only">보기</legend>
            <div className={styles.probeOptions}>
              {mini.options.map((text, k) => {
                const n = k + 1
                const state = marked ? (n === marked.answer ? 'answer' : n === pick ? 'missed' : 'rest') : undefined
                return (
                  <button key={n} type="button" aria-pressed={pick === n} disabled={busy || marked != null} data-state={state} onClick={() => setPick(pick === n ? null : n)} data-testid={`probe-option-${n}`} className="break-keep">
                    <span className={styles.gateNo}>{n}</span>
                    <span>{text}</span>
                    {state === 'answer' ? <span className={styles.probeMark}>맞는 보기</span> : state === 'missed' ? <span className={styles.probeMark}>고른 보기</span> : null}
                  </button>
                )
              })}
            </div>
          </fieldset>
          {marked ? (
            <p className={`${styles.feedback} break-keep text-[13px] text-[var(--t1)]`} role="status" data-testid="probe-mini-result" data-correct={marked.correct}>
              {marked.correct ? '여기는 맞게 봤어요.' : `여기서 어긋났어요. 맞는 보기는 ${marked.answer}번이에요.`}
            </p>
          ) : null}
        </>
      ) : inRetry && !retryEnd ? (
        <>
          <h2 id="cause-probe-title" ref={headRef} tabIndex={-1} className="break-keep">
            {step === 1 ? '이제 선지를 다시 골라 보세요' : `단서 ${step - 1}을 보고 다시 골라 보세요`}
          </h2>
          {hints.length ? (
            <ol className={styles.probeHints} data-testid="probe-hints">
              {hints.map((h) => (
                <li key={h.n} className="break-keep" data-latest={h.n === step}>
                  <span className={styles.gateNo}>단서 {h.n - 1}</span>
                  <span>{h.text}</span>
                </li>
              ))}
            </ol>
          ) : null}
          <fieldset className={styles.gateField}>
            <legend>답{lastWrong != null ? ` · 방금 고른 ${CIRCLED[lastWrong]} 은 정답이 아니에요` : ''}</legend>
            <div className={styles.gateRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-pressed={pick === n} aria-label={`${n}번 선지`} disabled={busy} onClick={() => setPick(pick === n ? null : n)} data-testid={`probe-retry-${n}`}>
                  {CIRCLED[n]}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      ) : (
        <h2 id="cause-probe-title" ref={headRef} tabIndex={-1} className="break-keep" data-testid="probe-done" data-end={retryEnd ?? 'minis'}>
          {retryEnd === 'solved' ? (retries === 1 ? '단서 없이 다시 골라 정답에 닿았어요. 이제 근거와 대조해 보세요.' : `단서 ${retries - 1}개를 본 뒤 정답에 닿았어요. 이제 근거와 대조해 보세요.`) : retryEnd === 'exhausted' ? '단서를 모두 봤어요. 이제 정답 근거와 대조해 보세요.' : '여기까지 따라왔어요. 이제 정답 근거와 대조해 보세요.'}
        </h2>
      )}

      {error || finishError ? (
        <p className="break-keep text-[13px] text-[var(--t1)]" role="alert" data-testid="probe-error">
          {error ?? finishError}
        </p>
      ) : null}

      <div className={styles.gateActions}>
        {mini && !marked ? (
          <button type="button" className={styles.gatePrimary} disabled={pick == null || busy} onClick={() => void submitMini()} data-testid="probe-submit">
            {busy ? '확인하는 중…' : '확인'}
          </button>
        ) : mini ? (
          <button type="button" className={styles.gatePrimary} onClick={nextMini} data-testid="probe-next">
            다음
          </button>
        ) : inRetry && !retryEnd ? (
          <button type="button" className={styles.gatePrimary} disabled={pick == null || busy} onClick={() => void submitRetry()} data-testid="probe-retry-submit">
            {busy ? '보는 중…' : '이 선지로'}
          </button>
        ) : (
          <button type="button" className={styles.gatePrimary} disabled={finishing} onClick={finish} data-testid="probe-finish">
            {finishing ? '여는 중…' : '정답 근거와 대조'}
          </button>
        )}
        {!allDone ? (
          <button type="button" className={styles.gateQuiet} disabled={busy || finishing} onClick={finish} data-testid="probe-skip">
            건너뛰고 대조 보기
          </button>
        ) : null}
      </div>
    </section>
  )
}
