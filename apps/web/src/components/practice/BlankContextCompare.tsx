// apps/web/src/components/practice/BlankContextCompare.tsx
'use client'

import { useId, useState } from 'react'

import type { DcpGradeResult, DcpItem } from '@/lib/learner/dcp'

export interface BlankContextModel {
  prefix: string
  suffix: string
  choices: readonly string[]
  submittedNumber: number
  submittedPhrase: string
  registeredNumber: number | null
  registeredPhrase: string | null
}

/** 성공 영수증의 선택만 재구성한다. 문자열 숫자 · 추정 정답 · 다른 빈칸 모양은 받지 않는다. */
export function blankContextFor(item: DcpItem, result: DcpGradeResult, submitted: Record<string, unknown> | null): BlankContextModel | null {
  if (item.type !== 'blank' || !result || result.ok !== true || typeof result.correct !== 'boolean') return null
  const payload = item.payload
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !('passage' in payload) || !('choices' in payload)) return null
  const { passage, choices } = payload
  if (typeof passage !== 'string' || !passage.trim() || !Array.isArray(choices) || choices.length !== 5 || !choices.every((c) => typeof c === 'string' && c.trim().length > 0)) return null
  const choice = submitted?.choice
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 1 || choice > 5) return null
  const runs = passage.match(/_+/g)
  if (!runs || runs.length !== 1 || runs[0] !== '____') return null
  let registeredNumber: number | null = null
  if (result.correct === false) {
    const answer = result.answerKey?.answer
    if (typeof answer !== 'number' || !Number.isInteger(answer) || answer < 1 || answer > 5 || answer === choice) return null
    registeredNumber = answer
  }
  const at = passage.indexOf('____')
  return {
    prefix: passage.slice(0, at), suffix: passage.slice(at + 4), choices,
    submittedNumber: choice, submittedPhrase: choices[choice - 1],
    registeredNumber, registeredPhrase: registeredNumber === null ? null : choices[registeredNumber - 1],
  }
}

interface Props {
  item: DcpItem
  result: DcpGradeResult
  submitted: Record<string, unknown> | null
}

function boundaryOf({ item, result, submitted }: Props, model: BlankContextModel | null) {
  return {
    item, payload: item.payload, result, submitted,
    answerKey: result?.ok ? result.answerKey : null,
    choices: model?.choices ?? null,
    // 값도 보존해 같은 객체 안에서 본문 · 선택지가 바뀌어도 옛 펼침을 새 내용에 붙이지 않는다.
    value: model ? JSON.stringify([model.prefix, model.suffix, model.choices, model.submittedNumber, model.registeredNumber, result.ok ? result.attemptId : null, result.ok ? result.correct : null]) : null,
  }
}

type Boundary = ReturnType<typeof boundaryOf>
type Mode = 'submitted' | 'registered'
interface View { boundary: Boundary; open: boolean; mode: Mode }
function sameBoundary(a: Boundary, b: Boundary) {
  return a.item === b.item && a.payload === b.payload && a.result === b.result && a.submitted === b.submitted && a.answerKey === b.answerKey && a.choices === b.choices && a.value === b.value
}

/** 로컬 탐색만 — 원문 · 제출 스냅샷 · 영수증을 바꾸거나 기록/채점을 호출하지 않는다. */
export function BlankContextCompare(props: Props) {
  const model = blankContextFor(props.item, props.result, props.submitted)
  const boundary = boundaryOf(props, model)
  const [view, setView] = useState<View>(() => ({ boundary, open: false, mode: 'submitted' }))
  const panelId = useId()
  let current = view
  if (!sameBoundary(view.boundary, boundary)) {
    current = { boundary, open: false, mode: 'submitted' }
    setView(current)
  }
  if (!model) return null
  const change = (patch: Partial<Pick<View, 'open' | 'mode'>>) => setView((prev) => sameBoundary(prev.boundary, boundary) ? { ...prev, ...patch } : prev)
  const phrase = current.mode === 'registered' && model.registeredPhrase !== null ? model.registeredPhrase : model.submittedPhrase
  return (
    <section className="flex flex-col gap-3 border-t border-[var(--bd)] pt-3" data-testid="blank-context-compare">
      <button
        type="button"
        aria-expanded={current.open}
        aria-controls={panelId}
        onClick={() => change({ open: !current.open, mode: 'submitted' })}
        className="inline-flex min-h-[44px] items-center self-start rounded-[var(--r-md)] px-3 py-2 text-left font-display text-[13px] font-[700] text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        data-testid="blank-context-toggle"
      >
        내가 고른 표현을 문맥에 넣어 보기 {current.open ? '접기' : '펼치기'}
      </button>
      {current.open && (
        <div id={panelId} className="flex flex-col gap-3" role="region" aria-label="표현을 넣은 연습용 재구성" data-testid="blank-context-panel">
          <p className="break-keep font-body text-[12px] leading-relaxed text-[var(--t2)]">선택한 표현을 넣은 연습용 재구성이에요.</p>
          {model.registeredPhrase !== null && (
            <div role="group" aria-label="문맥에 넣을 표현" className="flex flex-wrap gap-2">
              {(['submitted', 'registered'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={current.mode === mode}
                  onClick={() => change({ mode })}
                  className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-3 py-2 font-body text-[13px] font-[600] text-[var(--t1)] aria-pressed:border-[var(--p)] aria-pressed:underline aria-pressed:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
                  data-testid={`blank-context-${mode}`}
                >
                  {mode === 'submitted' ? '내가 고른 표현' : '등록된 정답 표현'}
                </button>
              ))}
            </div>
          )}
          <p className="whitespace-pre-wrap break-words font-english text-[14px] leading-7 text-[var(--t1)]" data-testid="blank-context-passage">
            {model.prefix}<mark className="rounded-sm bg-[var(--p)] px-0.5 font-[700] text-[var(--on-p)]" data-testid="blank-context-phrase">{phrase}</mark>{model.suffix}
          </p>
        </div>
      )}
    </section>
  )
}
