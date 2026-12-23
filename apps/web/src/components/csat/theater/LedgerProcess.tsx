'use client'

// apps/web/src/components/csat/theater/LedgerProcess.tsx
//
// PROCESS_V2 학습자 과정 — 답을 고르기 전에 원장(기준 v2.2)의 들머리 → 걸음을 손 동작으로 한다(PROCESS_V2 §1 · §6 · §7 · §8).
//   · 들머리: 원장 `entry` 한 줄 + 갈래 물음(`entry.branches[].ask`)을 하나씩 「예/아니요」로 고른다 → 따를 걸음이 정해진다.
//   · 걸음: 원장 `method[i].say`(말하는 꼴)를 제목으로, 긴 `step` 을 설명으로 하나씩 보이고, 그 걸음이 겨누는 문장(1~2개)을 짚는다. 걸음은 차례로 하나씩 나타난다.
//   · 선지(children = JudgeFirst)는 걸음 뒤에 열린다. 잠긴 동안에도 맨 앞 「선지로 건너뛰기」 링크가 늘 있다(Tab 첫 자리 · 건너뜀은 기록).
//   · 비계 §6: full = 걸음 전부 · folded = 접힘(펼칠 수 있음) · none = 걸음 없음. 걸음을 받은 시도는 숙달에 넣지 않는다.
//   · 걸음 입력은 맞음/틀림을 알려 주지 않는다(정답 보호 · 점수 없음). 화면의 방법 글자는 모두 원장에서 온다.
//   · 각인 층(seq 12 A3): 걸음 띠(say 조각 가로 · 지금 걸음 채움 · 마친 걸음은 왼쪽으로 접혀 쌓임) ·
//     짚기 반응(그 유형 뿌리의 동작 — R3 은 짚은 두 줄 사이에 선) · 기기 문제지가 있으면 막대 대신 원문 문장.
import { motion, MotionConfig } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import { RootGlyph } from '@/components/csat/imprint/root-glyph'

import { track } from '@/lib/analytics/client'
import { rootOf } from '@/lib/csat/imprint/roots'
import type { CriteriaSlice } from '@/lib/csat/method/ledger-core'
import { countsTowardMastery, resolveEntry, scaffoldReceived, togglePick, type BranchAnswer, type ScaffoldMode } from '@/lib/csat/method/process'

import { RadioRow } from './JudgeFirst'
import gate from './theater.module.css'
import styles from './process.module.css'

type Action = 'entry' | 'pick' | 'next' | 'skip' | 'open' | 'expand'

/** 짚기 단추에는 번호뿐이다 — 문장 원문은 학습자 기기의 문제지(곁판)에만 있다(D15 · 공개 응답에 지문 글자 없음) */
export const PICK_POINTER = '문장 원문은 문제지 곁판에서 보세요. 곁판의 문장을 눌러도 짚혀요.'
/** 단추 글자 — 문장 순서 번호(문제지 문장 순서와 같다) */
export const pickLabel = (i: number, givenFirst: boolean) => (givenFirst && i === 0 ? '1번째 문장(주어진 문장)' : `${i + 1}번째 문장`)

const ANSWER_TEXT: Record<BranchAnswer, string> = { yes: '예', no: '아니요' }

export interface LedgerProcessProps {
  /** 판단 전 조각(entry·method step/say·branches) — 원장 전체를 클라이언트에 싣지 않는다(#16) */
  criteria: CriteriaSlice
  /** 문장 길이(지도) — 짚기 단추의 막대 폭만 쓴다 */
  sentences: number[]
  /** 기기 문제지에서 잘라 낸 문장 원문(번호별 · 못 맞춘 줄은 null) — 있으면 막대 대신 원문을 그린다. 서버에서 오지 않는다(D15) */
  lines?: readonly (string | null)[] | null
  mode: ScaffoldMode
  /** 문장 넣기 — 1번 문장이 「주어진 문장」 */
  givenFirst?: boolean
  /** 문제지 위에서 누른 문장 — 걸음 중이면 그 걸음의 짚기로 받는다(seq 가 바뀔 때마다 한 번) */
  tap?: { n: number; seq: number } | null
  /** 짚기 단추 위 한 줄 — 문장 원문을 어디서 보는지(기본: 문제지 곁판). 원문 글자는 서버에서 오지 않아(D15) 단추에 싣지 않는다 */
  pickPointer?: string
  /** 걸음이 진행 중인가(선지가 아직 잠겼나) — 화면이 문제지 누름을 걸음으로 보낼지 정한다 */
  onActive?: (active: boolean) => void
  /** 걸음마다 짚은 문장(걸음 순서) — 바뀔 때마다. 공개 뒤 「내가 짚은 곳 ↔ 근거 자리」 에 쓴다 */
  onPicks?: (picks: number[][]) => void
  /** 걸음을 받았나(숙달 미산입) — 바뀔 때마다 */
  onScaffold?: (received: boolean) => void
  disabled?: boolean
  /** 선지 · 확신 · 확정(JudgeFirst) */
  children: ReactNode
}

