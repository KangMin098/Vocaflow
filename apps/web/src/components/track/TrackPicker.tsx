// apps/web/src/components/track/TrackPicker.tsx
//
// 목적 트랙 입구(지시함 3막 K) — 목적 하나를 고르면 그 목적의 서가와 단어장 묶음이 펼쳐진다.
// 숫자는 서버가 DB 에서 센 값만. 없으면 「준비 중」, 못 읽었으면 「집계 준비 중」.

'use client'

import { useChoiceMotion } from '@/components/curriculum/useChoiceMotion'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { track } from '@/lib/analytics/client'
import { PURPOSE_DEFS, initialPurpose, type CountState, type Purpose } from '@/lib/track/purposes'

export interface PickerPurpose {
  id: Purpose
  shelf: CountState
  sets: { id: string; title: string; wordCount: number | null }[]
  ready: boolean
}

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]'

function shelfText(s: CountState, unit: string): string {
  if (s.kind === 'count') return `${s.n.toLocaleString('ko-KR')}${unit}`
  if (s.kind === 'empty') return '준비 중'
  return '집계 준비 중'
}

const UNIT: Record<Purpose, string> = { exam: '문항', work: '편', travel: '편', books: '권' }

export function TrackPicker({
  purposes,
  signedIn,
  rungNote,
  requested,
}: {
  purposes: PickerPurpose[]
  signedIn: boolean
  rungNote: string
  /** 주소의 ?purpose= — 맞지 않으면 열린 첫 목적을 펼친다 */
  requested?: string
}) {
  // 고르기 전 빈 화면을 두지 않는다 — 처음부터 한 목적을 펼쳐 둔다(6막 결함 #8).
  const [chosen, setChosen] = useState<Purpose | null>(() => initialPurpose(purposes, requested))
  const panel = useChoiceMotion<HTMLElement>(purposes.findIndex(p => p.id === chosen))
  const current = purposes.find((p) => p.id === chosen) ?? null

  useEffect(() => {
    track({ name: 'track_viewed', props: { signed_in: signedIn } })
  }, [signedIn])

  return (
    <div className="w-full">
      <div role="radiogroup" aria-label="목적" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {purposes.map((p) => {
          const on = p.id === chosen
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setChosen(p.id)
                track({ name: 'track_purpose_chosen', props: { purpose: p.id, ready: p.ready } })
              }}
              className={`min-h-[88px] rounded-2xl border p-4 text-left transition-all duration-[var(--dur-base,200ms)] motion-reduce:transition-none ${FOCUS} ${
                on
                  ? 'border-[var(--p)] bg-[var(--p-light)] sm:-translate-y-0.5 motion-reduce:translate-y-0'
                  : chosen
                    ? 'border-dashed border-[var(--bd)] bg-[var(--bg)]' // 흐리게(opacity) 하면 글자 대비가 4.5:1 아래로 — 선만 바꾼다
                    : 'border-[var(--bd)] bg-[var(--bg)] hover:bg-[var(--bg2)]'
              }`}
            >
              <span className="block text-lg font-semibold text-[var(--t1)] break-keep">{PURPOSE_DEFS[p.id].label}</span>
              {!p.ready ? <span className="mt-1 block text-xs text-[var(--t2)]">준비 중</span> : null}
            </button>
          )
        })}
      </div>

      {current ? (
        <section ref={panel} key={current.id} aria-live="polite" className="mt-6">
          <p className="text-sm text-[var(--t2)] break-keep">{PURPOSE_DEFS[current.id].line}</p>

          <Link
            href={PURPOSE_DEFS[current.id].shelf.href}
            className={`mt-4 flex min-h-[64px] items-center justify-between rounded-2xl border border-[var(--bd)] bg-[var(--bg2)] px-5 ${FOCUS}`}
          >
            <span>
              <span className="block text-base font-semibold text-[var(--t1)] break-keep">{PURPOSE_DEFS[current.id].shelfLabel}</span>
              <span className="block text-xs text-[var(--t2)] break-keep">
                {shelfText(current.shelf, UNIT[current.id])}
                {current.id === 'books' ? ` · ${rungNote}` : ''}
              </span>
            </span>
            <ArrowRight aria-hidden className="h-5 w-5 text-[var(--t2)]" />
          </Link>

          <h2 className="mt-6 text-sm font-semibold text-[var(--t2)]">단어장 묶음</h2>
          {current.sets.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--t3)]">준비 중</p>
          ) : (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {current.sets.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/flashcard/play?set=${s.id}`}
                    className={`flex min-h-[52px] items-center justify-between rounded-xl border border-[var(--bd)] px-4 hover:bg-[var(--bg2)] ${FOCUS}`}
                  >
                    <span className="text-sm text-[var(--t1)] break-keep">{s.title}</span>
                    {s.wordCount !== null ? (
                      <span className="ml-3 shrink-0 text-xs text-[var(--t3)]">{s.wordCount.toLocaleString('ko-KR')}개</span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  )
}
