// apps/web/src/components/practice/R0SingleMcTask.tsx
//
// R0 출처 결속 단일 5지선다 — 한 과제 · 한 번의 첫 응답 · 그 결속에 맞는 영수증만 결과로 보인다.
//
// 기존 DcpChoiceItem(공유 · 수정 금지)을 그대로 쓰고, 그 자식의 내부 선택 상태는 **결속 전체** 가 바뀔 때
//   key 로 새로 만든다(출처 ID 만 볼 때 같은 출처의 새 시도에 이전 선택이 남는다).
// 제출 · 상태 확인은 주입 어댑터만 부른다. 기본 어댑터는 연결 안 됨이라 제출이 열리지 않는다 —
//   서버 · DB · 저장 · 원격 측정 · 정답 키 없음. 보는 맥락 태그는 화면 낡음 방지일 뿐 인증이 아니다.
// 결과 문구는 이 과제 하나에 대한 어댑터 결과다. 점수 · 진척 · 숙달 · 저장 기록이라고 말하지 않는다.

'use client'

import { useEffect, useRef, useState } from 'react'

import {
  bindingKey,
  checkReceipt,
  isValidChoice,
  makeBinding,
  toLearnerItem,
  UNROUTED_ADAPTER,
  type R0Eligibility,
  type R0Result,
  type R0SingleMcAdapter,
  type R0SingleMcDisplayItem,
  type R0TaskBinding,
} from '@/lib/learner/r0-single-mc-contract'

import { DcpChoiceItem } from './DcpItems'

interface Props {
  item: R0SingleMcDisplayItem
  /** 지금 보는 사람 · 맥락의 불투명 태그 — 바뀌면 이전 응답 · 결과를 숨긴다 */
  viewerContext: string
  /** 호출자가 발급한 시도 ID — 이 컴포넌트는 새 시도를 만들지 않는다 */
  attemptId: string
  eligibility: R0Eligibility
  adapter?: R0SingleMcAdapter
}

type Phase =
  | { kind: 'pending' }
  | { kind: 'unknown'; reading: boolean; checkedAgain: boolean }
  | { kind: 'result'; result: R0Result }
  | { kind: 'mismatch' }
  | { kind: 'invalid' }

/** 한 세대 = 한 결속의 한 번 마운트. A→B→A 로 돌아와도 새 세대라 옛 A 응답이 살아나지 않는다. */
interface Generation {
  key: string
  seq: number
}

interface TaskState {
  gen: Generation
  chosen: number
  phase: Phase
}

let seqCounter = 0

/** 동기 throw 도 거부된 Promise 로 — 호출 자체가 던지면 .then 사슬 밖으로 새어 대기에 갇힌다 */
function invoke(f: () => Promise<unknown>): Promise<unknown> {
  try {
    return Promise.resolve(f())
  } catch (e) {
    return Promise.reject(e)
  }
}

const NOTE = 'm-0 font-body text-[13px] leading-relaxed break-keep'
const BOX = 'flex flex-col gap-2 rounded-[var(--r-md)] border p-4'
const ACTION =
  'inline-flex min-h-[44px] w-fit items-center justify-center rounded-[var(--r-md)] border border-[var(--p)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--p)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--p-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none'

function Hold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className={BOX} style={{ borderColor: 'var(--bd)', background: 'var(--bg2)' }}>
      <p className="m-0 font-display text-[13.5px] font-[700] text-[var(--t1)] break-keep">{title}</p>
      <p className={`${NOTE} text-[var(--t2)]`}>{children}</p>
    </div>
  )
}