export function LedgerProcess({ criteria, sentences, lines = null, mode, givenFirst = false, pickPointer = PICK_POINTER, tap = null, onActive, onPicks, onScaffold, disabled = false, children }: LedgerProcessProps) {
  const [expanded, setExpanded] = useState(false)
  const [answers, setAnswers] = useState<BranchAnswer[]>([])
  const [step, setStep] = useState(0)
  const [picks, setPicks] = useState<number[][]>([])
  const [opened, setOpened] = useState(false)
  // 짚기 단추 묶음 = Tab 한 자리(roving tabindex) — 화살표로 옮기고 Space/Enter 로 짚는다
  const [cursor, setCursor] = useState(0)
  const pickRefs = useRef<(HTMLButtonElement | null)[]>([])
  const headRef = useRef<HTMLHeadingElement | null>(null)
  const optionsRef = useRef<HTMLDivElement | null>(null)
  const moved = useRef(false)
  // 짚기 반응 — 마지막으로 짚은 줄이 뿌리 동작으로 한 번 반응한다(seq 로 다시 돈다). 맞고 틀림은 말하지 않는다
  const root = rootOf(criteria.typeId)
  const [react, setReact] = useState<{ n: number; seq: number } | null>(null)
  const groupRef = useRef<HTMLDivElement | null>(null)
  const [link, setLink] = useState<{ y1: number; y2: number } | null>(null)

  const showSteps = mode === 'full' || (mode === 'folded' && expanded)
  const received = scaffoldReceived(mode, expanded)
  const counted = countsTowardMastery(mode, expanded)
  const entry = resolveEntry(criteria, answers)
  const order = entry.methodIdx ?? []
  const total = order.length
  const resolved = entry.methodIdx != null
  // full 은 걸음을 마치거나 건너뛸 때까지 선지가 잠긴다. folded 는 독립 시도가 기본이라 잠그지 않는다
  const locked = mode === 'full' && !opened
  const inSteps = showSteps && entry.methodIdx != null && step < total && !opened

  const emit = (action: Action, o: { step?: number; answer?: BranchAnswer | null } = {}) =>
    track({ name: 'csat_process_step', props: { action, step: o.step ?? -1, total, answer: o.answer ?? 'none', mode, counted: action === 'expand' ? false : counted } })

  useEffect(() => onScaffold?.(received), [onScaffold, received])
  useEffect(() => onPicks?.(picks), [onPicks, picks])
  useEffect(() => onActive?.(locked || inSteps), [onActive, locked, inSteps])

  // 걸음이 바뀌면 새 걸음 제목으로 초점을 옮긴다(§8) — 첫 화면에서는 옮기지 않는다
  useEffect(() => {
    if (!moved.current) return
    if (opened) optionsRef.current?.focus()
    else headRef.current?.focus()
  }, [step, answers.length, resolved, opened])

  // 문제지 누름 → 지금 걸음의 짚기
  const lastTap = useRef<number | null>(tap?.seq ?? null)
  useEffect(() => {
    if (!tap || tap.seq === lastTap.current) return
    lastTap.current = tap.seq
    if (inSteps) pick(tap.n)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 누름 한 번(seq)에만 반응한다
  }, [tap])

  // R3 이음 — 지금 걸음에서 두 줄을 짚으면 그 둘 사이에 선을 긋는다(단추 자리를 재서)
  const linkKey = root === 'R3' ? [...(picks[step] ?? [])].sort((a, b) => a - b).join(',') : ''
  useLayoutEffect(() => {
    const ab = linkKey.split(',').filter(Boolean).map(Number)
    const g = groupRef.current
    const ea = ab.length === 2 ? pickRefs.current[ab[0]] : null
    const eb = ab.length === 2 ? pickRefs.current[ab[1]] : null
    if (!g || !ea || !eb) {
      setLink(null)
      return
    }
    const top = g.getBoundingClientRect().top
    const ra = ea.getBoundingClientRect()
    const rb = eb.getBoundingClientRect()
    setLink({ y1: ra.top - top + ra.height / 2, y2: rb.top - top + rb.height / 2 })
  }, [linkKey])

  if (mode === 'none') return <>{children}</>

  const answer = (i: number, a: BranchAnswer | null) => {
    if (a == null) return
    moved.current = true
    setAnswers((xs) => [...xs.slice(0, i), a])
    setStep(0)
    setPicks([])
    emit('entry', { step: i, answer: a })
  }
  function pick(n: number) {
    setReact((r) => ({ n, seq: (r?.seq ?? 0) + 1 }))
    setPicks((all) => {
      const next = [...all]
      next[step] = togglePick(all[step] ?? [], n)
      return next
    })
    emit('pick', { step })
  }
  const next = () => {
    moved.current = true
    emit('next', { step })
    if (step + 1 >= total) {
      setOpened(true)
      emit('open', { step })
    }
    setStep((s) => s + 1)
  }
  const skip = () => {
    moved.current = true
    setOpened(true)
    emit('skip', { step: entry.methodIdx == null ? -1 : step })
  }
  const expand = () => {
    setExpanded(true)
    emit('expand')
  }

  const curPicks = picks[step] ?? []
  const hasLines = Boolean(lines && lines.some(Boolean))
  const at = Math.min(cursor, Math.max(0, sentences.length - 1))
  const onPickKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = sentences.length - 1
    const to = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? Math.min(last, at + 1)
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? Math.max(0, at - 1)
      : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (to == null) return
    e.preventDefault()
    setCursor(to)
    pickRefs.current[to]?.focus()
  }
  const announce = entry.methodIdx == null
    ? `들머리 — 갈래 물음 ${(entry.nextAsk ?? 0) + 1}`
    : step < total ? `${step + 1}/${total} 걸음 — ${criteria.method[order[step]].step}` : '걸음을 마쳤어요. 선지가 열렸어요.'

  return (
    <div className={styles.process} data-testid="ledger-process" data-mode={mode} data-counted={counted}>
      {/* 건너뛰기 링크 — 걸음 맨 앞 Tab 한 자리. 누르면 선지가 열리고 초점이 선지로 간다(건너뜀은 기록) */}
      {locked || inSteps ? (
        <button type="button" className={styles.skipLink} onClick={skip} disabled={disabled} data-testid="ledger-skip">
          선지로 건너뛰기
        </button>
      ) : null}
      {mode === 'folded' && !expanded ? (
        <div className={styles.fold}>
          <button type="button" className={gate.gateQuiet} aria-expanded={false} aria-controls="ledger-steps" onClick={expand} disabled={disabled} data-testid="ledger-expand">
            걸음 펼쳐 보기
          </button>
          <p className={`${styles.note} break-keep`}>펼치고 낸 판단은 숙달에 넣지 않아요. 혼자 낸 판단만 들어가요.</p>
        </div>
      ) : null}

      {showSteps ? (
        <section id="ledger-steps" className={styles.steps} aria-label="판단 전 걸음" data-testid="ledger-steps">
          <p className="sr-only" aria-live="polite" data-testid="ledger-live">{announce}</p>
          <p id="ledger-start" tabIndex={-1} className={`${styles.entry} break-keep`} data-testid="ledger-entry">{criteria.entry}</p>
          {entry.methodIdx != null ? (
            <MotionConfig reducedMotion="user">
              <ol className={styles.band} aria-label="걸음 띠" data-testid="ledger-band">
                {order.map((m, k) => {
                  const state = opened || k < step ? 'done' : k === step ? 'current' : 'next'
                  const say = criteria.method[m].say ?? `${k + 1}번째 걸음`
                  return (
                    <motion.li key={`${m}-${k}`} layout transition={{ layout: { duration: 0.45, ease: [0.6, 0, 0.2, 1] } }} className={styles.bandStep} data-state={state} aria-current={state === 'current' ? 'step' : undefined} data-testid={`ledger-band-step-${k}`} title={state === 'done' ? say : undefined}>
                      <span className={styles.bandNum} aria-hidden={state === 'done' ? undefined : true}>{k + 1}</span>
                      <span className={`${styles.bandSay} break-keep`} data-folded={state === 'done'}>{say}</span>
                    </motion.li>
                  )
                })}
              </ol>
            </MotionConfig>
          ) : null}

          {criteria.branches.map((b, i) => {
            if (i > (entry.nextAsk ?? answers.length - 1)) return null
            const current = entry.nextAsk === i
            return (
              <div key={i} className={styles.step} data-state={current ? 'current' : 'done'} data-testid={`ledger-branch-${i}`}>
                <h3 ref={current ? headRef : undefined} tabIndex={-1} className={`${styles.stepHead} break-keep`}>
                  들머리 물음 {i + 1}
                </h3>
                <p className={`${styles.stepText} break-keep`}>{b.ask}</p>
                <RadioRow
                  label={`들머리 물음 ${i + 1}`}
                  options={(['yes', 'no'] as const).map((v) => ({ value: v, text: ANSWER_TEXT[v], testid: `ledger-branch-${i}-${v}` }))}
                  value={answers[i] ?? null}
                  disabled={disabled || opened}
                  onChange={(v) => answer(i, v)}
                />
              </div>
            )
          })}

          {entry.methodIdx != null
            ? order.map((m, k) => {
                if (k > step) return null
                const current = k === step && !opened
                const mine = picks[k] ?? []
                return (
                  <div key={`${m}-${k}`} className={styles.step} data-state={current ? 'current' : 'done'} data-testid={`ledger-step-${k}`}>
                    <h3 ref={current ? headRef : undefined} tabIndex={-1} className={`${styles.stepHead} break-keep`}>
                      {k + 1}/{total} 걸음{criteria.method[m].say ? ` · ${criteria.method[m].say}` : ''}
                    </h3>
                    <p className={`${styles.stepText} break-keep`}>{criteria.method[m].step}</p>
                    {current ? (
                      <>
                        <p className={`${styles.note} break-keep`} id={`ledger-step-${k}-hint`}>이 걸음이 겨누는 문장을 짚으세요(한두 문장). 다시 누르면 풀려요.</p>
                        {sentences.length && pickPointer && !hasLines ? <p className={`${styles.note} break-keep`} data-testid="ledger-pick-pointer">{pickPointer}</p> : null}
                        {sentences.length ? (
                          <div ref={groupRef} className={`${gate.gateSentences} ${styles.picks}`} role="group" aria-label="짚을 문장 — 화살표로 옮기고 Space 로 짚어요" aria-describedby={`ledger-step-${k}-hint`} onKeyDown={onPickKey} data-roving="" data-root={root ?? undefined} data-source={hasLines ? 'paper' : 'bars'} data-testid="ledger-picks">
                            {link ? (
                              <svg className={styles.link} aria-hidden="true" data-testid="ledger-link" style={{ top: 0, height: Math.max(link.y1, link.y2) + 8 }}>
                                <path className={styles.linkPath} d={`M14 ${link.y1}C-2 ${link.y1} -2 ${link.y2} 14 ${link.y2}`} />
                              </svg>
                            ) : null}
                            {sentences.map((chars, i) => {
                              const on = curPicks.includes(i)
                              const hit = on && react?.n === i ? react.seq : 0
                              const text = lines?.[i] ?? null
                              return (
                                <button key={i} ref={(el) => { pickRefs.current[i] = el }} type="button" tabIndex={i === at ? 0 : -1} className={styles.pick} aria-pressed={on} disabled={disabled} onFocus={() => setCursor(i)} onClick={() => pick(i)} data-testid={`ledger-pick-${i}`}>
                                  <span className={`${styles.pickLabel} break-keep`}>{pickLabel(i, givenFirst)}</span>
                                  <span key={hit} className={styles.pickBody} data-react={hit && root ? root : undefined}>
                                    {text ? (
                                      <span className={styles.pickText} lang="en" data-testid={`ledger-pick-text-${i}`}>{text}</span>
                                    ) : (
                                      <span className={gate.gateBar} style={{ width: `${Math.max(12, Math.round((100 * chars) / Math.max(1, ...sentences)))}%` }} aria-hidden />
                                    )}
                                  </span>
                                  {hit && root ? (
                                    <span key={`g${hit}`} className={styles.pickGlyph} data-testid={`ledger-pick-react-${i}`}>
                                      <RootGlyph root={root} play />
                                    </span>
                                  ) : null}
                                </button>
                              )
                            })}
                          </div>
                        ) : null}
                        <div className={gate.gateActions}>
                          <button type="button" className={gate.gatePrimary} disabled={disabled || (sentences.length > 0 && curPicks.length === 0)} onClick={next} data-testid="ledger-next">
                            {k + 1 >= total ? '선지 열기' : '다음 걸음'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className={`${styles.note} break-keep`} data-testid={`ledger-step-${k}-picked`}>
                        {mine.length ? `짚은 문장: ${mine.map((x) => x + 1).join(', ')}번째` : '짚은 문장 없음'}
                      </p>
                    )}
                  </div>
                )
              })
            : null}
        </section>
      ) : null}

      {locked ? (
        <div className={styles.locked} aria-disabled="true" data-testid="ledger-locked">
          <p className="break-keep">선지는 걸음을 마치면 열려요. 맨 위 「선지로 건너뛰기」로 바로 열 수 있어요.</p>
        </div>
      ) : (
        <div ref={optionsRef} tabIndex={-1} className={styles.options} data-testid="ledger-options">
          {children}
        </div>
      )}
    </div>
  )
}
