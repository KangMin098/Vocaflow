// apps/web/src/components/csat/pilot/PilotRun.tsx
//
// 학습자 시범 「오늘 할 수 있는 판」 진행 화면(LEARNER_PILOT §0) — 개발 전용 · 메뉴 없음.
//   시작(참가 코드 · 전/후 판) → 문항마다 ① 본 적 있음 ② 근거 문장 짚기(최대 2 · 차례) ③ 답 ④ 거른 선지 둘 + 이유 → 끝.
//   · 점수 · 정답 · 오답 방식 · 기준 문구는 없다. 끝 화면은 「기록했어요」와 JSON 내려받기뿐.
//   · 기록은 이 브라우저 안에만 있다(서버 저장 · DB 쓰기 없음). 지문은 문장 길이 막대로만 그린다(원문 비노출).
'use client'

import { useMemo, useRef, useState } from 'react'

import { widthPct } from '@/lib/csat/passage-map-model'
import {
  ELIM_COUNT,
  FORM_LABEL,
  MAX_PICKS,
  OPTION_COUNT,
  PILOT_FORMS,
  PILOT_REASONS,
  chooseAnswer,
  emptyAnswer,
  isComplete,
  isParticipantCode,
  itemRecord,
  pilotRecord,
  reasonLabel,
  recordFileName,
  setReason,
  toggleElim,
  togglePick,
  type ItemAnswer,
  type PilotForm,
  type PilotItemRecord,
  type PilotRecord,
} from '@/lib/csat/pilot/forms'
import type { PilotScreenItem } from '@/lib/csat/pilot/server'

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'
const BTN = `inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--r-sm)] border border-[var(--bd)] px-4 font-display text-[14px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`
const CHOICE = `flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[var(--r-sm)] border border-[var(--bd)] px-3 break-keep font-body text-[14px] text-[var(--t1)] has-[:checked]:border-[var(--p)] has-[:checked]:bg-[var(--bg2)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--p)]`
const CIRCLED = ['①', '②', '③', '④', '⑤']

export interface PilotRunProps {
  forms: Record<PilotForm, PilotScreenItem[]>
  /** 테스트용 시작 상태 */
  initial?: { code: string; form: PilotForm; index: number; answer?: ItemAnswer } | { done: PilotRecord }
  /** 시각 주입(테스트) */
  now?: () => number
}