export function R0SingleMcTask({ item, viewerContext, attemptId, eligibility, adapter = UNROUTED_ADAPTER }: Props) {
  const display = toLearnerItem(item)
  const binding: R0TaskBinding | null = display ? makeBinding(display, viewerContext, attemptId) : null
  const key = binding ? bindingKey(binding) : ''

  // 결속이 바뀐 **첫 렌더** 에 새 세대를 만든다 — 옛 콜백은 세대가 달라 이 순간부터 무효다
  const genRef = useRef<Generation | null>(null)
  if (!genRef.current || genRef.current.key !== key) genRef.current = { key, seq: ++seqCounter }
  const gen = genRef.current

  const [state, setState] = useState<TaskState | null>(null)
  // 같은 프레임 두 번째 클릭 · Enter · Space 는 state 가 바뀌기 전에 들어온다 — 세대별 ref 잠금
  const dispatched = useRef<Generation | null>(null)
  const reading = useRef<Generation | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const current = state && state.gen === gen ? state : null
  const isCurrent = (g: Generation) => alive.current && genRef.current === g

  // 마지막 렌더의 진입 조건 — 붙잡혀 있던 옛 핸들러도 이 값으로 진입을 판정한다(세대 · 적격 · 연결)
  const live = useRef<{ gen: Generation; open: boolean; adapter: R0SingleMcAdapter }>({ gen, open: false, adapter })
  live.current = { gen, open: !!binding && eligibility === 'eligible' && adapter.routed && !!adapter.submit, adapter }
  /** 핸들러 진입 가드 — 잠금 · state · 어댑터 호출보다 먼저 */
  const mayEnter = (g: Generation) => alive.current && live.current.gen === g && genRef.current === g && live.current.open

  if (!display || !binding) {
    return <Hold title="이 과제를 열 수 없어요">문항 정보가 갖춰지지 않았어요. 준비되면 다시 열립니다.</Hold>
  }
  if (eligibility !== 'eligible') {
    return (
      <Hold title={eligibility === 'hold' ? '이 과제는 지금 보류 중이에요' : '이 과제를 열 수 있는지 아직 확인하지 못했어요'}>
        확인이 끝나기 전에는 응답을 받지 않아요.
      </Hold>
    )
  }
  if (!adapter.routed || !adapter.submit) {
    return <Hold title="응답을 받을 연결이 없어요">이 화면은 아직 응답을 보낼 곳에 연결되지 않았어요.</Hold>
  }

  const readStatus = adapter.readStatus
  const b = binding

  function settle(g: Generation, chosen: number, raw: unknown, viaRead: boolean) {
    if (!isCurrent(g)) return
    const c = checkReceipt(raw, b, chosen)
    const phase: Phase =
      c.kind === 'result'
        ? { kind: 'result', result: c.result }
        : c.kind === 'unknown'
          ? { kind: 'unknown', reading: false, checkedAgain: viaRead }
          : { kind: 'mismatch' }
    setState({ gen: g, chosen, phase })
  }

  function handleSubmit({ choice }: { choice: number }) {
    const g = gen
    if (!mayEnter(g) || dispatched.current === g) return
    const submit = live.current.adapter.submit
    if (!submit) return
    dispatched.current = g
    if (!isValidChoice(choice)) {
      setState({ gen: g, chosen: choice, phase: { kind: 'invalid' } })
      return
    }
    setState({ gen: g, chosen: choice, phase: { kind: 'pending' } })
    invoke(() => submit({ binding: b, chosen: choice })).then(
      (raw) => settle(g, choice, raw, false),
      () => isCurrent(g) && setState({ gen: g, chosen: choice, phase: { kind: 'unknown', reading: false, checkedAgain: false } }),
    )
  }

  function handleRead() {
    const g = gen
    if (!mayEnter(g)) return
    const read = live.current.adapter.readStatus
    if (!current || current.phase.kind !== 'unknown' || current.phase.reading || !read || reading.current === g) return
    reading.current = g
    const release = () => {
      if (reading.current === g) reading.current = null
    }
    const chosen = current.chosen
    setState({ gen: g, chosen, phase: { kind: 'unknown', reading: true, checkedAgain: current.phase.checkedAgain } })
    invoke(() => read({ binding: b, chosen })).then(
      (raw) => {
        release()
        settle(g, chosen, raw, true)
      },
      () => {
        release()
        if (isCurrent(g)) setState({ gen: g, chosen, phase: { kind: 'unknown', reading: false, checkedAgain: true } })
      },
    )
  }

  const phase = current?.phase ?? null
  const chosen = current?.chosen

  return (
    <section aria-label="출처 결속 한 문항" className="flex flex-col gap-4">
      <DcpChoiceItem
        key={gen.seq}
        payload={{ passage: display.passage, choices: display.choices, stemKo: display.stemKo, underline: null, summarySentence: null }}
        submitting={phase !== null}
        onSubmit={handleSubmit}
      />

      <div aria-live="polite" className="flex flex-col gap-2">
        {phase?.kind === 'pending' && (
          <p role="status" className={`${NOTE} text-[var(--t2)]`}>
            {chosen}번 응답을 보내는 중이에요. 첫 응답은 바뀌지 않아요.
          </p>
        )}

        {phase?.kind === 'unknown' && (
          <div role="status" className={BOX} style={{ borderColor: 'var(--bd)', background: 'var(--bg2)' }}>
            <p className={`${NOTE} text-[var(--t1)]`}>
              {chosen}번 응답이 처리됐는지 {phase.checkedAgain ? '아직도 ' : ''}확인하지 못했어요. 첫 응답은 그대로 두고 다시 보내지 않아요.
            </p>
            {readStatus && (
              <button type="button" onClick={handleRead} disabled={phase.reading} aria-busy={phase.reading || undefined} className={ACTION}>
                {phase.reading ? '확인하는 중' : '이 응답의 상태 확인'}
              </button>
            )}
          </div>
        )}

        {(phase?.kind === 'mismatch' || phase?.kind === 'invalid') && (
          <Hold title="결과를 이 과제에 맞춰 확인할 수 없어요">
            {phase.kind === 'invalid'
              ? '응답 번호가 올바르지 않아 보내지 않았어요.'
              : '돌아온 결과가 지금 과제 · 응답과 맞지 않아 보여 드리지 않아요.'}{' '}
            다시 보내지 말고 안내를 기다려 주세요.
          </Hold>
        )}

        {phase?.kind === 'result' && (
          <div
            role="status"
            className={BOX}
            style={{ borderColor: phase.result === 'met' ? 'var(--memory-stable)' : 'var(--bd)', background: 'var(--bg)' }}
          >
            <p className="m-0 font-display text-[14px] font-[700] text-[var(--t1)] break-keep">
              {phase.result === 'met' ? '이 문항의 기준을 충족했어요' : '이 문항의 기준에는 닿지 않았어요'}
            </p>
            <p className={`${NOTE} text-[var(--t2)]`}>
              {chosen}번 응답에 대한 이 과제 하나의 결과예요.
              {phase.result === 'unmet' && ' 영어 실력 전체에 대한 판정이 아니에요.'}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