export function PilotRun({ forms, initial, now = () => Date.now() }: PilotRunProps) {
  const init = initial && 'code' in initial ? initial : null
  const [code, setCode] = useState(init?.code ?? '')
  const [form, setForm] = useState<PilotForm>(init?.form ?? 'pre')
  const [index, setIndex] = useState<number | null>(init ? init.index : null)
  const [answer, setAnswer] = useState<ItemAnswer>(init?.answer ?? emptyAnswer())
  const [records, setRecords] = useState<PilotItemRecord[]>([])
  const [done, setDone] = useState<PilotRecord | null>(initial && 'done' in initial ? initial.done : null)
  const [codeError, setCodeError] = useState(false)
  const startedAt = useRef(0)
  const shownAt = useRef(0)
  const headRef = useRef<HTMLHeadingElement>(null)

  const items = forms[form]
  const item = index !== null ? items[index] : null

  const begin = () => {
    if (!isParticipantCode(code)) { setCodeError(true); return }
    setCodeError(false)
    startedAt.current = now()
    shownAt.current = startedAt.current
    setRecords([])
    setAnswer(emptyAnswer())
    setIndex(0)
    requestAnimationFrame(() => headRef.current?.focus())
  }

  const next = () => {
    if (!item || index === null || !isComplete(answer)) return
    const t = now()
    const ref = PILOT_FORMS[form].find((r) => r.id === item.id) ?? { id: item.id, branch: item.branch }
    const all = [...records, itemRecord(ref, answer, shownAt.current, t)]
    if (index + 1 >= items.length) {
      setDone(pilotRecord(code, form, all, startedAt.current, t))
      setIndex(null)
      requestAnimationFrame(() => headRef.current?.focus())
      return
    }
    setRecords(all)
    setAnswer(emptyAnswer())
    shownAt.current = t
    setIndex(index + 1)
    requestAnimationFrame(() => headRef.current?.focus())
  }

  const download = useMemo(() => {
    if (!done) return null
    return { name: recordFileName(done), href: `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(done, null, 2))}` }
  }, [done])

  if (done && download) {
    return (
      <main className="mx-auto max-w-[720px] px-4 py-10" data-testid="pilot-done">
        <h1 ref={headRef} tabIndex={-1} className={`break-keep font-display text-[22px] font-[800] text-[var(--t1)] ${FOCUS}`}>기록했어요</h1>
        <p className="mt-3 break-keep font-body text-[15px] leading-relaxed text-[var(--t2)]">참가 코드 {done.code} · {FORM_LABEL[done.form]} {done.items.length}문항. 기록은 이 브라우저에만 있어요 — 아래 파일을 내려받아 운영자에게 주세요.</p>
        <a href={download.href} download={download.name} data-testid="pilot-download" className={`${BTN} mt-6 no-underline`}>기록 파일 내려받기</a>
      </main>
    )
  }

  if (!item || index === null) {
    return (
      <main className="mx-auto max-w-[720px] px-4 py-10" data-testid="pilot-start">
        <h1 ref={headRef} tabIndex={-1} className={`break-keep font-display text-[22px] font-[800] text-[var(--t1)] ${FOCUS}`}>시범 — 오늘 할 수 있는 판</h1>
        <p className="mt-3 break-keep font-body text-[15px] leading-relaxed text-[var(--t2)]">문항마다 네 가지를 골라요: 본 적 있는지 · 근거 문장 · 답 · 거른 선지 둘과 그 이유. 점수는 나오지 않아요. 문제지는 곁에 두고, 화면은 문장 번호로 가리켜요.</p>
        <form className="mt-6 flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); begin() }}>
          <div className="flex flex-col gap-2">
            <label htmlFor="pilot-code" className="break-keep font-display text-[14px] font-[700] text-[var(--t1)]">참가 코드 (영문 · 숫자 · 붙임표 2~24자, 이름은 쓰지 않아요)</label>
            <input
              id="pilot-code"
              data-testid="pilot-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              aria-invalid={codeError}
              aria-describedby={codeError ? 'pilot-code-error' : undefined}
              autoComplete="off"
              className={`min-h-[44px] rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-body text-[15px] text-[var(--t1)] ${FOCUS}`}
            />
            {codeError && <p id="pilot-code-error" role="alert" className="break-keep font-body text-[13px] text-[var(--t1)]">참가 코드를 영문 · 숫자 · 붙임표 2~24자로 적어 주세요.</p>}
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 break-keep font-display text-[14px] font-[700] text-[var(--t1)]">판</legend>
            {(['pre', 'post'] as const).map((f) => (
              <label key={f} className={CHOICE}>
                <input type="radio" name="pilot-form" value={f} checked={form === f} onChange={() => setForm(f)} data-testid={`pilot-form-${f}`} className="h-4 w-4" />
                {FORM_LABEL[f]} · {forms[f].length}문항
              </label>
            ))}
          </fieldset>
          <button type="submit" className={BTN} data-testid="pilot-begin">시작</button>
        </form>
      </main>
    )
  }

  const max = Math.max(...item.sentences, 1)
  const complete = isComplete(answer)
  const name = `pilot-${index}`

  return (
    <main className="mx-auto max-w-[720px] px-4 py-8" data-testid="pilot-item" data-item={item.id}>
      <p className="font-display text-[13px] text-[var(--t2)]">{FORM_LABEL[form]} · {index + 1} / {items.length}</p>
      <h1 ref={headRef} tabIndex={-1} className={`mt-1 break-keep font-display text-[20px] font-[800] text-[var(--t1)] ${FOCUS}`}>{item.label}</h1>

      <fieldset className="mt-6">
        <legend className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">① 이 문항을 본 적 있나요?</legend>
        <div className="mt-2 flex gap-2">
          {([true, false] as const).map((v) => (
            <label key={String(v)} className={CHOICE}>
              <input type="radio" name={`${name}-seen`} checked={answer.seen === v} onChange={() => setAnswer({ ...answer, seen: v })} data-testid={`pilot-seen-${v ? 'yes' : 'no'}`} className="h-4 w-4" />
              {v ? '예' : '아니오'}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">② 답의 근거가 되는 문장을 짚어 주세요 (최대 {MAX_PICKS}개 · 먼저 짚은 것이 1)</legend>
        <ol className="mt-2 flex flex-col gap-1" aria-label="지문 문장 지도 — 막대 길이는 문장 길이">
          {item.sentences.map((chars, i) => {
            const n = i + 1
            const order = answer.picks.indexOf(n)
            const picked = order >= 0
            const full = !picked && answer.picks.length >= MAX_PICKS
            return (
              <li key={n}>
                <button
                  type="button"
                  aria-pressed={picked}
                  disabled={full}
                  onClick={() => setAnswer(togglePick(answer, n))}
                  data-testid="pilot-sentence"
                  data-sentence={n}
                  aria-label={`${n}번 문장${picked ? ` — ${order + 1}번째로 짚음` : ''}`}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-[var(--r-sm)] px-2 hover:bg-[var(--bg2)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
                >
                  <span className="w-6 shrink-0 text-right font-display text-[13px] tabular-nums text-[var(--t2)]">{n}</span>
                  <span className="relative h-3 flex-1">
                    <span className={`absolute inset-y-0 left-0 rounded-full ${picked ? 'bg-[var(--p)]' : 'bg-[var(--bg3)]'}`} style={{ width: `${widthPct(chars, max)}%` }} />
                  </span>
                  <span className="w-16 shrink-0 break-keep text-left font-display text-[12px] font-[700] text-[var(--t1)]">{picked ? `${order + 1}번째` : ''}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">③ 답을 골라 주세요</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {Array.from({ length: OPTION_COUNT }, (_, i) => i + 1).map((o) => (
            <label key={o} className={CHOICE}>
              <input type="radio" name={`${name}-answer`} checked={answer.answer === o} onChange={() => setAnswer(chooseAnswer(answer, o))} data-testid="pilot-answer" data-option={o} className="h-4 w-4" />
              {CIRCLED[o - 1]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="break-keep font-display text-[15px] font-[700] text-[var(--t1)]">④ 거른 선지 {ELIM_COUNT}개를 고르고, 거른 이유를 하나씩 골라 주세요</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {Array.from({ length: OPTION_COUNT }, (_, i) => i + 1).map((o) => {
            const on = answer.elims.some((e) => e.option === o)
            const blocked = !on && (o === answer.answer || answer.elims.length >= ELIM_COUNT)
            return (
              <label key={o} className={`${CHOICE} ${blocked ? 'opacity-50' : ''}`}>
                <input type="checkbox" checked={on} disabled={blocked} onChange={() => setAnswer(toggleElim(answer, o))} data-testid="pilot-elim" data-option={o} className="h-4 w-4" />
                {CIRCLED[o - 1]}{o === answer.answer ? ' (고른 답)' : ''}
              </label>
            )
          })}
        </div>
        {answer.elims.map((e) => (
          <fieldset key={e.option} className="mt-4" data-testid="pilot-reason-group" data-option={e.option}>
            <legend className="break-keep font-display text-[14px] font-[700] text-[var(--t1)]">{CIRCLED[e.option - 1]} 을 거른 이유</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {PILOT_REASONS.map((r) => (
                <label key={r} className={CHOICE}>
                  <input type="radio" name={`${name}-reason-${e.option}`} checked={e.reason === r} onChange={() => setAnswer(setReason(answer, e.option, r))} data-testid="pilot-reason" data-reason={r} className="h-4 w-4 shrink-0" />
                  {reasonLabel(r)}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </fieldset>

      <div className="mt-8 flex items-center gap-3">
        <button type="button" onClick={next} disabled={!complete} aria-describedby="pilot-next-hint" data-testid="pilot-next" className={BTN}>
          {index + 1 >= items.length ? '끝내기' : '다음 문항'}
        </button>
        <p id="pilot-next-hint" className="break-keep font-body text-[13px] text-[var(--t2)]">{complete ? '네 가지를 다 골랐어요.' : '네 가지를 다 고르면 넘어갈 수 있어요.'}</p>
      </div>
    </main>
  )
}
